import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";
import { consumeRateLimit } from "../../lib/rate-limit.js";
import { emitToMatch } from "../../realtime/emitters.js";
import { EngagementError } from "./engagement.errors.js";
import {
    REACTION_TYPES,
    type ReactionTypeValue,
} from "./engagement.schema.js";
import type { ReactionCounts } from "./engagement.types.js";

const SEPARATOR = "\u0000";
const REACTION_RATE_LIMIT = 20;
const REACTION_RATE_WINDOW_MS = 10_000;
const FLUSH_INTERVAL_MS = 2_000;

const pendingMatchCounts = new Map<string, number>();
const pendingUserCounts = new Map<string, number>();
let activeFlush: Promise<void> | null = null;

function matchKey(matchId: string, type: ReactionTypeValue) {
    return `${matchId}${SEPARATOR}${type}`;
}

function userKey(
    userId: string,
    matchId: string,
    type: ReactionTypeValue,
) {
    return `${userId}${SEPARATOR}${matchId}${SEPARATOR}${type}`;
}

function incrementMap(map: Map<string, number>, key: string, amount = 1) {
    map.set(key, (map.get(key) ?? 0) + amount);
}

function restoreSnapshot(
    matchEntries: Array<[string, number]>,
    userEntries: Array<[string, number]>,
) {
    for (const [key, count] of matchEntries) {
        incrementMap(pendingMatchCounts, key, count);
    }
    for (const [key, count] of userEntries) {
        incrementMap(pendingUserCounts, key, count);
    }
}

async function doFlush() {
    if (pendingMatchCounts.size === 0 && pendingUserCounts.size === 0) {
        return;
    }

    const matchEntries = [...pendingMatchCounts.entries()];
    const userEntries = [...pendingUserCounts.entries()];
    pendingMatchCounts.clear();
    pendingUserCounts.clear();

    try {
        await prisma.$transaction(async (tx) => {
            for (const [key, count] of matchEntries) {
                const [matchId, type] = key.split(SEPARATOR) as [
                    string,
                    ReactionTypeValue,
                ];
                await tx.matchReactionAggregate.upsert({
                    where: { matchId_type: { matchId, type } },
                    update: { count: { increment: count } },
                    create: { matchId, type, count },
                });
            }

            for (const [key, count] of userEntries) {
                const [userId, matchId, type] = key.split(SEPARATOR) as [
                    string,
                    string,
                    ReactionTypeValue,
                ];
                await tx.userReactionAggregate.upsert({
                    where: {
                        userId_matchId_type: { userId, matchId, type },
                    },
                    update: { count: { increment: count } },
                    create: { userId, matchId, type, count },
                });
            }
        });
    } catch (error) {
        restoreSnapshot(matchEntries, userEntries);
        throw error;
    }
}

export async function flushReactionAggregates() {
    while (activeFlush) {
        await activeFlush;
    }

    if (pendingMatchCounts.size === 0 && pendingUserCounts.size === 0) {
        return;
    }

    activeFlush = doFlush();
    try {
        await activeFlush;
    } finally {
        activeFlush = null;
    }
}

const flushTimer = setInterval(() => {
    void flushReactionAggregates().catch((error) => {
        logger.error({ error }, "Failed to flush reaction aggregates");
    });
}, FLUSH_INTERVAL_MS);
flushTimer.unref();

function emptyReactionCounts(): Record<ReactionTypeValue, number> {
    return {
        SIX: 0,
        FOUR: 0,
        WICKET: 0,
        AMAZING: 0,
        SUPPORT_TEAM_A: 0,
        SUPPORT_TEAM_B: 0,
    };
}

function addPendingMatchCounts(
    matchId: string,
    counts: Record<ReactionTypeValue, number>,
) {
    for (const [key, count] of pendingMatchCounts) {
        const [keyMatchId, type] = key.split(SEPARATOR) as [
            string,
            ReactionTypeValue,
        ];
        if (keyMatchId === matchId) {
            counts[type] += count;
        }
    }
}

export async function getReactionCountsForMatch(
    matchId: string,
): Promise<ReactionCounts> {
    const stored = await prisma.matchReactionAggregate.findMany({
        where: { matchId },
        select: { type: true, count: true },
    });
    const byType = emptyReactionCounts();

    for (const row of stored) {
        if (row.type in byType) {
            byType[row.type] += row.count;
        }
    }

    addPendingMatchCounts(matchId, byType);

    const total = REACTION_TYPES.reduce(
        (sum, type) => sum + byType[type],
        0,
    );

    return {
        total,
        byType,
        supportTeamA: byType.SUPPORT_TEAM_A,
        supportTeamB: byType.SUPPORT_TEAM_B,
    };
}

export function getPendingUserReactionTotal(userId: string) {
    let total = 0;
    for (const [key, count] of pendingUserCounts) {
        const [keyUserId] = key.split(SEPARATOR);
        if (keyUserId === userId) {
            total += count;
        }
    }
    return total;
}

export async function sendReaction(
    userId: string,
    matchId: string,
    reaction: ReactionTypeValue,
) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
    });

    if (!match) {
        throw new EngagementError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    const rateLimit = await consumeRateLimit(
        `reaction:${userId}:${matchId}`,
        REACTION_RATE_LIMIT,
        REACTION_RATE_WINDOW_MS,
    );

    if (!rateLimit.allowed) {
        throw new EngagementError(
            "Too many reactions. Please slow down.",
            429,
            "RATE_LIMITED",
        );
    }

    incrementMap(pendingMatchCounts, matchKey(matchId, reaction));
    incrementMap(pendingUserCounts, userKey(userId, matchId, reaction));

    const counts = await getReactionCountsForMatch(matchId);

    emitToMatch(matchId, "reaction:new", {
        matchId,
        reaction,
        counts,
        totalReactions: counts.total,
        createdAt: new Date().toISOString(),
    });

    return {
        matchId,
        reaction,
        counts,
        total: counts.total,
        totalReactions: counts.total,
    };
}
