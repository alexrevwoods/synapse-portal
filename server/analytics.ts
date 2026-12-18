import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getProfileAnalytics } from "./db";
import { protectedProcedure, router } from "./_core/trpc";

export const analyticsRouter = router({
  overview: protectedProcedure
    .input(
      z.object({
        profileId: z.number().int().positive(),
        days: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      const analytics = await getProfileAnalytics(
        ctx.user.id,
        input.profileId,
        input.days
      );
      if (!analytics)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Profile not found",
        });
      return analytics;
    }),
});
