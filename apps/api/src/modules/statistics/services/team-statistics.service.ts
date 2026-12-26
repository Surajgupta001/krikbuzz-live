import { roundTo } from "../calculations/statistics.helpers.js";
import {
    findCompletedMatchesForTeam,
    findTeamMatchHistoryPage,
    requireTeamProfile,
    type TeamCompletedMatch,
    type TeamHistoryMatch,
    type TeamProfile,
} from "../repositories/team-statistics.repository.js";
import {
    buildPagination,
    type Pagination,
    type TeamMatchesQuery,
    type TeamStatisticsQuery,
} from "../statistics.types.js";

export type TeamOutcome =
    | "WIN"
    | "LOSS"
    | "TIE"
    | "DRAW"
    | "NO_RESULT";

export interface TeamRecentResult {
    matchId: string;
    title: string;
    format: string;
    date: string;
    opponent: {
        id: string | null;
        name: string | null;
    };
    outcome: TeamOutcome;
    resultType: string;
    resultSummary: string | null;
    teamRuns: number;
    opponentRuns: number;
    teamWickets: number;
    opponentWickets: number;
}

export interface TeamStatisticsBreakdown {
    matchesPlayed: number;
    wins: number;
    losses: number;
    ties: number;
    draws: number;
    noResults: number;
    winPercentage: number;
    runsScored: number;
    runsConceded: number;
    highestScore: number | null;
    lowestScore: number | null;
    averageScore: number | null;
    battingInnings: number;
    bowlingInnings: number;
    recentResults: TeamRecentResult[];
}

export interface TeamMatchHistoryRow {
    matchId: string;
    title: string;
    format: string;
    status: string;
    venue: string | null;
    teamA: string;
    teamB: string;
    teamAId: string | null;
    teamBId: string | null;
    teamARecord: { id: string; name: string; shortName: string } | null;
    teamBRecord: { id: string; name: string; shortName: string } | null;
    scheduledAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    resultType: string | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    playerOfMatchId: string | null;
    teamOutcome: TeamOutcome | null;
    opponent: {
        id: string | null;
        name: string | null;
    };
    innings: TeamHistoryMatch["innings"];
}

function getTeamOutcome(
    match: Pick<
        TeamCompletedMatch,
        | "status"
        | "resultType"
        | "winnerTeamId"
        | "teamAId"
        | "teamBId"
    >,
    teamId: string,
): TeamOutcome | null {
    if (match.status !== "COMPLETED" || !match.resultType) return null;

    switch (match.resultType) {
        case "TIE":
            return "TIE";
        case "DRAW":
            return "DRAW";
        case "NO_RESULT":
            return "NO_RESULT";
        case "TEAM_A_WON":
            if (match.winnerTeamId) {
                return match.winnerTeamId === teamId ? "WIN" : "LOSS";
            }
            return match.teamAId === teamId ? "WIN" : "LOSS";
        case "TEAM_B_WON":
            if (match.winnerTeamId) {
                return match.winnerTeamId === teamId ? "WIN" : "LOSS";
            }
            return match.teamBId === teamId ? "WIN" : "LOSS";
        default:
            if (match.winnerTeamId) {
                return match.winnerTeamId === teamId ? "WIN" : "LOSS";
            }
            return null;
    }
}

function getOpponent(
    match: Pick<
        TeamCompletedMatch,
        "teamAId" | "teamBId" | "teamA" | "teamB"
    >,
    teamId: string,
): { id: string | null; name: string | null } {
    if (match.teamAId === teamId) {
        return { id: match.teamBId, name: match.teamB };
    }
    if (match.teamBId === teamId) {
        return { id: match.teamAId, name: match.teamA };
    }
    return { id: null, name: null };
}

function getMatchDate(match: {
    completedAt: Date | null;
    scheduledAt: Date | null;
    createdAt: Date;
}): Date {
    return match.completedAt ?? match.scheduledAt ?? match.createdAt;
}

function calculateTeamBreakdown(
    matches: TeamCompletedMatch[],
    teamId: string,
): TeamStatisticsBreakdown {
    let matchesPlayed = 0;
    let wins = 0;
    let losses = 0;
    let ties = 0;
    let draws = 0;
    let noResults = 0;

    let runsScored = 0;
    let runsConceded = 0;
    let battingInnings = 0;
    let bowlingInnings = 0;
    let highestScore: number | null = null;
    let lowestScore: number | null = null;

    const recentResults: TeamRecentResult[] = [];
    const completedMatches = matches.filter(
        (match) =>
            match.status === "COMPLETED" &&
            match.resultType !== null &&
            getTeamOutcome(match, teamId) !== null,
    );

    const sortedMatches = [...completedMatches].sort((a, b) => {
        const diff =
            getMatchDate(b).getTime() - getMatchDate(a).getTime();
        if (diff !== 0) return diff;
        return a.id.localeCompare(b.id);
    });

    for (const match of sortedMatches) {
        const outcome = getTeamOutcome(match, teamId);
        if (!outcome) continue;

        matchesPlayed += 1;
        if (outcome === "WIN") wins += 1;
        if (outcome === "LOSS") losses += 1;
        if (outcome === "TIE") ties += 1;
        if (outcome === "DRAW") draws += 1;
        if (outcome === "NO_RESULT") noResults += 1;

        const teamInnings = match.innings.filter(
            (innings) =>
                innings.status === "COMPLETED" &&
                innings.battingTeamId === teamId,
        );
        const opponentInnings = match.innings.filter(
            (innings) =>
                innings.status === "COMPLETED" &&
                innings.bowlingTeamId === teamId,
        );

        let teamRunsInMatch = 0;
        let opponentRunsInMatch = 0;
        let teamWicketsInMatch = 0;
        let opponentWicketsInMatch = 0;

        for (const innings of teamInnings) {
            battingInnings += 1;
            runsScored += innings.totalRuns;
            teamRunsInMatch += innings.totalRuns;
            teamWicketsInMatch += innings.wickets;
            highestScore =
                highestScore === null
                    ? innings.totalRuns
                    : Math.max(highestScore, innings.totalRuns);
            lowestScore =
                lowestScore === null
                    ? innings.totalRuns
                    : Math.min(lowestScore, innings.totalRuns);
        }

        for (const innings of opponentInnings) {
            bowlingInnings += 1;
            runsConceded += innings.totalRuns;
            opponentRunsInMatch += innings.totalRuns;
            opponentWicketsInMatch += innings.wickets;
        }

        const opponent = getOpponent(match, teamId);

        recentResults.push({
            matchId: match.id,
            title: match.title,
            format: match.format,
            date: getMatchDate(match).toISOString(),
            opponent,
            outcome,
            resultType: match.resultType!,
            resultSummary: match.resultSummary,
            teamRuns: teamRunsInMatch,
            opponentRuns: opponentRunsInMatch,
            teamWickets: teamWicketsInMatch,
            opponentWickets: opponentWicketsInMatch,
        });
    }

    return {
        matchesPlayed,
        wins,
        losses,
        ties,
        draws,
        noResults,
        winPercentage:
            matchesPlayed > 0
                ? roundTo((wins / matchesPlayed) * 100)
                : 0,
        runsScored,
        runsConceded,
        highestScore,
        lowestScore,
        averageScore:
            battingInnings > 0
                ? roundTo(runsScored / battingInnings)
                : null,
        battingInnings,
        bowlingInnings,
        recentResults: recentResults.slice(0, 5),
    };
}

export async function getTeamStatistics(
    teamId: string,
    query: TeamStatisticsQuery,
): Promise<{
    team: TeamProfile;
    filters: { format: string | null };
    byFormat: {
        overall: TeamStatisticsBreakdown;
        T20: TeamStatisticsBreakdown;
        ODI: TeamStatisticsBreakdown;
        TEST: TeamStatisticsBreakdown;
    };
} & TeamStatisticsBreakdown> {
    const [team, matches] = await Promise.all([
        requireTeamProfile(teamId),
        findCompletedMatchesForTeam(teamId),
    ]);

    const overall = calculateTeamBreakdown(matches, teamId);
    const format = query.format;

    const byFormat = {
        overall,
        T20: calculateTeamBreakdown(
            matches.filter((match) => match.format === "T20"),
            teamId,
        ),
        ODI: calculateTeamBreakdown(
            matches.filter((match) => match.format === "ODI"),
            teamId,
        ),
        TEST: calculateTeamBreakdown(
            matches.filter((match) => match.format === "TEST"),
            teamId,
        ),
    };

    const scoped = format ? byFormat[format] : overall;

    return {
        team,
        filters: { format: format ?? null },
        ...scoped,
        byFormat,
    };
}

export async function getTeamMatchHistory(
    teamId: string,
    query: TeamMatchesQuery,
): Promise<{
    data: TeamMatchHistoryRow[];
    pagination: Pagination;
}> {
    await requireTeamProfile(teamId);

    const page = await findTeamMatchHistoryPage(teamId, {
        format: query.format,
        status: query.status,
        page: query.page,
        limit: query.limit,
    });

    const data: TeamMatchHistoryRow[] = page.matches.map((match) => ({
        matchId: match.id,
        title: match.title,
        format: match.format,
        status: match.status,
        venue: match.venue,
        teamA: match.teamA,
        teamB: match.teamB,
        teamAId: match.teamAId,
        teamBId: match.teamBId,
        teamARecord: match.teamARecord,
        teamBRecord: match.teamBRecord,
        scheduledAt: match.scheduledAt,
        completedAt: match.completedAt,
        createdAt: match.createdAt,
        resultType: match.resultType,
        resultSummary: match.resultSummary,
        winnerTeamId: match.winnerTeamId,
        playerOfMatchId: match.playerOfMatchId,
        teamOutcome: getTeamOutcome(match, teamId),
        opponent: getOpponent(match, teamId),
        innings: match.innings.map((innings) => ({
            ...innings,
        })),
    }));

    return {
        data,
        pagination: buildPagination(
            query.page,
            query.limit,
            page.total,
        ),
    };
}
