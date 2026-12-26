import { prisma } from "../../../lib/prisma.js";
import { roundTo } from "../../statistics/calculations/statistics.helpers.js";
import type { MatchCore } from "../tools/match-data.tool.js";
import { requireMatchCore } from "../tools/match-data.tool.js";
import {
    getMatchScorecardData,
    getRecentDeliveries,
} from "../tools/scorecard.tool.js";
import {
    getPlayerCareerSnapshot,
    getTeamHistorySnapshot,
} from "../tools/statistics.tool.js";

type MatchAnalytics = Awaited<ReturnType<typeof getMatchScorecardData>>;
type AnalyticsInnings = MatchAnalytics["innings"][number];

interface ContextIntents {
    score: boolean;
    batting: boolean;
    bowling: boolean;
    target: boolean;
    over: boolean;
    wicket: boolean;
    topScorer: boolean;
    topBowler: boolean;
    compare: boolean;
    firstInnings: boolean;
    summary: boolean;
    recentForm: boolean;
    playerStats: boolean;
    general: boolean;
}

function detectIntents(question: string): ContextIntents {
    const text = question.toLowerCase();

    const score =
        /\b(score|current|now|situation|status|scorecard)\b/.test(text);
    const batting =
        /\b(batting|batter|batsman|striker|crease|who.*bat)\b/.test(text);
    const bowling = /\b(bowling|bowler)\b/.test(text);
    const target =
        /\b(target|need|needs|needed|required|require|chase|rrr|run rate)\b/.test(
            text,
        );
    const over =
        /\b(previous over|last over|recent over|last six balls|last 6 balls|this over|over summary)\b/.test(
            text,
        );
    const wicket =
        /\b(wicket|wickets|dismiss|dismissal|how did .* fall|fall of wicket)\b/.test(
            text,
        );
    const topScorer =
        /\b(most runs|top scor|highest scor|leading run|most run)\b/.test(text);
    const topBowler =
        /\b(most wickets|top bowl|bowling figures|wickets has|how many wickets)\b/.test(
            text,
        );
    const compare =
        /\b(leading|ahead|compare|comparison|versus|vs|better team|team comparison)\b/.test(
            text,
        );
    const firstInnings =
        /\b(first innings|1st innings|second innings|2nd innings|third innings|3rd innings|fourth innings|4th innings)\b/.test(
            text,
        );
    const summary = /\b(summar|summary)\b/.test(text);
    const recentForm =
        /\b(recent performance|recent form|team performance|last matches|form guide)\b/.test(
            text,
        );
    const playerStats =
        /\b(career|average|strike rate|economy|statistics|stats)\b/.test(
            text,
        );

    const recognized =
        score ||
        batting ||
        bowling ||
        target ||
        over ||
        wicket ||
        topScorer ||
        topBowler ||
        compare ||
        firstInnings ||
        summary ||
        recentForm ||
        playerStats;

    return {
        score,
        batting,
        bowling,
        target,
        over,
        wicket,
        topScorer,
        topBowler,
        compare,
        firstInnings,
        summary,
        recentForm,
        playerStats,
        general: !recognized,
    };
}

function oversDisplay(legalBalls: number) {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function inningRunRate(runs: number, legalBalls: number) {
    return legalBalls > 0 ? roundTo((runs * 6) / legalBalls) : null;
}

function serializeInningsBase(
    innings: MatchCore["innings"][number],
) {
    return {
        id: innings.id,
        inningsNumber: innings.inningsNumber,
        status: innings.status,
        battingTeamId: innings.battingTeamId,
        battingTeam: innings.battingTeam.name,
        bowlingTeamId: innings.bowlingTeamId,
        bowlingTeam: innings.bowlingTeam.name,
        score: `${innings.totalRuns}/${innings.wickets}`,
        totalRuns: innings.totalRuns,
        wickets: innings.wickets,
        legalBalls: innings.legalBalls,
        overs: oversDisplay(innings.legalBalls),
        runRate: inningRunRate(innings.totalRuns, innings.legalBalls),
        target: innings.target,
        isDeclared: innings.isDeclared,
        striker: innings.striker
            ? { id: innings.striker.id, name: innings.striker.name }
            : null,
        nonStriker: innings.nonStriker
            ? { id: innings.nonStriker.id, name: innings.nonStriker.name }
            : null,
        currentBowler: innings.currentBowler
            ? {
                  id: innings.currentBowler.id,
                  name: innings.currentBowler.name,
              }
            : null,
        updatedAt: innings.updatedAt,
    };
}

function serializeAnalyticsInnings(innings: AnalyticsInnings) {
    const batting = [...innings.batting]
        .sort((a, b) => b.runs - a.runs || a.playerId.localeCompare(b.playerId))
        .slice(0, 6)
        .map((row) => ({
            playerId: row.playerId,
            playerName: row.player?.name ?? null,
            runs: row.runs,
            ballsFaced: row.ballsFaced,
            fours: row.fours,
            sixes: row.sixes,
            strikeRate: row.strikeRate,
            dismissed: row.dismissed,
            isNotOut: row.isNotOut,
            dismissal: row.dismissal
                ? {
                      wicketType: row.dismissal.wicketType,
                      bowler: row.dismissal.bowler?.name ?? null,
                      fielder: row.dismissal.fielder?.name ?? null,
                      ballId: row.dismissal.ballId,
                  }
                : null,
        }));

    const bowling = [...innings.bowling]
        .sort(
            (a, b) =>
                b.wickets - a.wickets ||
                b.runsConceded - a.runsConceded ||
                a.playerId.localeCompare(b.playerId),
        )
        .slice(0, 6)
        .map((row) => ({
            playerId: row.playerId,
            playerName: row.player?.name ?? null,
            overs: row.overs,
            maidens: row.maidens,
            runsConceded: row.runsConceded,
            wickets: row.wickets,
            economy: row.economy,
            average: row.average,
            strikeRate: row.strikeRate,
        }));

    return {
        inningsId: innings.innings.id,
        inningsNumber: innings.innings.inningsNumber,
        battingTeam: innings.innings.battingTeam?.name ?? null,
        bowlingTeam: innings.innings.bowlingTeam?.name ?? null,
        status: innings.innings.status,
        score: innings.innings.score,
        overs: innings.innings.overs,
        runSummary: innings.runSummary,
        powerplay: innings.powerplay,
        batting,
        bowling,
        fallOfWickets: innings.fallOfWickets.slice(-10).map((wicket) => ({
            wicketNumber: wicket.wicketNumber,
            score: wicket.scoreDisplay,
            batsman: wicket.player?.name ?? null,
            over: wicket.overDisplay,
            wicketType: wicket.wicketType,
            bowler: wicket.bowler?.name ?? null,
            fielder: wicket.fielder?.name ?? null,
            ballId: wicket.ballId,
        })),
        partnerships: [...innings.partnerships]
            .sort(
                (a, b) =>
                    b.runs - a.runs ||
                    a.partnershipNumber - b.partnershipNumber,
            )
            .slice(0, 6)
            .map((partnership) => ({
                partnershipNumber: partnership.partnershipNumber,
                batters: partnership.batters.map((player) =>
                    player ? player.name : null,
                ),
                runs: partnership.runs,
                balls: partnership.balls,
                startScore: partnership.startScore,
                endScore: partnership.endScore,
                startOver: partnership.startOver,
                endOver: partnership.endOver,
                unbroken: partnership.isUnbroken,
                dismissal: partnership.dismissal
                    ? {
                          wicketType: partnership.dismissal.wicketType,
                          dismissedPlayer:
                              partnership.dismissal.dismissedPlayer?.name ??
                              null,
                          bowler:
                              partnership.dismissal.bowler?.name ?? null,
                          fielder:
                              partnership.dismissal.fielder?.name ?? null,
                          ballId: partnership.dismissal.ballId,
                      }
                    : null,
            })),
        recentOvers: innings.overByOver.slice(-8),
    };
}

function resolveLatestInnings(match: MatchCore) {
    if (match.innings.length === 0) return null;
    return match.innings[match.innings.length - 1] ?? null;
}

async function resolveMentionedPlayers(
    match: MatchCore,
    question: string,
    currentInnings: MatchCore["innings"][number] | null,
) {
    const text = question.toLowerCase();
    const mentioned: Array<{ id: string; name: string }> = [];

    if (
        /\b(this bowler|current bowler|the bowler|bowler)\b/.test(text) &&
        currentInnings?.currentBowler
    ) {
        mentioned.push({
            id: currentInnings.currentBowler.id,
            name: currentInnings.currentBowler.name,
        });
    }

    if (
        /\b(this batter|this batsman|current batter|striker|on strike)\b/.test(
            text,
        ) &&
        currentInnings?.striker
    ) {
        mentioned.push({
            id: currentInnings.striker.id,
            name: currentInnings.striker.name,
        });
    }

    const teamIds = [match.teamAId, match.teamBId].filter(
        (teamId): teamId is string => Boolean(teamId),
    );
    if (teamIds.length > 0) {
        const teamPlayers = await prisma.player.findMany({
            where: { teamId: { in: teamIds } },
            select: { id: true, name: true },
            take: 100,
        });

        for (const player of teamPlayers) {
            const normalizedName = player.name.toLowerCase();
            const tokens = normalizedName.split(/\s+/).filter(Boolean);
            const matched =
                text.includes(normalizedName) ||
                tokens.some(
                    (token) =>
                        token.length >= 4 &&
                        new RegExp(
                            `\\b${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
                        ).test(text),
                );
            if (matched) {
                mentioned.push(player);
            }
        }
    }

    const unique = new Map<string, { id: string; name: string }>();
    for (const player of mentioned) {
        unique.set(player.id, player);
    }
    return Array.from(unique.values()).slice(0, 3);
}

function buildAggregateTeamComparison(match: MatchCore) {
    const byTeam = new Map<
        string,
        {
            teamId: string;
            teamName: string;
            innings: number;
            runs: number;
            wickets: number;
            legalBalls: number;
        }
    >();

    for (const innings of match.innings) {
        const current = byTeam.get(innings.battingTeamId) ?? {
            teamId: innings.battingTeamId,
            teamName: innings.battingTeam.name,
            innings: 0,
            runs: 0,
            wickets: 0,
            legalBalls: 0,
        };
        current.innings += 1;
        current.runs += innings.totalRuns;
        current.wickets += innings.wickets;
        current.legalBalls += innings.legalBalls;
        byTeam.set(innings.battingTeamId, current);
    }

    return Array.from(byTeam.values()).map((team) => ({
        ...team,
        runRate: inningRunRate(team.runs, team.legalBalls),
    }));
}

function buildOverDeliveries(
    recentDeliveries: Awaited<ReturnType<typeof getRecentDeliveries>>,
    requestedOver: boolean,
) {
    if (!requestedOver || recentDeliveries.length === 0) {
        return recentDeliveries;
    }

    const latestOver = Math.max(
        ...recentDeliveries.map((delivery) => delivery.over),
    );
    const latestOverBalls = recentDeliveries.filter(
        (delivery) => delivery.over === latestOver,
    );
    const latestOverComplete =
        latestOverBalls.filter((delivery) => delivery.isLegal).length >= 6;
    const targetOver = latestOverComplete ? latestOver : latestOver - 1;
    const targetDeliveries = recentDeliveries.filter(
        (delivery) => delivery.over === targetOver,
    );

    return targetDeliveries.length > 0 ? targetDeliveries : recentDeliveries;
}

export async function buildAskMatchContext(input: {
    matchId: string;
    question: string;
}) {
    const intents = detectIntents(input.question);
    const match = await requireMatchCore(input.matchId);
    const latestInnings = resolveLatestInnings(match);

    const needsAnalytics =
        intents.topScorer ||
        intents.topBowler ||
        intents.compare ||
        intents.firstInnings ||
        intents.summary ||
        intents.playerStats ||
        intents.general ||
        intents.wicket ||
        intents.over;

    const analytics = needsAnalytics
        ? await getMatchScorecardData(match.id)
        : null;
    const analyticsInnings = analytics?.innings ?? [];

    const mentionedPlayers = await resolveMentionedPlayers(
        match,
        input.question,
        latestInnings,
    );

    const needsRecentDeliveries =
        intents.general ||
        intents.score ||
        intents.over ||
        intents.wicket ||
        intents.summary ||
        mentionedPlayers.length > 0;
    const recentDeliveries = needsRecentDeliveries
        ? await getRecentDeliveries(match.id, {
              inningsId: latestInnings?.id,
              inningsNumber: latestInnings?.inningsNumber,
              limit: intents.over ? 24 : 12,
          })
        : [];

    const requestedOverDeliveries = buildOverDeliveries(
        recentDeliveries,
        intents.over,
    );

    const playerContexts = [];
    for (const player of mentionedPlayers) {
        const career = await getPlayerCareerSnapshot(player.id).catch(
            () => null,
        );
        const matchBatting = analyticsInnings.flatMap((innings) =>
            innings.batting
                .filter((row) => row.playerId === player.id)
                .map((row) => ({
                    inningsNumber: innings.innings.inningsNumber,
                    runs: row.runs,
                    ballsFaced: row.ballsFaced,
                    fours: row.fours,
                    sixes: row.sixes,
                    strikeRate: row.strikeRate,
                    dismissed: row.dismissed,
                    dismissal: row.dismissal
                        ? {
                              wicketType: row.dismissal.wicketType,
                              bowler: row.dismissal.bowler?.name ?? null,
                              fielder: row.dismissal.fielder?.name ?? null,
                          }
                        : null,
                })),
        );
        const matchBowling = analyticsInnings.flatMap((innings) =>
            innings.bowling
                .filter((row) => row.playerId === player.id)
                .map((row) => ({
                    inningsNumber: innings.innings.inningsNumber,
                    overs: row.overs,
                    maidens: row.maidens,
                    runsConceded: row.runsConceded,
                    wickets: row.wickets,
                    economy: row.economy,
                })),
        );

        playerContexts.push({
            id: player.id,
            name: player.name,
            matchBatting,
            matchBowling,
            career,
        });
    }

    const teamComparison =
        intents.compare || intents.general || intents.score
            ? buildAggregateTeamComparison(match)
            : null;

    const recentForm = intents.recentForm
        ? {
              teamA: match.teamAId
                  ? await getTeamHistorySnapshot(
                        match.teamAId,
                        match.id,
                    ).catch(() => [])
                  : [],
              teamB: match.teamBId
                  ? await getTeamHistorySnapshot(
                        match.teamBId,
                        match.id,
                    ).catch(() => [])
                  : [],
          }
        : null;

    const latestAnalyticsInnings = latestInnings
        ? analyticsInnings.find(
              (innings) => innings.innings.id === latestInnings.id,
          ) ?? null
        : null;

    const firstInnings = match.innings[0] ?? null;
    const firstInningsAnalytics = firstInnings
        ? analyticsInnings.find(
              (innings) => innings.innings.id === firstInnings.id,
          ) ?? null
        : null;

    const sources = [
        "match",
        "innings",
        ...(analytics ? ["phase4.7_match_analytics"] : []),
        ...(recentDeliveries.length > 0 ? ["ball_by_ball"] : []),
        ...(playerContexts.length > 0
            ? ["phase4.7_player_statistics"]
            : []),
        ...(recentForm ? ["phase4.7_team_history"] : []),
    ];

    return {
        generatedAt: new Date().toISOString(),
        match: {
            id: match.id,
            title: match.title,
            format: match.format,
            testDays: match.testDays,
            status: match.status,
            venue: match.venue,
            teamA: {
                id: match.teamAId,
                name: match.teamARecord?.name ?? match.teamA,
            },
            teamB: {
                id: match.teamBId,
                name: match.teamBRecord?.name ?? match.teamB,
            },
            scheduledAt: match.scheduledAt,
            completedAt: match.completedAt,
            result: {
                available: match.status === "COMPLETED" && Boolean(match.resultType),
                resultType: match.resultType,
                resultSummary: match.resultSummary,
                winnerTeamId: match.winnerTeamId,
                winnerTeam:
                    match.winnerTeam?.name ??
                    (match.winnerTeamId === match.teamAId
                        ? match.teamA
                        : match.winnerTeamId === match.teamBId
                          ? match.teamB
                          : null),
            },
            playerOfMatch: match.playerOfMatch
                ? {
                      id: match.playerOfMatch.id,
                      name: match.playerOfMatch.name,
                  }
                : null,
        },
        availability: {
            matchStatus: match.status,
            hasInnings: match.innings.length > 0,
            currentInningsAvailable: Boolean(latestInnings),
            resultAvailable:
                match.status === "COMPLETED" && Boolean(match.resultType),
            scorecardAvailable: Boolean(analytics),
            liveData: match.status === "LIVE",
        },
        currentInnings: latestInnings
            ? serializeInningsBase(latestInnings)
            : null,
        innings: match.innings.map(serializeInningsBase),
        latestInningsAnalytics: latestAnalyticsInnings
            ? serializeAnalyticsInnings(latestAnalyticsInnings)
            : null,
        firstInningsAnalytics: firstInningsAnalytics
            ? serializeAnalyticsInnings(firstInningsAnalytics)
            : null,
        scorecards: analytics
            ? analytics.innings.map(serializeAnalyticsInnings)
            : null,
        recentDeliveries,
        requestedOverDeliveries:
            intents.over ? requestedOverDeliveries : null,
        teamComparison,
        recentForm,
        players: playerContexts,
        sources,
    };
}
