import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  analyticsEvents,
  profileNodes,
  profiles,
  signals,
} from "../drizzle/schema";
import { getDb, getProfileAnalytics, recordAnalyticsEvent } from "./db";
import { portalRouter } from "./portal";
import { analyticsRouter } from "./analytics";
import type { TrpcContext } from "./_core/context";

// Never seed, delete, or write to a shared managed database, even if called directly.
const isolated =
  process.env.MANUS_WEBDEV_TEST_ACTIVE === "1" &&
  Boolean(process.env.DATABASE_URL);
describe.skipIf(!isolated)(
  "analytics public attribution and private reporting (isolated DB)",
  () => {
    let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
    let sourceId: number, otherId: number, unpublishedId: number;
    let publicNode: number,
      privateNode: number,
      foreignNode: number,
      publicRegion: number,
      privateRegion: number,
      emptyNode: number;
    let publicSignal: number, privateSignal: number, foreignSignal: number;
    const ownerId = 910001;
    const otherOwnerId = 910002;
    const username = `analytics_${Date.now()}`;
    const context = (userId?: number): TrpcContext => ({
      req: { headers: {}, protocol: "https" } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
      user: userId
        ? {
            id: userId,
            openId: `test-${userId}`,
            name: null,
            email: null,
            loginMethod: "test",
            role: "user",
            createdAt: new Date(),
            updatedAt: new Date(),
            lastSignedIn: new Date(),
          }
        : null,
    });
    beforeAll(async () => {
      db = (await getDb())!;
      const addProfile = async (
        suffix: string,
        ownerUserId: number,
        isPublished: boolean
      ) =>
        Number(
          (
            await db
              .insert(profiles)
              .values({
                username: `${username}${suffix}`,
                displayName: "Analytics test",
                type: "creator",
                ownerUserId,
                isPublished,
                websiteUrl: "https://example.com",
              })
          )[0].insertId
        );
      sourceId = await addProfile("", ownerId, true);
      otherId = await addProfile("_other", otherOwnerId, true);
      unpublishedId = await addProfile("_private", ownerId, false);
      const addNode = async (
        profileId: number,
        title: string,
        isPublic = true,
        internalProfileId?: number,
        targetUrl: string | null = "https://example.com"
      ) =>
        Number(
          (
            await db
              .insert(profileNodes)
              .values({
                profileId,
                title,
                isPublic,
                type: internalProfileId ? "portal" : "web",
                internalProfileId: internalProfileId ?? null,
                targetUrl,
              })
          )[0].insertId
        );
      publicNode = await addNode(sourceId, "Public");
      privateNode = await addNode(sourceId, "Private", false);
      foreignNode = await addNode(otherId, "Foreign");
      publicRegion = await addNode(sourceId, "Published region", true, otherId);
      privateRegion = await addNode(
        sourceId,
        "Unpublished region",
        true,
        unpublishedId
      );
      emptyNode = await addNode(
        sourceId,
        "No destination",
        true,
        undefined,
        null
      );
      const addSignal = async (
        profileId: number,
        visibility: "public" | "private"
      ) =>
        Number(
          (
            await db
              .insert(signals)
              .values({
                profileId,
                visibility,
                body: "Test Signal",
                publishedAt: new Date(Date.now() - 60_000),
              })
          )[0].insertId
        );
      publicSignal = await addSignal(sourceId, "public");
      privateSignal = await addSignal(sourceId, "private");
      foreignSignal = await addSignal(otherId, "public");
    });

    it("rejects private, foreign and unpublished linked targets at the write boundary", async () => {
      for (const nodeId of [
        privateNode,
        foreignNode,
        privateRegion,
        99999999,
      ]) {
        expect(
          await recordAnalyticsEvent({
            profileId: sourceId,
            nodeId,
            eventType: "node_click_map",
          })
        ).toBeNull();
        expect(
          await recordAnalyticsEvent({
            profileId: sourceId,
            nodeId,
            eventType: "node_open",
          })
        ).toBeNull();
      }
      expect(
        await recordAnalyticsEvent({
          profileId: unpublishedId,
          eventType: "portal_view",
        })
      ).toBeNull();
      expect(
        await recordAnalyticsEvent({
          profileId: sourceId,
          nodeId: emptyNode,
          eventType: "node_click_list",
        })
      ).toBeNull();
    });

    it("requires region_focus to target a published Portal node owned by the source", async () => {
      expect(
        await recordAnalyticsEvent({
          profileId: sourceId,
          nodeId: publicNode,
          eventType: "region_focus",
        })
      ).toBeNull();
      expect(
        await recordAnalyticsEvent({
          profileId: sourceId,
          nodeId: privateRegion,
          eventType: "region_focus",
        })
      ).toBeNull();
      const id = await recordAnalyticsEvent({
        profileId: sourceId,
        nodeId: publicRegion,
        eventType: "region_focus",
      });
      expect(id).toBeTypeOf("number");
      const [row] = await db
        .select()
        .from(analyticsEvents)
        .where(eq(analyticsEvents.id, id!));
      expect(row).toMatchObject({
        profileId: sourceId,
        nodeId: publicRegion,
        eventType: "region_focus",
      });
    });

    it("stores no visitor identifiers on any new interaction", async () => {
      for (const eventType of [
        "node_click_map",
        "node_click_list",
        "region_focus",
        "portal_share",
        "website_click",
      ] as const) {
        const nodeId =
          eventType === "region_focus"
            ? publicRegion
            : eventType.startsWith("node_click")
              ? publicNode
              : undefined;
        const id = await recordAnalyticsEvent({
          profileId: sourceId,
          nodeId,
          eventType,
          visitorId: "must-not-persist",
          sessionId: "must-not-persist",
        });
        expect(id).toBeTypeOf("number");
        const [row] = await db
          .select()
          .from(analyticsEvents)
          .where(eq(analyticsEvents.id, id!));
        expect(row.visitorId).toBeNull();
        expect(row.sessionId).toBeNull();
        expect(row.signalId).toBeNull();
      }
    });

    it("keeps legacy Signal views, shares, downloads distinct and public-only", async () => {
      for (const signalId of [privateSignal, foreignSignal])
        expect(
          await recordAnalyticsEvent({
            profileId: sourceId,
            signalId,
            eventType: "signal_view",
          })
        ).toBeNull();
      for (const eventType of [
        "signal_view",
        "signal_share",
        "signal_download",
      ] as const)
        expect(
          await recordAnalyticsEvent({
            profileId: sourceId,
            signalId: publicSignal,
            eventType,
          })
        ).toBeTypeOf("number");
      const overview = await getProfileAnalytics(ownerId, sourceId, 7);
      expect(overview?.overview).toMatchObject({
        signalViews: 1,
        signalShares: 1,
        protectedDownloads: 1,
      });
      expect(
        overview?.signalMetrics.find(row => row.id === publicSignal)
      ).toMatchObject({ views: 1, shares: 1, protectedDownloads: 1 });
    });

    it("skips signed-in account-owner traffic but accepts another visitor", async () => {
      const owner = portalRouter.createCaller(context(ownerId));
      expect(await owner.track({ username, eventType: "portal_view" })).toEqual(
        { tracked: false }
      );
      const visitor = portalRouter.createCaller(context(otherOwnerId));
      expect(
        await visitor.track({
          username,
          eventType: "node_click_list",
          nodeId: publicNode,
        })
      ).toEqual({ tracked: true });
      await expect(
        visitor.track({
          username,
          eventType: "node_click_list",
          nodeId: privateNode,
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        visitor.track({
          username: `${username}_private`,
          eventType: "portal_view",
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("keeps Insights private to the owning account and honors requested range", async () => {
      await expect(
        analyticsRouter
          .createCaller(context())
          .overview({ profileId: sourceId })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(
        analyticsRouter
          .createCaller(context(otherOwnerId))
          .overview({ profileId: sourceId })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(await getProfileAnalytics(otherOwnerId, sourceId)).toBeNull();
      const result = await analyticsRouter
        .createCaller(context(ownerId))
        .overview({ profileId: sourceId, days: 7 });
      expect(result.period.days).toBe(7);
      expect(result.activity).toHaveLength(7);
      expect(result.nodeMetrics.find(row => row.id === emptyNode)?.clicks).toBe(
        0
      );
      expect(result.nodeMetrics.some(row => row.id === foreignNode)).toBe(
        false
      );
    });
  }
);
