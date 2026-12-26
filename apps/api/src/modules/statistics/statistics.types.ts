import type { z } from "zod";

import type {
    assignPlayerOfMatchSchema,
    battingLeaderboardQuerySchema,
    bowlingLeaderboardQuerySchema,
    fieldingLeaderboardQuerySchema,
    matchIdParamsSchema,
    matchInningsParamsSchema,
    playerIdParamsSchema,
    playerMatchesQuerySchema,
    playerRecentPerformancesQuerySchema,
    playerStatisticsQuerySchema,
    teamIdParamsSchema,
    teamMatchesQuerySchema,
    teamStatisticsQuerySchema,
} from "./statistics.schema.js";

export type StatisticsFormat = "T20" | "ODI" | "TEST";

export type PlayerStatisticsQuery = z.infer<
    typeof playerStatisticsQuerySchema
>;
export type PlayerRecentPerformancesQuery = z.infer<
    typeof playerRecentPerformancesQuerySchema
>;
export type PlayerMatchesQuery = z.infer<typeof playerMatchesQuerySchema>;
export type TeamStatisticsQuery = z.infer<typeof teamStatisticsQuerySchema>;
export type TeamMatchesQuery = z.infer<typeof teamMatchesQuerySchema>;
export type BattingLeaderboardQuery = z.infer<
    typeof battingLeaderboardQuerySchema
>;
export type BowlingLeaderboardQuery = z.infer<
    typeof bowlingLeaderboardQuerySchema
>;
export type FieldingLeaderboardQuery = z.infer<
    typeof fieldingLeaderboardQuerySchema
>;

export type PlayerIdParams = z.infer<typeof playerIdParamsSchema>;
export type TeamIdParams = z.infer<typeof teamIdParamsSchema>;
export type MatchIdParams = z.infer<typeof matchIdParamsSchema>;
export type MatchInningsParams = z.infer<typeof matchInningsParamsSchema>;
export type AssignPlayerOfMatchInput = z.infer<
    typeof assignPlayerOfMatchSchema
>;

export interface PlayerSummary {
    id: string;
    name: string;
    fullName: string | null;
    country: string;
    role: string;
    image: string | null;
    team?: {
        id: string;
        name: string;
        shortName: string;
    } | null;
}

export interface TeamSummary {
    id: string;
    name: string;
    shortName: string;
    country: string;
    logo: string | null;
}

export interface Pagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export function buildPagination(
    page: number,
    limit: number,
    total: number,
): Pagination {
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    return {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && total > 0,
    };
}
