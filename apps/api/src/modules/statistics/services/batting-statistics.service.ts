import {
    aggregateBattingInnings,
    calculateBattingInningsForPlayer,
    type BattingCareerStats,
} from "../calculations/batting.calculator.js";
import { inningsKey } from "../calculations/statistics.helpers.js";
import {
    getDatasetBallsForFormat,
    getParticipationMatchIds,
    getPlayerStatisticsDataset,
    type PlayerProfile,
    type PlayerStatisticsDataset,
} from "../repositories/player-statistics.repository.js";

export interface BattingStatisticsResult extends BattingCareerStats {
    matches: number;
    matchesPlayed: number;
}

export function buildBattingStatistics(
    dataset: PlayerStatisticsDataset,
    playerId: string,
    format?: string,
): BattingStatisticsResult {
    const balls = getDatasetBallsForFormat(dataset, format);
    const matchesPlayed = getParticipationMatchIds(dataset, format).size;
    const inningsGroups = new Map<
        string,
        typeof balls
    >();

    for (const ball of balls) {
        const key = inningsKey(
            ball.matchId,
            ball.inningsId,
            ball.innings,
        );
        const group = inningsGroups.get(key) ?? [];
        group.push(ball);
        inningsGroups.set(key, group);
    }

    const battingInnings = [];
    for (const group of inningsGroups.values()) {
        const breakdown = calculateBattingInningsForPlayer(playerId, group);
        if (breakdown) battingInnings.push(breakdown);
    }

    return {
        ...aggregateBattingInnings(battingInnings),
        matches: matchesPlayed,
        matchesPlayed,
    };
}

export async function getPlayerBattingStatistics(
    playerId: string,
    format?: string,
): Promise<{
    player: PlayerProfile;
    filters: { format: string | null };
    matchesPlayed: number;
} & BattingStatisticsResult> {
    const dataset = await getPlayerStatisticsDataset(playerId, format);
    const stats = buildBattingStatistics(dataset, playerId, format);

    return {
        player: dataset.player,
        filters: { format: format ?? null },
        ...stats,
    };
}
