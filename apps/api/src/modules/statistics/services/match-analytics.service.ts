import {
    calculateBattingScorecard,
    type BattingScorecardRow,
} from "../calculations/batting.calculator.js";
import {
    calculateBowlingScorecard,
    type BowlingScorecardRow,
} from "../calculations/bowling.calculator.js";
import {
    calculateFallOfWickets,
    calculateOverSummaries,
    calculatePowerplay,
    calculateRunContext,
    calculateRunRateProgression,
    type FallOfWicket,
    type OverSummary,
    type PowerplaySummary,
    type RunContext,
    type RunRatePoint,
} from "../calculations/over-analysis.calculator.js";
import {
    calculatePartnerships,
    type PartnershipSummary,
} from "../calculations/partnership.calculator.js";
import { StatisticsError } from "../statistics.errors.js";
import {
    findMatchAnalyticsBalls,
    findMatchAnalyticsBase,
    type MatchAnalyticsBall,
    type MatchBase,
    type MatchInningsBase,
} from "../repositories/match-statistics.repository.js";

export interface PlayerMini {
    id: string;
    name: string;
    fullName: string | null;
    country: string;
    role: string;
}

export interface TeamMini {
    id: string;
    name: string;
    shortName: string;
}

export interface EnrichedBattingRow {
    playerId: string;
    player: PlayerMini | null;
    runs: number;
    ballsFaced: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    dismissed: boolean;
    isNotOut: boolean;
    dismissal: {
        wicketType: string | null;
        bowler: PlayerMini | null;
        fielder: PlayerMini | null;
        ballId: string | null;
    } | null;
}

export interface EnrichedBowlingRow {
    playerId: string;
    player: PlayerMini | null;
    overs: string;
    maidens: number;
    runsConceded: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    balls: number;
    economy: number | null;
    average: number | null;
    strikeRate: number | null;
}

export interface EnrichedPartnership {
    partnershipNumber: number;
    batterIds: [string | null, string | null];
    batters: [PlayerMini | null, PlayerMini | null];
    runs: number;
    balls: number;
    deliveries: number;
    startScore: number;
    endScore: number;
    startOver: string | null;
    endOver: string | null;
    isUnbroken: boolean;
    dismissal: {
        wicketType: string | null;
        dismissedPlayerId: string | null;
        dismissedPlayer: PlayerMini | null;
        bowler: PlayerMini | null;
        fielder: PlayerMini | null;
        ballId: string;
    } | null;
}

export interface EnrichedFallOfWicket extends FallOfWicket {
    player: PlayerMini | null;
    bowler: PlayerMini | null;
    fielder: PlayerMini | null;
}

export interface InningsAnalytics {
    innings: {
        id: string;
        matchId: string;
        inningsNumber: number;
        status: string;
        battingTeamId: string;
        bowlingTeamId: string;
        battingTeam: TeamMini | null;
        bowlingTeam: TeamMini | null;
        totalRuns: number;
        wickets: number;
        legalBalls: number;
        overs: string;
        target: number | null;
        isDeclared: boolean;
        score: string;
        striker: PlayerMini | null;
        nonStriker: PlayerMini | null;
        currentBowler: PlayerMini | null;
    };
    batting: EnrichedBattingRow[];
    bowling: EnrichedBowlingRow[];
    fallOfWickets: EnrichedFallOfWicket[];
    partnerships: EnrichedPartnership[];
    overByOver: OverSummary[];
    runRateProgression: RunRatePoint[];
    runSummary: RunContext;
    powerplay: PowerplaySummary | null;
}

function addPlayer(
    map: Map<string, PlayerMini>,
    player: PlayerMini | null | undefined,
) {
    if (player) map.set(player.id, player);
}

function buildPlayerMap(
    base: MatchBase,
    innings: MatchInningsBase,
    balls: MatchAnalyticsBall[],
): Map<string, PlayerMini> {
    const map = new Map<string, PlayerMini>();
    addPlayer(map, base.playerOfMatch);
    addPlayer(map, innings.striker);
    addPlayer(map, innings.nonStriker);
    addPlayer(map, innings.currentBowler);
    for (const ball of balls) {
        addPlayer(map, ball.striker);
        addPlayer(map, ball.nonStriker);
        addPlayer(map, ball.bowler);
        addPlayer(map, ball.dismissedPlayer);
        addPlayer(map, ball.fielder);
    }
    return map;
}

function resolvePlayer(
    map: Map<string, PlayerMini>,
    playerId: string | null | undefined,
): PlayerMini | null {
    if (!playerId) return null;
    return (
        map.get(playerId) ?? {
            id: playerId,
            name: "Unknown player",
            fullName: null,
            country: "",
            role: "",
        }
    );
}

function enrichBattingRow(
    row: BattingScorecardRow,
    playerMap: Map<string, PlayerMini>,
): EnrichedBattingRow {
    return {
        playerId: row.playerId,
        player: resolvePlayer(playerMap, row.playerId),
        runs: row.runs,
        ballsFaced: row.ballsFaced,
        balls: row.balls,
        fours: row.fours,
        sixes: row.sixes,
        strikeRate: row.strikeRate,
        dismissed: row.dismissed,
        isNotOut: row.isNotOut,
        dismissal: row.dismissal
            ? {
                  wicketType: row.dismissal.wicketType,
                  bowler: resolvePlayer(
                      playerMap,
                      row.dismissal.bowlerId,
                  ),
                  fielder: resolvePlayer(
                      playerMap,
                      row.dismissal.fielderId,
                  ),
                  ballId: row.dismissal.ballId,
              }
            : null,
    };
}

function enrichBowlingRow(
    row: BowlingScorecardRow,
    playerMap: Map<string, PlayerMini>,
): EnrichedBowlingRow {
    return {
        playerId: row.playerId,
        player: resolvePlayer(playerMap, row.playerId),
        overs: row.overs,
        maidens: row.maidens,
        runsConceded: row.runsConceded,
        runs: row.runs,
        wickets: row.wickets,
        legalBalls: row.legalBalls,
        balls: row.balls,
        economy: row.economy,
        average: row.average,
        strikeRate: row.strikeRate,
    };
}

function enrichPartnership(
    partnership: PartnershipSummary,
    playerMap: Map<string, PlayerMini>,
): EnrichedPartnership {
    return {
        partnershipNumber: partnership.partnershipNumber,
        batterIds: partnership.batterIds,
        batters: [
            resolvePlayer(playerMap, partnership.batterIds[0]),
            resolvePlayer(playerMap, partnership.batterIds[1]),
        ],
        runs: partnership.runs,
        balls: partnership.balls,
        deliveries: partnership.deliveries,
        startScore: partnership.startScore,
        endScore: partnership.endScore,
        startOver: partnership.startOver,
        endOver: partnership.endOver,
        isUnbroken: partnership.isUnbroken,
        dismissal: partnership.dismissal
            ? {
                  wicketType: partnership.dismissal.wicketType,
                  dismissedPlayerId:
                      partnership.dismissal.dismissedPlayerId,
                  dismissedPlayer: resolvePlayer(
                      playerMap,
                      partnership.dismissal.dismissedPlayerId,
                  ),
                  bowler: resolvePlayer(
                      playerMap,
                      partnership.dismissal.bowlerId,
                  ),
                  fielder: resolvePlayer(
                      playerMap,
                      partnership.dismissal.fielderId,
                  ),
                  ballId: partnership.dismissal.ballId,
              }
            : null,
    };
}

function getInningsBalls(
    balls: MatchAnalyticsBall[],
    innings: MatchInningsBase,
): MatchAnalyticsBall[] {
    return balls.filter((ball) =>
        ball.inningsId
            ? ball.inningsId === innings.id
            : ball.innings === innings.inningsNumber &&
              ball.matchId === innings.matchId,
    );
}

function buildInningsAnalytics(
    base: MatchBase,
    innings: MatchInningsBase,
    inningsBalls: MatchAnalyticsBall[],
): InningsAnalytics {
    const playerMap = buildPlayerMap(base, innings, inningsBalls);

    const batting = calculateBattingScorecard(inningsBalls).map((row) =>
        enrichBattingRow(row, playerMap),
    );

    const bowling = calculateBowlingScorecard(inningsBalls).map((row) =>
        enrichBowlingRow(row, playerMap),
    );

    const fallOfWickets = calculateFallOfWickets(inningsBalls).map(
        (wicket) => ({
            ...wicket,
            player: resolvePlayer(playerMap, wicket.batsmanId),
            bowler: resolvePlayer(playerMap, wicket.bowlerId),
            fielder: resolvePlayer(playerMap, wicket.fielderId),
        }),
    );

    const partnerships = calculatePartnerships(inningsBalls).map(
        (partnership) => enrichPartnership(partnership, playerMap),
    );

    const overByOver = calculateOverSummaries(inningsBalls);
    const runRateProgression =
        calculateRunRateProgression(overByOver);
    const runSummary = calculateRunContext({
        totalRuns: innings.totalRuns,
        legalBalls: innings.legalBalls,
        target: innings.target,
        format: base.format,
    });
    const powerplay = calculatePowerplay(inningsBalls, base.format);

    return {
        innings: {
            id: innings.id,
            matchId: innings.matchId,
            inningsNumber: innings.inningsNumber,
            status: innings.status,
            battingTeamId: innings.battingTeamId,
            bowlingTeamId: innings.bowlingTeamId,
            battingTeam: innings.battingTeam,
            bowlingTeam: innings.bowlingTeam,
            totalRuns: innings.totalRuns,
            wickets: innings.wickets,
            legalBalls: innings.legalBalls,
            overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
            target: innings.target,
            isDeclared: innings.isDeclared,
            score: `${innings.totalRuns}/${innings.wickets}`,
            striker: innings.striker,
            nonStriker: innings.nonStriker,
            currentBowler: innings.currentBowler,
        },
        batting,
        bowling,
        fallOfWickets,
        partnerships,
        overByOver,
        runRateProgression,
        runSummary,
        powerplay,
    };
}

function toMatchSummary(base: MatchBase) {
    return {
        id: base.id,
        title: base.title,
        teamA: base.teamA,
        teamB: base.teamB,
        teamAId: base.teamAId,
        teamBId: base.teamBId,
        venue: base.venue,
        format: base.format,
        testDays: base.testDays,
        status: base.status,
        resultType: base.resultType,
        resultSummary: base.resultSummary,
        winnerTeamId: base.winnerTeamId,
        playerOfMatchId: base.playerOfMatchId,
        playerOfMatch: base.playerOfMatch,
        teamARecord: base.teamARecord,
        teamBRecord: base.teamBRecord,
        winnerTeam: base.winnerTeam,
        scheduledAt: base.scheduledAt,
        completedAt: base.completedAt,
        createdAt: base.createdAt,
    };
}

export async function getMatchAnalytics(matchId: string) {
    const base = await findMatchAnalyticsBase(matchId);
    const balls = await findMatchAnalyticsBalls(matchId);

    const innings = base.innings.map((inningsRecord) =>
        buildInningsAnalytics(
            base,
            inningsRecord,
            getInningsBalls(balls, inningsRecord),
        ),
    );

    return {
        match: toMatchSummary(base),
        result: {
            resultType: base.resultType,
            resultSummary: base.resultSummary,
            winnerTeamId: base.winnerTeamId,
            winnerTeam: base.winnerTeam,
            completedAt: base.completedAt,
        },
        playerOfMatch: base.playerOfMatch,
        innings,
    };
}

export async function getInningsAnalytics(
    matchId: string,
    inningsId: string,
) {
    const base = await findMatchAnalyticsBase(matchId);
    const inningsRecord = base.innings.find(
        (innings) => innings.id === inningsId,
    );

    if (!inningsRecord) {
        throw new StatisticsError(
            "Innings not found for this match",
            404,
            "INNINGS_NOT_FOUND",
        );
    }

    const balls = await findMatchAnalyticsBalls(matchId, inningsId);
    const analytics = buildInningsAnalytics(
        base,
        inningsRecord,
        balls,
    );

    return {
        match: toMatchSummary(base),
        ...analytics,
    };
}

export async function getMatchPartnerships(matchId: string) {
    const analytics = await getMatchAnalytics(matchId);
    const partnerships = analytics.innings.flatMap((innings) =>
        innings.partnerships.map((partnership) => ({
            inningsId: innings.innings.id,
            inningsNumber: innings.innings.inningsNumber,
            battingTeamId: innings.innings.battingTeamId,
            bowlingTeamId: innings.innings.bowlingTeamId,
            ...partnership,
        })),
    );

    return {
        matchId,
        match: analytics.match,
        count: partnerships.length,
        partnerships,
    };
}

export async function getMatchFallOfWickets(matchId: string) {
    const analytics = await getMatchAnalytics(matchId);
    const fallOfWickets = analytics.innings.flatMap((innings) =>
        innings.fallOfWickets.map((wicket) => ({
            inningsId: innings.innings.id,
            inningsNumber: innings.innings.inningsNumber,
            battingTeamId: innings.innings.battingTeamId,
            bowlingTeamId: innings.innings.bowlingTeamId,
            ...wicket,
        })),
    );

    return {
        matchId,
        match: analytics.match,
        count: fallOfWickets.length,
        fallOfWickets,
    };
}

export async function getMatchOvers(matchId: string) {
    const analytics = await getMatchAnalytics(matchId);
    const overs = analytics.innings.flatMap((innings) =>
        innings.overByOver.map((over) => ({
            inningsId: innings.innings.id,
            inningsNumber: innings.innings.inningsNumber,
            battingTeamId: innings.innings.battingTeamId,
            bowlingTeamId: innings.innings.bowlingTeamId,
            ...over,
        })),
    );

    return {
        matchId,
        match: analytics.match,
        count: overs.length,
        overs,
    };
}
