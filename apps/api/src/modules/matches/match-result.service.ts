import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { emitToMatch } from "../../realtime/socket.js";
import {
    evaluatePredictionsAfterResult,
    notifyMatchResultAfterCommit,
} from "../engagement/engagement.hooks.js";
import { calculateMatchResult } from "./match-result.calculator.js";

export { calculateMatchResult, followOnLeadThreshold } from "./match-result.calculator.js";

export class MatchResultServiceError extends Error {
    constructor(
        message: string,
        public statusCode: number,
    ) {
        super(message);
        this.name = "MatchResultServiceError";
    }
}

export async function recalculateMatchResult(
    tx: Prisma.TransactionClient,
    matchId: string,
) {
    const match = await tx.match.findUnique({
        where: { id: matchId },
        include: {
            innings: {
                orderBy: { inningsNumber: "asc" },
                select: {
                    inningsNumber: true,
                    battingTeamId: true,
                    bowlingTeamId: true,
                    totalRuns: true,
                    wickets: true,
                    legalBalls: true,
                    status: true,
                    target: true,
                },
            },
        },
    });

    if (!match) {
        throw new MatchResultServiceError("Match not found", 404);
    }

    const calculation = calculateMatchResult(match);
    const wasCompleted = match.status === "COMPLETED";
    const shouldClearResult =
        !calculation.isFinal &&
        (wasCompleted ||
            match.resultType !== null ||
            match.resultSummary !== null ||
            match.winnerTeamId !== null ||
            match.completedAt !== null);
    const updatedMatch = calculation.isFinal
        ? await tx.match.update({
            where: { id: matchId },
            data: {
                status: "COMPLETED",
                resultType: calculation.resultType,
                winnerTeamId: calculation.winnerTeamId,
                resultSummary: calculation.resultSummary,
                completedAt: match.completedAt ?? new Date(),
            },
        })
        : shouldClearResult
            ? await tx.match.update({
                where: { id: matchId },
                data: {
                    status: "LIVE",
                    resultType: null,
                    winnerTeamId: null,
                    resultSummary: null,
                    completedAt: null,
                },
            })
            : match;

    return {
        match: updatedMatch,
        calculation,
        changed: calculation.isFinal
            ? !wasCompleted ||
              match.resultType !== calculation.resultType ||
              match.winnerTeamId !== calculation.winnerTeamId ||
              match.resultSummary !== calculation.resultSummary ||
              match.completedAt === null
            : shouldClearResult,
        completedNow: calculation.isFinal && !wasCompleted,
    };
}

export async function getMatchResult(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: {
            id: true,
            status: true,
            resultType: true,
            resultSummary: true,
            winnerTeamId: true,
            completedAt: true,
            teamARecord: true,
            teamBRecord: true,
            winnerTeam: true,
            innings: {
                orderBy: { inningsNumber: "asc" },
                select: {
                    id: true,
                    inningsNumber: true,
                    battingTeamId: true,
                    totalRuns: true,
                    wickets: true,
                    legalBalls: true,
                    status: true,
                    target: true,
                    isDeclared: true,
                },
            },
        },
    });

    if (!match) throw new MatchResultServiceError("Match not found", 404);
    return match;
}

export async function finalizeMatch(
    matchId: string,
    resultType: "DRAW" | "NO_RESULT",
    summary?: string,
) {
    const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${matchId} FOR UPDATE`;
        const match = await tx.match.findUnique({ where: { id: matchId } });
        if (!match) throw new MatchResultServiceError("Match not found", 404);
        if (match.status === "COMPLETED") {
            throw new MatchResultServiceError("Match is already completed", 409);
        }
        if (resultType === "DRAW" && match.format !== "TEST") {
            throw new MatchResultServiceError("Only Test matches can be finalized as a draw", 409);
        }
        if (resultType === "DRAW" && match.status !== "LIVE") {
            throw new MatchResultServiceError("Only a live Test match can be finalized as a draw", 409);
        }
        await tx.innings.updateMany({
            where: { matchId, status: "IN_PROGRESS" },
            data: { status: "COMPLETED" },
        });
        const updated = await tx.match.update({
            where: { id: matchId },
            data: {
                status: "COMPLETED",
                resultType,
                winnerTeamId: null,
                resultSummary: summary ?? (resultType === "DRAW" ? "Match drawn" : "Match ended with no result"),
                completedAt: new Date(),
            },
            include: {
                teamARecord: true,
                teamBRecord: true,
                innings: {
                    orderBy: { inningsNumber: "asc" },
                    select: {
                        id: true,
                        inningsNumber: true,
                        battingTeamId: true,
                        totalRuns: true,
                        wickets: true,
                        legalBalls: true,
                        status: true,
                        target: true,
                        isDeclared: true,
                    },
                },
            },
        });
        return updated;
    });

    const payload = {
        matchId,
        match: result,
        result: {
            resultType: result.resultType,
            winnerTeamId: result.winnerTeamId,
            resultSummary: result.resultSummary,
            completedAt: result.completedAt,
        },
        innings: result.innings,
    };
    emitToMatch(matchId, "match:result_updated", payload);
    emitToMatch(matchId, "match:completed", payload);

    await evaluatePredictionsAfterResult(matchId);
    await notifyMatchResultAfterCommit(result);

    return result;
}
