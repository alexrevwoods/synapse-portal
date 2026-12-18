import { TRPCError } from "@trpc/server";
import type { memberships, profiles, profileNodes } from "../drizzle/schema";

type Profile = typeof profiles.$inferSelect;
type Node = typeof profileNodes.$inferSelect;
type Plan = Pick<typeof memberships.$inferSelect, "plan" | "status">;

export const MAX_ACCOUNT_PORTALS = 13;

export function portalAllowance(membership?: Plan | null) {
  if (!membership || !["active", "trialing"].includes(membership.status))
    return 3;
  return { core: 3, pulse: 6, nexus: MAX_ACCOUNT_PORTALS }[membership.plan];
}

// Always sort the entire account by (createdAt, id) BEFORE filtering drafts.
// Neither switching identity nor toggling publication changes the main Portal.
export function assertPublicationAllowed(
  ordered: Pick<Profile, "id" | "isPublished" | "username">[],
  profileId: number,
  publish: boolean
) {
  const [main, ...others] = ordered;
  if (!main || !ordered.some(row => row.id === profileId))
    throw new TRPCError({ code: "NOT_FOUND", message: "Portal not found" });
  if (publish && main.id !== profileId && !main.isPublished)
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `Publish your main Portal @${main.username} before publishing another Portal.`,
    });
  if (!publish && main.id === profileId && others.some(row => row.isPublished))
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Unpublish the other Portals on this account before unpublishing the main Portal.",
    });
}

export function publicDirectory(ordered: Profile[]) {
  return ordered
    .filter(p => p.isPublished)
    .map(p => ({
      id: p.id,
      username: p.username,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl,
      isMain: p.id === ordered[0]?.id,
    }));
}

// Physical Nodes are strictly positive. A negative destination id is a stable,
// read-only map key scoped by source profile, never an editable database Node.
export function automaticDestinations(
  sourceId: number,
  ordered: Profile[],
  explicit: Pick<Node, "internalProfileId" | "isPublic" | "type">[]
) {
  const covered = new Set(
    explicit
      .filter(n => n.isPublic && n.type === "portal")
      .map(n => n.internalProfileId)
  );
  const peers = ordered.filter(
    p => p.isPublished && p.id !== sourceId && !covered.has(p.id)
  );
  return peers.map((target, index) => {
    const isMain = target.id === ordered[0].id;
    const angle = (index * 2 * Math.PI) / peers.length - Math.PI / 2;
    const label = isMain ? "Main Portal" : "Same account";
    const node: Node = {
      id: -target.id,
      profileId: sourceId,
      internalProfileId: target.id,
      type: "portal",
      title: target.displayName,
      subtitle: `${label} · @${target.username}`,
      description: null,
      targetUrl: `/${target.username}`,
      portalRelationshipType: "related",
      portalRelationshipLabel: label,
      positionX: Math.round(50 + 37 * Math.cos(angle)),
      positionY: Math.round(50 + 34 * Math.sin(angle)),
      accentColor: isMain ? "#00D8FF" : "#ad7aff",
      icon: null,
      sortOrder: explicit.length + index,
      isPublic: true,
      metadata: null,
      createdAt: target.createdAt,
      updatedAt: target.updatedAt,
    };
    return {
      ...node,
      linkedPortal: {
        id: target.id,
        username: target.username,
        displayName: target.displayName,
        type: target.type,
        bio: target.bio,
        location: target.location,
        avatarUrl: target.avatarUrl,
        isPublished: true,
        nodes: [] as Node[],
        connections:
          [] as (typeof import("../drizzle/schema").nodeConnections.$inferSelect)[],
      },
    };
  });
}
