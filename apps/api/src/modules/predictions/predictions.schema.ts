import { z } from "zod";

import { PredictionStatus } from "../../generated/prisma/client.js";

export const predictionMatchParamsSchema = z.object({
    matchId: z.string().uuid(),
});

export const predictionIdParamsSchema = z.object({
    predictionId: z.string().uuid(),
});

export const createPredictionSchema = z
    .object({
        predictedWinnerTeamId: z.string().uuid().optional(),
        predictedTeamId: z.string().uuid().optional(),
        teamId: z.string().uuid().optional(),
    })
    .transform((value, ctx) => {
        const candidates = [
            value.predictedWinnerTeamId,
            value.predictedTeamId,
            value.teamId,
        ].filter((candidate): candidate is string => Boolean(candidate));

        if (candidates.length === 0) {
            ctx.addIssue({
                code: "custom",
                message: "predictedWinnerTeamId is required",
            });
            return z.NEVER;
        }

        if (new Set(candidates).size > 1) {
            ctx.addIssue({
                code: "custom",
                message: "Conflicting predicted winner values",
            });
            return z.NEVER;
        }

        return { predictedWinnerTeamId: candidates[0]! };
    });

export const updatePredictionSchema = createPredictionSchema;

export const predictionHistoryQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(PredictionStatus).optional(),
    matchId: z.string().uuid().optional(),
});

export type CreatePredictionInput = z.infer<typeof createPredictionSchema>;
export type UpdatePredictionInput = z.infer<typeof updatePredictionSchema>;
export type PredictionHistoryQuery = z.infer<
    typeof predictionHistoryQuerySchema
>;
