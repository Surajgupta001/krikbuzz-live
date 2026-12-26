import {
    calculateFieldingStatistics,
    type FieldingStatistics,
} from "../calculations/fielding.calculator.js";
import {
    getDatasetBallsForFormat,
    getParticipationMatchIds,
    getPlayerStatisticsDataset,
    type PlayerProfile,
    type PlayerStatisticsDataset,
} from "../repositories/player-statistics.repository.js";

export function buildFieldingStatistics(
    dataset: PlayerStatisticsDataset,
    playerId: string,
    format?: string,
): FieldingStatistics {
    const balls = getDatasetBallsForFormat(dataset, format);
    return calculateFieldingStatistics(balls, playerId);
}

export async function getPlayerFieldingStatistics(
    playerId: string,
    format?: string,
): Promise<{
    player: PlayerProfile;
    filters: { format: string | null };
    matchesPlayed: number;
} & FieldingStatistics> {
    const dataset = await getPlayerStatisticsDataset(playerId, format);
    const stats = buildFieldingStatistics(dataset, playerId, format);
    const matchesPlayed = getParticipationMatchIds(dataset, format).size;

    return {
        player: dataset.player,
        filters: { format: format ?? null },
        matchesPlayed,
        ...stats,
    };
}
