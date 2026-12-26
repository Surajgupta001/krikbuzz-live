import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { StatisticsError } from "../statistics.errors.js";

const playerMiniSelect = {
    id: true,
    name: true,
    fullName: true,
    country: true,
    role: true,
} satisfies Prisma.PlayerSelect;

const teamMiniSelect = {
    id: true,
    name: true,
    shortName: true,
} satisfies Prisma.TeamSelect;

const matchBaseSelect = {
    id: true,
    title: true,
    teamA: true,
    teamB: true,
    teamAId: true,
    teamBId: true,
    venue: true,
    format: true,
    testDays: true,
    status: true,
    resultType: true,
    resultSummary: true,
    winnerTeamId: true,
    playerOfMatchId: true,
    scheduledAt: true,
    completedAt: true,
    createdAt: true,
    teamARecord: { select: teamMiniSelect },
    teamBRecord: { select: teamMiniSelect },
    winnerTeam: { select: teamMiniSelect },
    playerOfMatch: { select: playerMiniSelect },
    innings: {
        orderBy: { inningsNumber: "asc" },
        select: {
            id: true,
            matchId: true,
            inningsNumber: true,
            battingTeamId: true,
            bowlingTeamId: true,
            totalRuns: true,
            wickets: true,
            legalBalls: true,
            target: true,
            isDeclared: true,
            status: true,
            strikerId: true,
            nonStrikerId: true,
            currentBowlerId: true,
            battingTeam: { select: teamMiniSelect },
            bowlingTeam: { select: teamMiniSelect },
            striker: { select: playerMiniSelect },
            nonStriker: { select: playerMiniSelect },
            currentBowler: { select: playerMiniSelect },
        },
    },
} satisfies Prisma.MatchSelect;

const matchAnalyticsBallSelect = {
    id: true,
    matchId: true,
    inningsId: true,
    innings: true,
    seq: true,
    over: true,
    ballInOver: true,
    strikerId: true,
    nonStrikerId: true,
    bowlerId: true,
    batterRuns: true,
    extras: true,
    totalRuns: true,
    extraType: true,
    wideRuns: true,
    noBallRuns: true,
    byeRuns: true,
    legByeRuns: true,
    penaltyRuns: true,
    isLegal: true,
    isWicket: true,
    wicketType: true,
    dismissedPlayerId: true,
    fielderId: true,
    commentary: true,
    striker: { select: playerMiniSelect },
    nonStriker: { select: playerMiniSelect },
    bowler: { select: playerMiniSelect },
    dismissedPlayer: { select: playerMiniSelect },
    fielder: { select: playerMiniSelect },
} satisfies Prisma.BallSelect;

export type MatchBase = Prisma.MatchGetPayload<{
    select: typeof matchBaseSelect;
}>;

export type MatchInningsBase = MatchBase["innings"][number];

export type MatchAnalyticsBall = Prisma.BallGetPayload<{
    select: typeof matchAnalyticsBallSelect;
}>;

export async function findMatchAnalyticsBase(
    matchId: string,
): Promise<MatchBase> {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: matchBaseSelect,
    });

    if (!match) {
        throw new StatisticsError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    return match;
}

export async function findMatchAnalyticsBalls(
    matchId: string,
    inningsId?: string,
): Promise<MatchAnalyticsBall[]> {
    return prisma.ball.findMany({
        where: {
            matchId,
            ...(inningsId ? { inningsId } : {}),
        },
        select: matchAnalyticsBallSelect,
        orderBy: [{ seq: "asc" }, { id: "asc" }],
    });
}
