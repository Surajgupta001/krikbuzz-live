import type { BattingCareerStats } from "../calculations/batting.calculator.js";
import type { BowlingCareerStats } from "../calculations/bowling.calculator.js";
import type { FieldingStatistics } from "../calculations/fielding.calculator.js";
import {
    buildBattingStatistics,
    type BattingStatisticsResult,
} from "./batting-statistics.service.js";
import { buildBowlingStatistics } from "./bowling-statistics.service.js";
import { buildFieldingStatistics } from "./fielding-statistics.service.js";
import { buildRecentPerformancesFromDataset } from "./recent-performances.service.js";
import {
    getDatasetAwardsForFormat,
    getParticipationMatchIds,
    getPlayerStatisticsDataset,
    type PlayerMatchInfo,
    type PlayerProfile,
    type PlayerStatisticsDataset,
} from "../repositories/player-statistics.repository.js";

export interface PlayerOfMatchAwardMatch {
    matchId: string;
    title: string;
    format: string;
    date: string | null;
    teamA: string;
    teamB: string;
    teamAId: string | null;
    teamBId: string | null;
    resultType: string | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
}

export interface PlayerStatisticsBreakdown {
    matchesPlayed: number;
    batting: BattingStatisticsResult;
    bowling: BowlingCareerStats;
    fielding: FieldingStatistics;
    playerOfMatchAwards: number;
    playerOfMatchMatches: PlayerOfMatchAwardMatch[];
}

export interface CareerRecords {
    highestScore: {
        runs: number;
        notOut: boolean;
        display: string;
    } | null;
    bestBowling: BowlingCareerStats["bestBowling"];
    centuries: number;
    fiveWicketHauls: number;
}

function toAwardMatch(match: PlayerMatchInfo): PlayerOfMatchAwardMatch {
    const date = match.completedAt ?? match.scheduledAt ?? match.createdAt;
    return {
        matchId: match.id,
        title: match.title,
        format: match.format,
        date: date.toISOString(),
        teamA: match.teamA,
        teamB: match.teamB,
        teamAId: match.teamAId,
        teamBId: match.teamBId,
        resultType: match.resultType,
        resultSummary: match.resultSummary,
        winnerTeamId: match.winnerTeamId,
    };
}

export function buildPlayerStatisticsBreakdown(
    dataset: PlayerStatisticsDataset,
    playerId: string,
    format?: string,
): PlayerStatisticsBreakdown {
    const batting = buildBattingStatistics(dataset, playerId, format);
    const bowling = buildBowlingStatistics(dataset, playerId, format);
    const fielding = buildFieldingStatistics(dataset, playerId, format);
    const matchesPlayed = getParticipationMatchIds(dataset, format).size;
    const awardMatches = getDatasetAwardsForFormat(dataset, format);

    return {
        matchesPlayed,
        batting,
        bowling,
        fielding,
        playerOfMatchAwards: awardMatches.length,
        playerOfMatchMatches: awardMatches.map(toAwardMatch),
    };
}

export async function getPlayerCareerProfile(
    playerId: string,
    format?: string,
): Promise<{
    player: PlayerProfile;
    filters: { format: string | null };
    matchesPlayed: number;
    batting: BattingCareerStats & { matches: number; matchesPlayed: number };
    bowling: BowlingCareerStats;
    fielding: FieldingStatistics;
    playerOfMatchAwards: number;
    playerOfMatchMatches: PlayerOfMatchAwardMatch[];
    careerRecords: CareerRecords;
    recentPerformances: ReturnType<typeof buildRecentPerformancesFromDataset>;
    byFormat: {
        overall: PlayerStatisticsBreakdown;
        T20: PlayerStatisticsBreakdown;
        ODI: PlayerStatisticsBreakdown;
        TEST: PlayerStatisticsBreakdown;
    };
}> {
    const dataset = await getPlayerStatisticsDataset(playerId);

    const overall = buildPlayerStatisticsBreakdown(
        dataset,
        playerId,
        undefined,
    );
    const scoped = format
        ? buildPlayerStatisticsBreakdown(dataset, playerId, format)
        : overall;

    const byFormat = {
        overall,
        T20: buildPlayerStatisticsBreakdown(dataset, playerId, "T20"),
        ODI: buildPlayerStatisticsBreakdown(dataset, playerId, "ODI"),
        TEST: buildPlayerStatisticsBreakdown(dataset, playerId, "TEST"),
    };

    const careerRecords: CareerRecords = {
        highestScore:
            overall.batting.innings > 0
                ? {
                      runs: overall.batting.highestScore,
                      notOut: overall.batting.highestScoreNotOut,
                      display: overall.batting.highestScoreDisplay,
                  }
                : null,
        bestBowling: overall.bowling.bestBowling,
        centuries: overall.batting.centuries,
        fiveWicketHauls: overall.bowling.fiveWicketHauls,
    };

    return {
        player: dataset.player,
        filters: { format: format ?? null },
        matchesPlayed: scoped.matchesPlayed,
        batting: scoped.batting,
        bowling: scoped.bowling,
        fielding: scoped.fielding,
        playerOfMatchAwards: scoped.playerOfMatchAwards,
        playerOfMatchMatches: scoped.playerOfMatchMatches,
        careerRecords,
        recentPerformances: buildRecentPerformancesFromDataset(
            dataset,
            playerId,
            format,
            5,
        ),
        byFormat,
    };
}
