import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { NotificationType } from "../../generated/prisma/client.js";
import { createNotification } from "../notifications/notifications.service.js";
import { PredictionError } from "./predictions.errors.js";
import type {
    CreatePredictionInput,
    PredictionHistoryQuery,
    UpdatePredictionInput,
} from "./predictions.schema.js";
import type {
    PredictionMatchInfo,
    PredictionRecord,
    PredictionTeamInfo,
} from "./predictions.types.js";

const teamSelect = {
    id: true,
    name: true,
    shortName: true,
    country: true,
} satisfies Prisma.TeamSelect;

const predictionMatchInclude = {
    teamARecord: { select: teamSelect },
    teamBRecord: { select: teamSelect },
} satisfies Prisma.MatchInclude;

const predictionUserSelect = {
    id: true,
    name: true,
    role: true,
} satisfies Prisma.UserSelect;

type PredictionMatch = Prisma.MatchGetPayload<{
    include: typeof predictionMatchInclude;
}>;

type PredictionWithMatch = PredictionRecord & {
    match: PredictionMatch;
};

function roundTo(value: number, decimals = 2): number {
    const factor = 10 ** decimals;
    return Math.round((value + Number.EPSILON) * factor) / factor;
}

function getPredictionDeadline(match: {
    scheduledAt: Date | null;
}): Date | null {
    return match.scheduledAt;
}

function isPredictionLocked(
    match: {
        status: PredictionMatch["status"];
        scheduledAt: Date | null;
    },
    now = new Date(),
): boolean {
    if (match.status !== "SCHEDULED") return true;
    if (match.scheduledAt && match.scheduledAt.getTime() <= now.getTime()) {
        return true;
    }
    return false;
}

function getTeamInfo(
    match: PredictionMatch,
    teamId: string,
): PredictionTeamInfo | null {
    if (match.teamARecord?.id === teamId) return match.teamARecord;
    if (match.teamBRecord?.id === teamId) return match.teamBRecord;
    return null;
}

function getPredictedTeamName(match: PredictionMatch, teamId: string) {
    if (match.teamARecord?.id === teamId) return match.teamARecord.name;
    if (match.teamBRecord?.id === teamId) return match.teamBRecord.name;
    if (match.teamAId === teamId) return match.teamA;
    if (match.teamBId === teamId) return match.teamB;
    return null;
}

function serializePrediction(
    prediction: PredictionWithMatch,
    user?: { id: string; name: string; role: string },
) {
    return {
        id: prediction.id,
        userId: prediction.userId,
        matchId: prediction.matchId,
        predictedWinnerTeamId: prediction.predictedWinnerTeamId,
        predictedWinner: getTeamInfo(
            prediction.match,
            prediction.predictedWinnerTeamId,
        ) ?? {
            id: prediction.predictedWinnerTeamId,
            name:
                getPredictedTeamName(
                    prediction.match,
                    prediction.predictedWinnerTeamId,
                ) ?? "Unknown Team",
            shortName: "",
            country: "",
        },
        status: prediction.status,
        isCorrect:
            prediction.status === "PENDING"
                ? null
                : prediction.status === "CORRECT",
        evaluatedAt: prediction.evaluatedAt,
        createdAt: prediction.createdAt,
        updatedAt: prediction.updatedAt,
        ...(user ? { user } : {}),
        match: {
            id: prediction.match.id,
            title: prediction.match.title,
            teamA: prediction.match.teamA,
            teamB: prediction.match.teamB,
            teamAId: prediction.match.teamAId,
            teamBId: prediction.match.teamBId,
            format: prediction.match.format,
            status: prediction.match.status,
            scheduledAt: prediction.match.scheduledAt,
            resultType: prediction.match.resultType,
            resultSummary: prediction.match.resultSummary,
            winnerTeamId: prediction.match.winnerTeamId,
            completedAt: prediction.match.completedAt,
        },
    };
}

async function findMatchForPrediction(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: predictionMatchInclude,
    });

    if (!match) {
        throw new PredictionError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    return match;
}

function validatePredictedTeam(match: PredictionMatch, teamId: string) {
    if (!match.teamAId || !match.teamBId) {
        throw new PredictionError(
            "Both teams must be linked before predictions can be made",
            409,
            "MATCH_TEAMS_NOT_CONFIGURED",
        );
    }

    if (teamId !== match.teamAId && teamId !== match.teamBId) {
        throw new PredictionError(
            "Predicted team must be one of the teams playing this match",
            400,
            "INVALID_PREDICTED_TEAM",
        );
    }
}

function ensurePredictionOpen(
    match: Pick<PredictionMatch, "status" | "scheduledAt">,
) {
    if (isPredictionLocked(match)) {
        throw new PredictionError(
            "Predictions are locked because the match has started",
            409,
            "PREDICTION_LOCKED",
        );
    }
}

async function buildPredictionSummary(match: PredictionMatch) {
    const grouped = await prisma.prediction.groupBy({
        by: ["predictedWinnerTeamId"],
        where: { matchId: match.id },
        _count: { _all: true },
    });

    const countByTeam = new Map(
        grouped.map((row) => [row.predictedWinnerTeamId, row._count._all]),
    );
    const totalPredictions = grouped.reduce(
        (total, row) => total + row._count._all,
        0,
    );

    const distribution = [match.teamARecord, match.teamBRecord]
        .filter((team): team is PredictionTeamInfo => team !== null)
        .map((team) => {
            const predictions = countByTeam.get(team.id) ?? 0;
            return {
                teamId: team.id,
                teamName: team.name,
                shortName: team.shortName,
                predictions,
                percentage:
                    totalPredictions > 0
                        ? roundTo((predictions / totalPredictions) * 100)
                        : 0,
            };
        });

    const teamACount = match.teamAId
        ? (countByTeam.get(match.teamAId) ?? 0)
        : 0;
    const teamBCount = match.teamBId
        ? (countByTeam.get(match.teamBId) ?? 0)
        : 0;

    return {
        matchId: match.id,
        matchTitle: match.title,
        format: match.format,
        status: match.status,
        scheduledAt: match.scheduledAt,
        completedAt: match.completedAt,
        resultType: match.resultType,
        resultSummary: match.resultSummary,
        winnerTeamId: match.winnerTeamId,
        locked: isPredictionLocked(match),
        predictionDeadline: getPredictionDeadline(match),
        totalPredictions,
        participants: totalPredictions,
        distribution,
        teamAPercent:
            totalPredictions > 0
                ? roundTo((teamACount / totalPredictions) * 100)
                : 0,
        teamBPercent:
            totalPredictions > 0
                ? roundTo((teamBCount / totalPredictions) * 100)
                : 0,
    };
}

async function loadPredictionById(predictionId: string) {
    const prediction = await prisma.prediction.findUnique({
        where: { id: predictionId },
        include: { match: { include: predictionMatchInclude } },
    });

    if (!prediction) {
        throw new PredictionError(
            "Prediction not found",
            404,
            "PREDICTION_NOT_FOUND",
        );
    }

    return prediction;
}

export async function createPrediction(
    userId: string,
    matchId: string,
    input: CreatePredictionInput,
) {
    const match = await findMatchForPrediction(matchId);
    ensurePredictionOpen(match);
    validatePredictedTeam(match, input.predictedWinnerTeamId);

    try {
        const prediction = await prisma.prediction.create({
            data: {
                userId,
                matchId,
                predictedWinnerTeamId: input.predictedWinnerTeamId,
            },
            include: { match: { include: predictionMatchInclude } },
        });

        return serializePrediction(prediction);
    } catch (error) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            throw new PredictionError(
                "You already have a prediction for this match",
                409,
                "PREDICTION_ALREADY_EXISTS",
            );
        }

        throw error;
    }
}

export async function getPredictionForMatch(
    matchId: string,
    userId?: string,
) {
    const match = await findMatchForPrediction(matchId);
    const [summary, userPrediction] = await Promise.all([
        buildPredictionSummary(match),
        userId
            ? prisma.prediction.findUnique({
                  where: { userId_matchId: { userId, matchId } },
                  include: { match: { include: predictionMatchInclude } },
              })
            : Promise.resolve(null),
    ]);

    return {
        match: {
            id: match.id,
            title: match.title,
            teamA: match.teamA,
            teamB: match.teamB,
            teamAId: match.teamAId,
            teamBId: match.teamBId,
            teamARecord: match.teamARecord,
            teamBRecord: match.teamBRecord,
            format: match.format,
            status: match.status,
            scheduledAt: match.scheduledAt,
            resultType: match.resultType,
            resultSummary: match.resultSummary,
            winnerTeamId: match.winnerTeamId,
            completedAt: match.completedAt,
        },
        locked: summary.locked,
        predictionDeadline: summary.predictionDeadline,
        summary,
        userPrediction: userPrediction
            ? serializePrediction(userPrediction)
            : null,
    };
}

export async function getPredictionSummary(matchId: string) {
    const match = await findMatchForPrediction(matchId);
    return buildPredictionSummary(match);
}

async function getPredictionStatistics(userId: string) {
    const grouped = await prisma.prediction.groupBy({
        by: ["status"],
        where: { userId },
        _count: { _all: true },
    });

    const counts = new Map(
        grouped.map((row) => [row.status, row._count._all]),
    );
    const totalPredictions = grouped.reduce(
        (total, row) => total + row._count._all,
        0,
    );
    const pendingPredictions = counts.get("PENDING") ?? 0;
    const correctPredictions = counts.get("CORRECT") ?? 0;
    const incorrectPredictions = counts.get("INCORRECT") ?? 0;
    const settledPredictions = correctPredictions + incorrectPredictions;

    return {
        totalPredictions,
        pendingPredictions,
        correctPredictions,
        incorrectPredictions,
        settledPredictions,
        predictionAccuracy:
            settledPredictions > 0
                ? roundTo((correctPredictions / settledPredictions) * 100)
                : 0,
    };
}

async function loadUserPredictions(userId: string) {
    const predictions = await prisma.prediction.findMany({
        where: { userId },
        include: { match: { include: predictionMatchInclude } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    return predictions.map((prediction) =>
        serializePrediction(prediction),
    );
}

export async function getMyPredictions(userId: string) {
    const [statistics, predictions] = await Promise.all([
        getPredictionStatistics(userId),
        loadUserPredictions(userId),
    ]);

    return {
        statistics,
        predictions,
    };
}

export async function getMyPredictionHistory(
    userId: string,
    query: PredictionHistoryQuery,
) {
    const where = {
        userId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.matchId ? { matchId: query.matchId } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [predictions, total] = await prisma.$transaction([
        prisma.prediction.findMany({
            where,
            include: { match: { include: predictionMatchInclude } },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip,
            take: query.limit,
        }),
        prisma.prediction.count({ where }),
    ]);

    const totalPages = Math.ceil(total / query.limit);

    return {
        data: predictions.map((prediction) =>
            serializePrediction(prediction),
        ),
        pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages,
            hasNextPage: query.page < totalPages,
            hasPreviousPage: query.page > 1,
        },
    };
}

export async function updatePrediction(
    userId: string,
    predictionId: string,
    input: UpdatePredictionInput,
) {
    const existing = await loadPredictionById(predictionId);

    if (existing.userId !== userId) {
        throw new PredictionError(
            "Prediction not found",
            404,
            "PREDICTION_NOT_FOUND",
        );
    }

    ensurePredictionOpen(existing.match);
    validatePredictedTeam(existing.match, input.predictedWinnerTeamId);

    const updated = await prisma.prediction.update({
        where: { id: predictionId },
        data: {
            predictedWinnerTeamId: input.predictedWinnerTeamId,
            status: "PENDING",
            evaluatedAt: null,
        },
        include: { match: { include: predictionMatchInclude } },
    });

    return serializePrediction(updated);
}

export async function evaluateMatchPredictions(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: {
            id: true,
            title: true,
            status: true,
            resultType: true,
            resultSummary: true,
            winnerTeamId: true,
            completedAt: true,
        },
    });

    if (!match) {
        return { evaluated: 0, updated: 0 };
    }

    const predictions = await prisma.prediction.findMany({
        where: { matchId },
        orderBy: { id: "asc" },
    });

    let updatedCount = 0;

    for (const prediction of predictions) {
        let nextStatus: PredictionRecord["status"] = "PENDING";

        if (match.status === "COMPLETED" && match.resultType) {
            if (
                (match.resultType === "TEAM_A_WON" ||
                    match.resultType === "TEAM_B_WON") &&
                match.winnerTeamId
            ) {
                nextStatus =
                    prediction.predictedWinnerTeamId === match.winnerTeamId
                        ? "CORRECT"
                        : "INCORRECT";
            } else {
                nextStatus = "INCORRECT";
            }
        }

        if (prediction.status === nextStatus) continue;

        const evaluatedAt = nextStatus === "PENDING" ? null : new Date();
        await prisma.prediction.update({
            where: { id: prediction.id },
            data: { status: nextStatus, evaluatedAt },
        });
        updatedCount += 1;

        if (nextStatus !== "PENDING") {
            const isCorrect = nextStatus === "CORRECT";
            await createNotification({
                userId: prediction.userId,
                type: NotificationType.PREDICTION_RESULT,
                title: isCorrect
                    ? "Prediction correct"
                    : "Prediction incorrect",
                message: isCorrect
                    ? `Your prediction for ${match.title} was correct.`
                    : `Your prediction for ${match.title} was incorrect${
                          match.resultSummary
                              ? `. ${match.resultSummary}`
                              : "."
                      }`,
                data: {
                    matchId: match.id,
                    predictionId: prediction.id,
                    status: nextStatus,
                    resultType: match.resultType,
                    winnerTeamId: match.winnerTeamId,
                },
                matchId: match.id,
                dedupeKey: `prediction-result:${prediction.id}:${nextStatus}`,
            });
        }
    }

    return {
        evaluated: predictions.length,
        updated: updatedCount,
    };
}

export const predictionMatchQuery = {
    include: predictionMatchInclude,
    userSelect: predictionUserSelect,
};
