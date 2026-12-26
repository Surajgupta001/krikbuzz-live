import { z } from "zod";

export const REACTION_TYPES = [
    "SIX",
    "FOUR",
    "WICKET",
    "AMAZING",
    "SUPPORT_TEAM_A",
    "SUPPORT_TEAM_B",
] as const;

export type ReactionTypeValue = (typeof REACTION_TYPES)[number];

export const engagementMatchParamsSchema = z.object({
    matchId: z.string().uuid(),
});

export const sendReactionSchema = z
    .object({
        reaction: z.enum(REACTION_TYPES).optional(),
        type: z.enum(REACTION_TYPES).optional(),
    })
    .transform((value, ctx) => {
        if (value.reaction && value.type && value.reaction !== value.type) {
            ctx.addIssue({
                code: "custom",
                message: "Conflicting reaction values",
            });
            return z.NEVER;
        }

        const reaction = value.reaction ?? value.type;
        if (!reaction) {
            ctx.addIssue({
                code: "custom",
                message: "reaction is required",
            });
            return z.NEVER;
        }

        return { reaction };
    });

export type SendReactionInput = z.infer<typeof sendReactionSchema>;
