import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import { AIError } from "../ai.errors.js";

const matchCoreInclude = {
    teamARecord: true,
    teamBRecord: true,
    winnerTeam: true,
    playerOfMatch: true,
    innings: {
        orderBy: { inningsNumber: "asc" as const },
        include: {
            battingTeam: true,
            bowlingTeam: true,
            striker: true,
            nonStriker: true,
            currentBowler: true,
        },
    },
} satisfies Prisma.MatchInclude;

export type MatchCore = Prisma.MatchGetPayload<{
    include: typeof matchCoreInclude;
}>;

export async function requireMatchCore(matchId: string): Promise<MatchCore> {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: matchCoreInclude,
    });

    if (!match) {
        throw new AIError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    return match;
}

export async function requireMatchExists(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true, title: true, status: true, format: true },
    });

    if (!match) {
        throw new AIError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    return match;
}

export async function findRecentCompletedMatchesForTeam(
    teamId: string,
    excludeMatchId: string,
    limit = 5,
) {
    const matches = await prisma.match.findMany({
        where: {
            status: "COMPLETED",
            id: { not: excludeMatchId },
            OR: [{ teamAId: teamId }, { teamBId: teamId }],
        },
        orderBy: [
            { completedAt: { sort: "desc", nulls: "last" } },
            { createdAt: "desc" },
        ],
        take: limit,
        select: {
            id: true,
            title: true,
            format: true,
            completedAt: true,
            resultType: true,
            resultSummary: true,
            winnerTeamId: true,
            teamAId: true,
            teamBId: true,
            teamA: true,
            teamB: true,
            teamARecord: { select: { id: true, name: true } },
            teamBRecord: { select: { id: true, name: true } },
            innings: {
                orderBy: { inningsNumber: "asc" },
                select: {
                    inningsNumber: true,
                    battingTeamId: true,
                    totalRuns: true,
                    wickets: true,
                    legalBalls: true,
                    status: true,
                },
            },
        },
    });

    return matches.map((match) => {
        const opponent =
            match.teamAId === teamId
                ? match.teamBRecord?.name ?? match.teamB
                : match.teamARecord?.name ?? match.teamA;
        const outcome =
            match.winnerTeamId === null
                ? match.resultType === "TIE" || match.resultType === "DRAW"
                    ? "TIE_OR_DRAW"
                    : "NO_RESULT"
                : match.winnerTeamId === teamId
                  ? "WON"
                  : "LOST";

        return {
            matchId: match.id,
            title: match.title,
            format: match.format,
            completedAt: match.completedAt,
            opponent,
            outcome,
            resultType: match.resultType,
            resultSummary: match.resultSummary,
            innings: match.innings.map((innings) => ({
                inningsNumber: innings.inningsNumber,
                battingTeamId: innings.battingTeamId,
                score: `${innings.totalRuns}/${innings.wickets}`,
                overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
                status: innings.status,
            })),
        };
    });
}
