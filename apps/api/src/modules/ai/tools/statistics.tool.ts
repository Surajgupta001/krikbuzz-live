import { getPlayerCareerProfile } from "../../statistics/services/player-statistics.service.js";
import { getTeamMatchHistory } from "../../statistics/services/team-statistics.service.js";
import { findRecentCompletedMatchesForTeam } from "./match-data.tool.js";

export async function getPlayerCareerSnapshot(playerId: string) {
    const profile = await getPlayerCareerProfile(playerId);

    return {
        player: {
            id: profile.player.id,
            name: profile.player.name,
            fullName: profile.player.fullName,
            country: profile.player.country,
            role: profile.player.role,
            team: profile.player.team ?? null,
        },
        matchesPlayed: profile.matchesPlayed,
        batting: {
            innings: profile.batting.innings,
            runs: profile.batting.runs,
            average: profile.batting.average,
            strikeRate: profile.batting.strikeRate,
            highestScore: profile.batting.highestScoreDisplay,
            hundreds: profile.batting.hundreds,
            fifties: profile.batting.fifties,
            fours: profile.batting.fours,
            sixes: profile.batting.sixes,
        },
        bowling: {
            innings: profile.bowling.innings,
            wickets: profile.bowling.wickets,
            economy: profile.bowling.economy,
            average: profile.bowling.average,
            strikeRate: profile.bowling.strikeRate,
            bestBowling: profile.bowling.bestBowlingFigures,
            fiveWicketHauls: profile.bowling.fiveWicketHauls,
        },
        fielding: profile.fielding,
        playerOfMatchAwards: profile.playerOfMatchAwards,
    };
}

export async function getTeamHistorySnapshot(
    teamId: string,
    excludeMatchId: string,
    limit = 5,
) {
    const recent = await findRecentCompletedMatchesForTeam(
        teamId,
        excludeMatchId,
        limit,
    );

    if (recent.length > 0) {
        return recent;
    }

    const history = await getTeamMatchHistory(teamId, {
        status: "COMPLETED",
        page: 1,
        limit,
    });

    return history.data
        .filter((row) => row.matchId !== excludeMatchId)
        .slice(0, limit)
        .map((row) => ({
            matchId: row.matchId,
            title: row.title,
            format: row.format,
            completedAt: row.completedAt,
            opponent: row.opponent,
            outcome: row.teamOutcome,
            resultType: row.resultType,
            resultSummary: row.resultSummary,
            innings: row.innings.map((innings) => ({
                inningsNumber: innings.inningsNumber,
                battingTeamId: innings.battingTeamId,
                score: `${innings.totalRuns}/${innings.wickets}`,
                overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
                status: innings.status,
            })),
        }));
}
