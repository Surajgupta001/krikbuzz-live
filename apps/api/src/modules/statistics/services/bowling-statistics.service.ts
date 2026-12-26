import {
    aggregateBowlingInnings,
    calculateBowlingInningsForBowler,
    type BowlingCareerStats,
    type BowlingInningsBreakdown,
} from "../calculations/bowling.calculator.js";
import { inningsKey } from "../calculations/statistics.helpers.js";
import {
    getDatasetBallsForFormat,
    getParticipationMatchIds,
    getPlayerStatisticsDataset,
    type PlayerProfile,
    type PlayerStatisticsDataset,
} from "../repositories/player-statistics.repository.js";

export function buildBowlingStatistics(
    dataset: PlayerStatisticsDataset,
    playerId: string,
    format?: string,
): BowlingCareerStats {
    const balls = getDatasetBallsForFormat(dataset, format);
    const inningsGroups = new Map<string, typeof balls>();
    const matchIds = new Set<string>();

    for (const ball of balls) {
        if (ball.bowlerId !== playerId) continue;
        const key = inningsKey(
            ball.matchId,
            ball.inningsId,
            ball.innings,
        );
        const group = inningsGroups.get(key) ?? [];
        group.push(ball);
        inningsGroups.set(key, group);
        matchIds.add(ball.matchId);
    }

    const bowlingInnings: BowlingInningsBreakdown[] = [];
    for (const group of inningsGroups.values()) {
        const breakdown = calculateBowlingInningsForBowler(
            playerId,
            group,
        );
        if (breakdown) bowlingInnings.push(breakdown);
    }

    return aggregateBowlingInnings(bowlingInnings, matchIds.size);
}

export async function getPlayerBowlingStatistics(
    playerId: string,
    format?: string,
): Promise<{
    player: PlayerProfile;
    filters: { format: string | null };
    matchesPlayed: number;
} & BowlingCareerStats> {
    const dataset = await getPlayerStatisticsDataset(playerId, format);
    const stats = buildBowlingStatistics(dataset, playerId, format);
    const matchesPlayed = getParticipationMatchIds(dataset, format).size;

    return {
        player: dataset.player,
        filters: { format: format ?? null },
        matchesPlayed,
        ...stats,
    };
}
