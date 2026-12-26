import {
    aggregateBattingInnings,
    calculateBattingInningsForPlayer,
} from "../calculations/batting.calculator.js";
import {
    aggregateBowlingInnings,
    calculateBowlingInningsForBowler,
    type BowlingInningsBreakdown,
} from "../calculations/bowling.calculator.js";
import { calculateFieldingStatistics } from "../calculations/fielding.calculator.js";
import {
    calculateStrikeRate,
    inningsKey,
} from "../calculations/statistics.helpers.js";
import {
    findPlayerMatchHistoryPage,
    getDatasetBallsForFormat,
    getParticipationMatchIds,
    requirePlayerProfile,
    type PlayerCoreBall,
    type PlayerMatchInfo,
    type PlayerStatisticsDataset,
} from "../repositories/player-statistics.repository.js";
import {
    buildPagination,
    type Pagination,
} from "../statistics.types.js";

export interface PlayerMatchBattingPerformance {
    innings: number;
    runs: number;
    ballsFaced: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    dismissed: boolean;
    notOut: boolean;
    dismissals: number;
}

export interface PlayerMatchPerformance {
    matchId: string;
    title: string;
    format: string;
    status: string;
    date: string | null;
    teamA: string;
    teamB: string;
    teamAId: string | null;
    teamBId: string | null;
    venue: string | null;
    resultType: string | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    playerOfMatch: boolean;
    playerOfMatchId: string | null;
    batting: PlayerMatchBattingPerformance | null;
    bowling: ReturnType<typeof aggregateBowlingInnings> | null;
    fielding: ReturnType<typeof calculateFieldingStatistics>;
}

type PerformanceBall = Pick<
    PlayerCoreBall,
    | "id"
    | "matchId"
    | "inningsId"
    | "innings"
    | "seq"
    | "over"
    | "ballInOver"
    | "strikerId"
    | "nonStrikerId"
    | "bowlerId"
    | "batterRuns"
    | "extras"
    | "totalRuns"
    | "extraType"
    | "wideRuns"
    | "noBallRuns"
    | "byeRuns"
    | "legByeRuns"
    | "penaltyRuns"
    | "isLegal"
    | "isWicket"
    | "wicketType"
    | "dismissedPlayerId"
    | "fielderId"
>;

function getMatchDate(match: {
    completedAt: Date | null;
    scheduledAt: Date | null;
    createdAt: Date;
}): Date {
    return match.completedAt ?? match.scheduledAt ?? match.createdAt;
}

function groupBallsByInnings<TBall extends PerformanceBall>(
    balls: TBall[],
): Map<string, TBall[]> {
    const groups = new Map<string, TBall[]>();
    for (const ball of balls) {
        const key = inningsKey(ball.matchId, ball.inningsId, ball.innings);
        const group = groups.get(key) ?? [];
        group.push(ball);
        groups.set(key, group);
    }
    return groups;
}

export function buildPlayerMatchPerformance(
    playerId: string,
    match: PlayerMatchInfo,
    matchBalls: PerformanceBall[],
): PlayerMatchPerformance {
    const inningsGroups = groupBallsByInnings(matchBalls);

    const battingInnings = [];
    const bowlingInnings: BowlingInningsBreakdown[] = [];

    for (const group of inningsGroups.values()) {
        const batting = calculateBattingInningsForPlayer(playerId, group);
        if (batting) battingInnings.push(batting);

        const bowling = calculateBowlingInningsForBowler(playerId, group);
        if (bowling) bowlingInnings.push(bowling);
    }

    let batting: PlayerMatchBattingPerformance | null = null;
    if (battingInnings.length > 0) {
        const aggregate = aggregateBattingInnings(battingInnings);
        batting = {
            innings: aggregate.innings,
            runs: aggregate.runs,
            ballsFaced: aggregate.ballsFaced,
            balls: aggregate.balls,
            fours: aggregate.fours,
            sixes: aggregate.sixes,
            strikeRate: calculateStrikeRate(
                aggregate.runs,
                aggregate.ballsFaced,
            ),
            dismissed: aggregate.dismissals > 0,
            notOut: aggregate.dismissals === 0,
            dismissals: aggregate.dismissals,
        };
    }

    const bowling =
        bowlingInnings.length > 0
            ? aggregateBowlingInnings(bowlingInnings, 1)
            : null;

    const fielding = calculateFieldingStatistics(matchBalls, playerId);
    const date = getMatchDate(match);

    return {
        matchId: match.id,
        title: match.title,
        format: match.format,
        status: match.status,
        date: date.toISOString(),
        teamA: match.teamA,
        teamB: match.teamB,
        teamAId: match.teamAId,
        teamBId: match.teamBId,
        venue: match.venue,
        resultType: match.resultType,
        resultSummary: match.resultSummary,
        winnerTeamId: match.winnerTeamId,
        playerOfMatch: match.playerOfMatchId === playerId,
        playerOfMatchId: match.playerOfMatchId,
        batting,
        bowling,
        fielding,
    };
}

function groupPerformanceBallsByMatch(
    balls: PerformanceBall[],
): Map<string, PerformanceBall[]> {
    const groups = new Map<string, PerformanceBall[]>();
    for (const ball of balls) {
        const group = groups.get(ball.matchId) ?? [];
        group.push(ball);
        groups.set(ball.matchId, group);
    }
    return groups;
}

function sortMatchesByRecency<T extends {
    completedAt: Date | null;
    scheduledAt: Date | null;
    createdAt: Date;
    id: string;
}>(matches: T[]): T[] {
    return [...matches].sort((a, b) => {
        const dateDiff = getMatchDate(b).getTime() - getMatchDate(a).getTime();
        if (dateDiff !== 0) return dateDiff;
        return a.id.localeCompare(b.id);
    });
}

export function buildRecentPerformancesFromDataset(
    dataset: PlayerStatisticsDataset,
    playerId: string,
    format?: string,
    limit = 5,
): PlayerMatchPerformance[] {
    const participationIds = getParticipationMatchIds(dataset, format);
    const matchesById = new Map<string, PlayerMatchInfo>();

    for (const ball of dataset.balls) {
        matchesById.set(ball.match.id, ball.match);
    }
    for (const innings of dataset.innings) {
        matchesById.set(innings.match.id, innings.match);
    }
    for (const match of dataset.awardMatches) {
        matchesById.set(match.id, match);
    }

    const participationMatches: PlayerMatchInfo[] = [];
    for (const matchId of participationIds) {
        const match = matchesById.get(matchId);
        if (match) participationMatches.push(match);
    }

    const balls = getDatasetBallsForFormat(dataset, format);
    const ballsByMatch = groupPerformanceBallsByMatch(balls);

    return sortMatchesByRecency(participationMatches)
        .slice(0, limit)
        .map((match) =>
            buildPlayerMatchPerformance(
                playerId,
                match,
                ballsByMatch.get(match.id) ?? [],
            ),
        );
}

export async function getPlayerRecentPerformances(
    playerId: string,
    options: { format?: string; limit: number },
): Promise<PlayerMatchPerformance[]> {
    await requirePlayerProfile(playerId);

    const page = await findPlayerMatchHistoryPage(playerId, {
        format: options.format,
        page: 1,
        limit: options.limit,
    });

    const ballsByMatch = groupPerformanceBallsByMatch(page.balls);

    return page.matches.map((match) =>
        buildPlayerMatchPerformance(
            playerId,
            match,
            ballsByMatch.get(match.id) ?? [],
        ),
    );
}

export async function getPlayerMatchHistory(
    playerId: string,
    options: {
        format?: string;
        page: number;
        limit: number;
    },
): Promise<{
    data: PlayerMatchPerformance[];
    pagination: Pagination;
}> {
    await requirePlayerProfile(playerId);

    const page = await findPlayerMatchHistoryPage(playerId, options);
    const ballsByMatch = groupPerformanceBallsByMatch(page.balls);

    const data = page.matches.map((match) =>
        buildPlayerMatchPerformance(
            playerId,
            match,
            ballsByMatch.get(match.id) ?? [],
        ),
    );

    return {
        data,
        pagination: buildPagination(
            options.page,
            options.limit,
            page.total,
        ),
    };
}
