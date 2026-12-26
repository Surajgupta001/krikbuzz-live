import { z } from "zod";

const booleanishQuery = z.preprocess((value) => {
    if (value === undefined) return undefined;
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (normalized === "true" || normalized === "1") return true;
        if (normalized === "false" || normalized === "0") return false;
    }
    return value;
}, z.boolean().optional());

export const aiMatchParamsSchema = z.object({
    matchId: z.string().uuid(),
});

export const aiMatchBallParamsSchema = z.object({
    matchId: z.string().uuid(),
    ballId: z.string().uuid(),
});

export const aiMatchInningsParamsSchema = z.object({
    matchId: z.string().uuid(),
    inningsId: z.string().uuid(),
});

export const aiConversationParamsSchema = z.object({
    conversationId: z.string().uuid(),
});

export const aiPaginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const commentaryListQuerySchema = aiPaginationQuerySchema.extend({
    inningsId: z.string().uuid().optional(),
});

export const conversationListQuerySchema = aiPaginationQuerySchema;

export const askMatchSchema = z
    .object({
        question: z.string().trim().min(1).max(1000),
        conversationId: z.string().uuid().optional(),
    })
    .strict();

export const createConversationSchema = z
    .object({
        title: z.string().trim().min(1).max(120).optional(),
    })
    .strict();

export const generateOptionsSchema = z
    .object({
        force: z.boolean().optional(),
        regenerate: z.boolean().optional(),
    })
    .strict();

export const generationQuerySchema = z.object({
    force: booleanishQuery,
    regenerate: booleanishQuery,
});

export const commentaryOutputSchema = z.object({
    commentary: z.string().trim().min(1).max(1200),
});

export const askAnswerOutputSchema = z.object({
    answer: z.string().trim().min(1).max(4000),
    dataAvailable: z.boolean(),
    factsUsed: z.array(z.string().trim().min(1).max(300)).max(12).default([]),
});

export const inningsSummaryOutputSchema = z.object({
    headline: z.string().trim().min(1).max(200),
    overview: z.string().trim().min(1).max(3000),
    turningPoints: z.array(z.string().trim().min(1).max(300)).max(8).default([]),
    strongPhases: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
    weakPhases: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
    topBatter: z.string().trim().max(200).default(""),
    topBowler: z.string().trim().max(200).default(""),
    importantPartnership: z.string().trim().max(300).default(""),
    assessment: z.string().trim().min(1).max(1200),
    dataAvailable: z.boolean(),
});

export const matchInsightsOutputSchema = z.object({
    battingMomentum: z.string().trim().min(1).max(1200),
    bowlingPerformance: z.string().trim().min(1).max(1200),
    runRateComparison: z.string().trim().min(1).max(1200),
    partnershipImpact: z.string().trim().min(1).max(1200),
    wicketImpact: z.string().trim().min(1).max(1200),
    teamComparison: z.string().trim().min(1).max(1200),
    pressureAssessment: z.string().trim().min(1).max(1200),
    interpretation: z.string().trim().min(1).max(2000),
    turningPoints: z.array(z.string().trim().min(1).max(300)).max(8).default([]),
    playerHighlights: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
    dataAvailable: z.boolean(),
});

export type CommentaryOutput = z.infer<typeof commentaryOutputSchema>;
export type AskAnswerOutput = z.infer<typeof askAnswerOutputSchema>;
export type InningsSummaryOutput = z.infer<typeof inningsSummaryOutputSchema>;
export type MatchInsightsOutput = z.infer<typeof matchInsightsOutputSchema>;
