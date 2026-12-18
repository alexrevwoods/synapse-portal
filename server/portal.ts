import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  getPublicPortalByUsername,
  getPublishedProfileByUsername,
  recordAnalyticsEvent,
} from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { portalTrackInput } from "./analytics-model";

export function normalizePortalUsername(value: string) {
  return value.trim().replace(/^@/, "").toLowerCase();
}

export const portalRouter = router({
  getPublic: publicProcedure
    .input(
      z.object({
        username: z
          .string()
          .trim()
          .min(2)
          .max(48)
          .regex(
            /^@?[a-zA-Z0-9_]+$/,
            "Use letters, numbers, and underscores only"
          ),
      })
    )
    .query(({ input }) =>
      getPublicPortalByUsername(normalizePortalUsername(input.username))
    ),

  track: publicProcedure
    .input(portalTrackInput)
    .mutation(async ({ ctx, input }) => {
      const profile = await getPublishedProfileByUsername(
        normalizePortalUsername(input.username)
      );
      if (!profile)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Public Profile not found",
        });
      // The authenticated account, not its selected identity, owns this Portal.
      if (ctx.user?.id === profile.ownerUserId) return { tracked: false };
      const eventId = await recordAnalyticsEvent({
        profileId: profile.id,
        eventType: input.eventType,
        nodeId: input.nodeId,
        signalId: input.signalId,
        visitorId: input.visitorId,
        sessionId: input.sessionId,
      });
      if (eventId === null)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Public interaction target not found",
        });
      return { tracked: true };
    }),
});
