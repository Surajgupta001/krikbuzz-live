import { z } from "zod";

export const extraTypeSchema = z.enum([
    "NONE",
    "WIDE",
    "NO_BALL",
    "BYE",
    "LEG_BYE",
    "PENALTY",
]);

export const wicketTypeSchema = z.enum([
    "BOWLED",
    "CAUGHT",
    "LBW",
    "RUN_OUT",
    "STUMPED",
    "HIT_WICKET",
    "RETIRED_OUT",
    "OBSTRUCTING_FIELD",
    "OTHER",
]);

export const recordBallSchema = z.object({
    batterRuns: z.number().int().min(0).max(6).default(0),
    extraType: extraTypeSchema.default("NONE"),
    extraRuns: z.number().int().min(0).max(7).default(0),
    isWicket: z.boolean().default(false),
    wicketType: wicketTypeSchema.optional(),
    dismissedPlayerId: z.string().uuid().optional(),
    fielderId: z.string().uuid().optional(),
    replacementBatterId: z.string().uuid().optional(),
    bowlerId: z.string().uuid().optional(),
}).strict().superRefine((data, ctx) => {
    if (data.isWicket && !data.wicketType) {
        ctx.addIssue({
            code: "custom",
            message: "Wicket type is required when a wicket is recorded",
            path: ["wicketType"],
        });
    }

    if (!data.isWicket && (
        data.wicketType ||
        data.dismissedPlayerId ||
        data.fielderId ||
        data.replacementBatterId
    )) {
        ctx.addIssue({
            code: "custom",
            message: "Wicket details cannot be supplied without a wicket",
            path: ["isWicket"],
        });
    }

    if (data.isWicket && !data.replacementBatterId) {
        ctx.addIssue({
            code: "custom",
            message: "Replacement batter is required for a wicket",
            path: ["replacementBatterId"],
        });
    }

    if (data.extraType === "NONE" && data.extraRuns !== 0) {
        ctx.addIssue({
            code: "custom",
            message: "Extra runs require an extra type",
            path: ["extraRuns"],
        });
    }

    if (
        data.extraType === "WIDE" ||
        data.extraType === "NO_BALL"
    ) {
        if (data.extraRuns > 6) {
            ctx.addIssue({
                code: "custom",
                message: "Extra runs are too high",
                path: ["extraRuns"],
            });
        }
    }
});

export const scoringParamsSchema = z.object({
    inningsId: z.string().uuid(),
});

export const undoBallParamsSchema = z.object({
    inningsId: z.string().uuid(),
});