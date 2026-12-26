import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";
import type { ReactionType } from "../../generated/prisma/client.js";
import { EngagementError } from "./engagement.errors.js";
import {
    flushReactionAggregates,
    getPendingUserReactionTotal,
    getReactionCountsForMatch,
} from "./reactions.service.js";

function roundTo(value: number, decimals = 2): number {
    const factor = 10 ** decimals;
    return Math.round((value + Number.EPSILON) * factor) / factor;
}

async function safelyFlushReactions() {
    try {
        await flushReactionAggregates();
    } catch (error) {
        logger.error({ error }, "Reaction aggregate flush failed");
    }
}

function emptyReactionBreakdown(): Record<ReactionType, number> {
    return {
        SIX: 0,
        FOUR: 0,
        WICKET: 0,
        AMAZING: 0,
        SUPPORT_TEAM_A: 0,
        SUPPORT_TEAM_B: 0,
    };
}

export async function getMatchReactionSummary(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
    });

    if (!match) {
        throw new EngagementError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    await safelyFlushReactions();
    const counts = await getReactionCountsForMatch(matchId);

    return {
        matchId,
        total: counts.total,
        totalReactions: counts.total,
        counts,
        byType: counts.byType,
        supportTeamA: counts.supportTeamA,
        supportTeamB: counts.supportTeamB,
    };
}

export async function getUserEngagement(userId: string) {
    await safelyFlushReactions();

    const [
        predictionGroups,
        recentPredictions,
        totalChatMessages,
        deletedChatMessages,
        recentMessages,
        reactionTotals,
        reactionRows,
        pendingReactions,
    ] = await Promise.all([
        prisma.prediction.groupBy({
            by: ["status"],
            where: { userId },
            _count: { _all: true },
        }),
        prisma.prediction.findMany({
            where: { userId },
            include: {
                match: { select: { id: true, title: true } },
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 10,
        }),
        prisma.chatMessage.count({
            where: { userId, isDeleted: false },
        }),
        prisma.chatMessage.count({
            where: { userId, isDeleted: true },
        }),
        prisma.chatMessage.findMany({
            where: { userId, isDeleted: false },
            include: {
                match: { select: { id: true, title: true } },
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 10,
        }),
        prisma.userReactionAggregate.aggregate({
            where: { userId },
            _sum: { count: true },
        }),
        prisma.userReactionAggregate.findMany({
            where: { userId, count: { gt: 0 } },
            include: {
                match: { select: { id: true, title: true } },
            },
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            take: 10,
        }),
        Promise.resolve().then(() => getPendingUserReactionTotal(userId)),
    ]);

    const statusCounts = new Map(
        predictionGroups.map((row) => [row.status, row._count._all]),
    );
    const correctPredictions = statusCounts.get("CORRECT") ?? 0;
    const incorrectPredictions = statusCounts.get("INCORRECT") ?? 0;
    const pendingPredictions = statusCounts.get("PENDING") ?? 0;
    const totalPredictions =
        correctPredictions + incorrectPredictions + pendingPredictions;
    const settledPredictions = correctPredictions + incorrectPredictions;

    const reactionBreakdown = emptyReactionBreakdown();
    for (const row of await prisma.userReactionAggregate.findMany({
        where: { userId },
        select: { type: true, count: true },
    })) {
        if (row.type in reactionBreakdown) {
            reactionBreakdown[row.type] += row.count;
        }
    }

    const reactionsSent =
        (reactionTotals._sum.count ?? 0) + pendingReactions;
    const totalEngagementActions =
        totalPredictions + totalChatMessages + reactionsSent;

    const activity = [
        ...recentPredictions.map((prediction) => ({
            type: "PREDICTION" as const,
            id: prediction.id,
            timestamp: prediction.createdAt,
            matchId: prediction.matchId,
            matchTitle: prediction.match.title,
            status: prediction.status,
            predictedWinnerTeamId: prediction.predictedWinnerTeamId,
        })),
        ...recentMessages.map((message) => ({
            type: "CHAT_MESSAGE" as const,
            id: message.id,
            timestamp: message.createdAt,
            matchId: message.matchId,
            matchTitle: message.match.title,
            text: message.text,
        })),
        ...reactionRows.map((row) => ({
            type: "REACTION" as const,
            id: row.id,
            timestamp: row.updatedAt,
            matchId: row.matchId,
            matchTitle: row.match.title,
            reaction: row.type,
            count: row.count,
        })),
    ]
        .sort((left, right) => right.timestamp.getTime() - left.timestamp.getTime())
        .slice(0, 10);

    return {
        userId,
        totalPredictions,
        correctPredictions,
        incorrectPredictions,
        pendingPredictions,
        settledPredictions,
        predictionAccuracy:
            settledPredictions > 0
                ? roundTo((correctPredictions / settledPredictions) * 100)
                : 0,
        totalChatMessages,
        deletedChatMessages,
        reactionsSent,
        reactionBreakdown,
        totalEngagementActions,
        recentEngagementActivity: activity,
    };
}

export async function getMatchEngagement(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: {
            id: true,
            title: true,
            format: true,
            status: true,
            teamA: true,
            teamB: true,
            teamAId: true,
            teamBId: true,
            teamARecord: {
                select: { id: true, name: true, shortName: true },
            },
            teamBRecord: {
                select: { id: true, name: true, shortName: true },
            },
        },
    });

    if (!match) {
        throw new EngagementError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    await safelyFlushReactions();

    const [
        predictionTotals,
        predictionUsers,
        registeredFans,
        totalChatMessages,
        chatUsers,
        reactionUsers,
        reactionCounts,
    ] = await Promise.all([
        prisma.prediction.groupBy({
            by: ["predictedWinnerTeamId"],
            where: { matchId },
            _count: { _all: true },
        }),
        prisma.prediction.findMany({
            where: { matchId },
            distinct: ["userId"],
            select: { userId: true },
        }),
        prisma.user.count({ where: { role: "FAN" } }),
        prisma.chatMessage.count({
            where: { matchId, isDeleted: false },
        }),
        prisma.chatMessage.findMany({
            where: { matchId, isDeleted: false },
            distinct: ["userId"],
            select: { userId: true },
        }),
        prisma.userReactionAggregate.findMany({
            where: { matchId, count: { gt: 0 } },
            distinct: ["userId"],
            select: { userId: true },
        }),
        getReactionCountsForMatch(matchId),
    ]);

    const totalPredictions = predictionTotals.reduce(
        (sum, row) => sum + row._count._all,
        0,
    );
    const predictionCounts = new Map(
        predictionTotals.map((row) => [
            row.predictedWinnerTeamId,
            row._count._all,
        ]),
    );
    const teamRows = [
        match.teamARecord ?? {
            id: match.teamAId ?? "",
            name: match.teamA,
            shortName: "",
        },
        match.teamBRecord ?? {
            id: match.teamBId ?? "",
            name: match.teamB,
            shortName: "",
        },
    ].filter((team) => Boolean(team.id));

    const predictionDistribution = teamRows.map((team) => {
        const predictions = predictionCounts.get(team.id) ?? 0;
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

    const activeParticipantIds = new Set<string>([
        ...predictionUsers.map((row) => row.userId),
        ...chatUsers.map((row) => row.userId),
        ...reactionUsers.map((row) => row.userId),
    ]);
    const participatingUsers = predictionUsers.length;
    const participationPercentage =
        registeredFans > 0
            ? roundTo((participatingUsers / registeredFans) * 100)
            : 0;
    const totalEngagementActions =
        totalPredictions + totalChatMessages + reactionCounts.total;

    return {
        match: {
            id: match.id,
            title: match.title,
            format: match.format,
            status: match.status,
            teamA: match.teamA,
            teamB: match.teamB,
            teamAId: match.teamAId,
            teamBId: match.teamBId,
        },
        totalPredictions,
        predictionParticipation: {
            participatingUsers,
            registeredFans,
            percentage: participationPercentage,
        },
        predictionDistribution,
        totalChatMessages,
        activeChatParticipants: chatUsers.length,
        activeParticipants: activeParticipantIds.size,
        totalReactions: reactionCounts.total,
        reactionCounts,
        fanEngagementSummary: {
            totalPredictions,
            totalChatMessages,
            totalReactions: reactionCounts.total,
            totalEngagementActions,
            uniqueActiveParticipants: activeParticipantIds.size,
            predictionParticipationPercentage: participationPercentage,
        },
    };
}
