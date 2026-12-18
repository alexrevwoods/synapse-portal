import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { memberships, profiles, users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb, getProfileAnalytics } from "./db";
import { portalRouter } from "./portal";
import { profileRouter } from "./profile";

// The test runner must explicitly provide an isolated database. Never run this
// suite against a shared managed database, even when invoked directly.
const isolated =
  process.env.MANUS_WEBDEV_TEST_ACTIVE === "1" &&
  Boolean(process.env.DATABASE_URL);

type Identity = NonNullable<
  Awaited<ReturnType<ReturnType<typeof profileRouter.createCaller>["create"]>>
>;

describe.skipIf(!isolated)(
  "automatic account Portal family (isolated DB)",
  () => {
    let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
    const publicPortal = portalRouter.createCaller({
      req: { headers: {}, protocol: "https" } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
      user: null,
    });

    beforeAll(async () => {
      // No connection or fixture writes occur unless the whole suite is enabled.
      db = (await getDb())!;
      expect(db).toBeTruthy();
    });

    async function newAccount() {
      const token = randomUUID().replace(/-/g, "");
      const openId = `portal_family_${token}`;
      const result = await db.insert(users).values({
        openId,
        name: "Isolated Portal family account",
        loginMethod: "test",
      });
      const userId = Number(result[0].insertId);
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      expect(user.openId).toBe(openId);
      await db.insert(memberships).values({
        userId,
        plan: "nexus",
        status: "active",
        currentPeriodEndsAt: new Date(Date.now() + 86_400_000),
      });
      const caller = profileRouter.createCaller({
        req: { headers: {}, protocol: "https" } as TrpcContext["req"],
        res: {} as TrpcContext["res"],
        user,
      });
      const create = (suffix: string) =>
        caller.create({
          username: `pf_${token}_${suffix}`,
          // Ownership, never a matching display name, defines the family.
          displayName: "Shared family display name",
          type: "creator",
        });
      return { userId, caller, create };
    }

    async function setAvatar(identity: Identity, avatarUrl: string) {
      // Avatar editing is not part of profile.update; seed only our own new row.
      await db
        .update(profiles)
        .set({ avatarUrl })
        .where(
          and(
            eq(profiles.id, identity.id),
            eq(profiles.ownerUserId, identity.ownerUserId)
          )
        );
      return { ...identity, avatarUrl };
    }

    async function expectFamily(
      source: Identity,
      main: Identity,
      visible: Identity[],
      ownerUserId: number
    ) {
      const result = await publicPortal.getPublic({
        username: source.username,
      });
      expect(result).not.toBeNull();
      expect(result).toHaveProperty("accountPortals");
      const { accountPortals, nodes } = result!;
      expect(result!.profile).not.toHaveProperty("ownerUserId");
      const expected = visible
        .filter(p => p.id !== source.id)
        .map(p => p.id)
        .sort();
      expect(nodes.map(n => n.linkedPortal?.id).sort()).toEqual(expected);
      expect(Array.isArray(accountPortals)).toBe(true);
      expect(accountPortals).toHaveLength(visible.length);
      expect(accountPortals[0]).toMatchObject({ id: main.id, isMain: true });
      expect(accountPortals.filter(entry => entry.isMain)).toHaveLength(1);
      expect(accountPortals.some(entry => entry.id === source.id)).toBe(true);
      expect(new Set(accountPortals.map(entry => entry.id)).size).toBe(
        visible.length
      );
      expect(accountPortals).toEqual(
        expect.arrayContaining(
          visible.map(identity => ({
            id: identity.id,
            username: identity.username,
            displayName: identity.displayName,
            avatarUrl: identity.avatarUrl,
            isMain: identity.id === main.id,
          }))
        )
      );
      for (const entry of accountPortals) {
        // No account-owner identifier (or other private fields) in public entries.
        expect(Object.keys(entry).sort()).toEqual(
          ["id", "username", "displayName", "avatarUrl", "isMain"].sort()
        );
      }
      const rows = await db
        .select()
        .from(profiles)
        .where(
          inArray(
            profiles.id,
            accountPortals.map(entry => entry.id)
          )
        );
      expect(rows).toHaveLength(visible.length);
      for (const row of rows) {
        expect(row.ownerUserId).toBe(ownerUserId);
        expect(row.isPublished).toBe(true);
      }
    }

    it("automatically links main/secondary and sibling/sibling both ways, excluding drafts and same-name outsiders", async () => {
      const owner = await newAccount();
      const outsider = await newAccount();
      const main = await setAvatar(
        await owner.create("main"),
        "https://example.com/family-main.png"
      );
      const first = await setAvatar(
        await owner.create("first"),
        "https://example.com/family-first.png"
      );
      const second = await owner.create("second");
      const foreign = await outsider.create("main");
      await outsider.caller.setPublished({
        profileId: foreign.id,
        isPublished: true,
      });
      await owner.caller.setPublished({
        profileId: main.id,
        isPublished: true,
      });
      await expectFamily(main, main, [main], owner.userId);
      await owner.caller.setPublished({
        profileId: first.id,
        isPublished: true,
      });
      for (const source of [main, first])
        await expectFamily(source, main, [main, first], owner.userId);
      expect(
        await publicPortal.getPublic({ username: second.username })
      ).toBeNull();

      // No explicit linkPortal calls: publishing alone must expose all directions.
      await owner.caller.setPublished({
        profileId: second.id,
        isPublished: true,
      });
      for (const source of [main, first, second])
        await expectFamily(source, main, [main, first, second], owner.userId);
      await expectFamily(foreign, foreign, [foreign], outsider.userId);
    }, 120_000);

    it("removes hidden siblings everywhere and restores them on republish without changing the main", async () => {
      const owner = await newAccount();
      const main = await owner.create("main");
      const first = await owner.create("first");
      const second = await owner.create("second");
      const draft = await owner.create("draft");
      for (const identity of [main, first, second])
        await owner.caller.setPublished({
          profileId: identity.id,
          isPublished: true,
        });
      for (const source of [main, first, second])
        await expectFamily(source, main, [main, first, second], owner.userId);
      expect(
        await publicPortal.getPublic({ username: draft.username })
      ).toBeNull();

      await owner.caller.setPublished({
        profileId: first.id,
        isPublished: false,
      });
      expect(
        await publicPortal.getPublic({ username: first.username })
      ).toBeNull();
      for (const source of [main, second])
        await expectFamily(source, main, [main, second], owner.userId);

      await owner.caller.setPublished({
        profileId: first.id,
        isPublished: true,
      });
      for (const source of [main, first, second])
        await expectFamily(source, main, [main, first, second], owner.userId);
    }, 120_000);

    it("requires the first identity to be live before a secondary, and refuses to hide it while any secondary is live", async () => {
      const owner = await newAccount();
      const main = await owner.create("main");
      const first = await owner.create("first");
      const second = await owner.create("second");
      for (const secondary of [first, second]) {
        await expect(
          owner.caller.setPublished({
            profileId: secondary.id,
            isPublished: true,
          })
        ).rejects.toThrow();
        const [row] = await db
          .select()
          .from(profiles)
          .where(eq(profiles.id, secondary.id));
        expect(row.isPublished).toBe(false);
        expect(
          await publicPortal.getPublic({ username: secondary.username })
        ).toBeNull();
      }
      await owner.caller.setPublished({
        profileId: main.id,
        isPublished: true,
      });
      for (const secondary of [first, second])
        await owner.caller.setPublished({
          profileId: secondary.id,
          isPublished: true,
        });
      await expect(
        owner.caller.setPublished({ profileId: main.id, isPublished: false })
      ).rejects.toThrow();
      for (const source of [main, first, second])
        await expectFamily(source, main, [main, first, second], owner.userId);

      await owner.caller.setPublished({
        profileId: first.id,
        isPublished: false,
      });
      await expect(
        owner.caller.setPublished({ profileId: main.id, isPublished: false })
      ).rejects.toThrow();
      await expectFamily(second, main, [main, second], owner.userId);
      await owner.caller.setPublished({
        profileId: second.id,
        isPublished: false,
      });
      await owner.caller.setPublished({
        profileId: main.id,
        isPublished: false,
      });
      expect(
        await publicPortal.getPublic({ username: main.username })
      ).toBeNull();
      await expect(
        owner.caller.setPublished({ profileId: first.id, isPublished: true })
      ).rejects.toThrow();
      await owner.caller.setPublished({
        profileId: main.id,
        isPublished: true,
      });
      await owner.caller.setPublished({
        profileId: second.id,
        isPublished: true,
      });
      await expectFamily(second, main, [main, second], owner.userId);
    }, 120_000);

    it("preserves manual shortcuts without duplicates or hidden labels and validates automatic link analytics", async () => {
      const owner = await newAccount();
      const outsider = await newAccount();
      const main = await owner.create("main");
      const peer = await owner.create("peer");
      const draft = await owner.create("draft");
      const foreign = await outsider.create("foreign");
      for (const p of [main, peer])
        await owner.caller.setPublished({ profileId: p.id, isPublished: true });
      await outsider.caller.setPublished({
        profileId: foreign.id,
        isPublished: true,
      });
      const track = (id: number) =>
        publicPortal.track({
          username: main.username,
          eventType: "region_focus",
          nodeId: -id,
        });
      for (const p of [main, draft, foreign])
        await expect(track(p.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(track(peer.id)).resolves.toEqual({ tracked: true });
      expect(
        (await getProfileAnalytics(owner.userId, main.id))?.overview.regionFocus
      ).toBe(1);
      await expect(
        owner.caller.saveNode({
          profileId: main.id,
          nodeId: -peer.id,
          isPublic: false,
        })
      ).rejects.toThrow();
      await expect(
        owner.caller.linkPortal({
          profileId: main.id,
          targetProfileId: foreign.id,
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      const node = await owner.caller.linkPortal({
        profileId: main.id,
        targetProfileId: peer.id,
        relationshipLabel: "Custom label",
        positionX: 22,
        positionY: 75,
      });
      const get = () => publicPortal.getPublic({ username: main.username });
      expect((await get())?.nodes).toMatchObject([
        {
          id: node.id,
          positionX: 22,
          positionY: 75,
          portalRelationshipLabel: "Custom label",
        },
      ]);
      await expect(track(peer.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await owner.caller.saveNode({
        profileId: main.id,
        nodeId: node.id,
        isPublic: false,
      });
      const hidden = await get();
      expect(JSON.stringify(hidden)).not.toContain("Custom label");
      expect(hidden?.nodes).toMatchObject([
        { id: -peer.id, internalProfileId: peer.id },
      ]);
      expect(hidden?.accountPortals).toHaveLength(2);
      await owner.caller.setPublished({
        profileId: peer.id,
        isPublished: false,
      });
      await expect(track(peer.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect((await get())?.nodes).toHaveLength(0);
    });

    it("cannot race a main unpublish with a secondary publish", async () => {
      const owner = await newAccount();
      const main = await owner.create("main");
      const other = await owner.create("new");
      await owner.caller.setPublished({
        profileId: main.id,
        isPublished: true,
      });
      const results = await Promise.allSettled([
        owner.caller.setPublished({ profileId: main.id, isPublished: false }),
        owner.caller.setPublished({ profileId: other.id, isPublished: true }),
      ]);
      expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
      const [a, b] = await owner.caller.my();
      expect(a.isPublished || !b.isPublished).toBe(true);
    });

    it("allows 13 total identities for active Nexus and rejects a fourteenth without inserting it", async () => {
      const owner = await newAccount();
      const created: Identity[] = [];
      for (let index = 1; index <= 13; index++)
        created.push(await owner.create(`p${index}`));
      for (const p of created)
        await owner.caller.setPublished({ profileId: p.id, isPublished: true });
      await expectFamily(created[12], created[0], created, owner.userId);
      expect(await owner.caller.capacity()).toMatchObject({
        used: 13,
        allowance: 13,
        canCreate: false,
        status: "active",
      });
      await expect(owner.create("p14")).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      const rows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.ownerUserId, owner.userId));
      expect(rows).toHaveLength(13);
      expect(rows.map(row => row.id).sort((a, b) => a - b)).toEqual(
        created.map(row => row.id).sort((a, b) => a - b)
      );
    }, 120_000);

    it("saves 13 Portal positions without letting another account join the map", async () => {
      const owner = await newAccount();
      const other = await newAccount();
      const alien = await other.create("other");
      const positions = [];
      for (let i = 0; i < 13; i++) {
        const profile = await owner.create(`layout${i}`);
        positions.push({
          profileId: profile.id,
          mapPositionX: 12 + i * 5,
          mapPositionY: 20 + i * 3,
        });
      }
      const saved = await owner.caller.saveNetworkLayout({ positions });
      expect(
        saved.portals.map(p => ({
          profileId: p.id,
          mapPositionX: p.mapPositionX,
          mapPositionY: p.mapPositionY,
        }))
      ).toEqual(positions);
      await expect(
        owner.caller.saveNetworkLayout({
          positions: [
            ...positions.slice(1),
            { ...positions[0], profileId: alien.id },
          ],
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        owner.caller.saveNetworkLayout({
          positions: [...positions, positions[0]],
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("admits exactly one concurrent creation for the final Nexus slot", async () => {
      const owner = await newAccount();
      for (let index = 1; index <= 12; index++) await owner.create(`p${index}`);
      expect(await owner.caller.capacity()).toMatchObject({
        used: 12,
        allowance: 13,
        canCreate: true,
      });
      const attempts = await Promise.allSettled([
        owner.create("last_a"),
        owner.create("last_b"),
      ]);
      const rows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.ownerUserId, owner.userId));
      expect(rows).toHaveLength(13);
      const accepted = attempts.filter(result => result.status === "fulfilled");
      const rejected = attempts.filter(result => result.status === "rejected");
      expect(accepted).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toMatchObject({ code: "FORBIDDEN" });
      await expect(owner.create("p14")).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      expect(await owner.caller.my()).toHaveLength(13);
    }, 120_000);
  }
);
