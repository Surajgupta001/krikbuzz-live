import {
    calculateBattingAverage,
    calculateStrikeRate,
    roundTo,
} from "./statistics.helpers.js";

export interface BattingBall {
    strikerId: string | null;
    dismissedPlayerId?: string | null;
    batterRuns: number;
    extraType: string;
    isLegal?: boolean;
    isWicket?: boolean;
    wicketType?: string | null;
    bowlerId?: string | null;
    fielderId?: string | null;
}

export interface BatchScorecardBall extends BattingBall {
    id?: string;
    isWicket: boolean;
    dismissedPlayerId: string | null;
}

export interface BattingInningsBreakdown {
    runs: number;
    ballsFaced: number;
    fours: number;
    sixes: number;
    dismissed: boolean;
    notOut: boolean;
    strikeRate: number | null;
}

export interface BattingDismissal {
    wicketType: string | null;
    bowlerId: string | null;
    fielderId: string | null;
    ballId: string | null;
}

export interface BattingScorecardRow {
    playerId: string;
    runs: number;
    ballsFaced: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    dismissed: boolean;
    isNotOut: boolean;
    dismissal: BattingDismissal | null;
}

export interface BattingCareerStats {
    innings: number;
    runs: number;
    notOuts: number;
    dismissals: number;
    highestScore: number;
    highestScoreNotOut: boolean;
    highestScoreDisplay: string;
    average: number | null;
    strikeRate: number | null;
    ballsFaced: number;
    balls: number;
    fours: number;
    sixes: number;
    ducks: number;
    scores30Plus: number;
    halfCenturies: number;
    fifties: number;
    centuries: number;
    hundreds: number;
    doubleCenturies: number;
    doubleHundreds: number;
    boundaryPercentage: number | null;
}

/**
 * A player "batted" in an innings if they faced at least one delivery or
 * were dismissed. A non-striker who never faced a ball and was not dismissed
 * does not get a batting innings.
 */
export function calculateBattingInningsForPlayer(
    playerId: string,
    balls: BattingBall[],
): BattingInningsBreakdown | null {
    let runs = 0;
    let ballsFaced = 0;
    let fours = 0;
    let sixes = 0;
    let facedAnyBall = false;
    let dismissed = false;

    for (const ball of balls) {
        if (ball.strikerId === playerId) {
            facedAnyBall = true;
            runs += ball.batterRuns;
            if (ball.extraType !== "WIDE") {
                ballsFaced += 1;
            }
            if (ball.batterRuns === 4) fours += 1;
            if (ball.batterRuns === 6) sixes += 1;
        }

        if (
            ball.isWicket &&
            ball.dismissedPlayerId === playerId
        ) {
            dismissed = true;
        }
    }

    if (!facedAnyBall && !dismissed) {
        return null;
    }

    return {
        runs,
        ballsFaced,
        fours,
        sixes,
        dismissed,
        notOut: !dismissed,
        strikeRate: calculateStrikeRate(runs, ballsFaced),
    };
}

export function calculateBattingScorecard(
    balls: BatchScorecardBall[],
): BattingScorecardRow[] {
    const rows = new Map<
        string,
        {
            playerId: string;
            runs: number;
            ballsFaced: number;
            fours: number;
            sixes: number;
            dismissed: boolean;
            dismissal: BattingDismissal | null;
        }
    >();

    const ensureRow = (playerId: string) => {
        let row = rows.get(playerId);
        if (!row) {
            row = {
                playerId,
                runs: 0,
                ballsFaced: 0,
                fours: 0,
                sixes: 0,
                dismissed: false,
                dismissal: null,
            };
            rows.set(playerId, row);
        }
        return row;
    };

    for (const ball of balls) {
        if (ball.strikerId) {
            const row = ensureRow(ball.strikerId);
            row.runs += ball.batterRuns;
            if (ball.extraType !== "WIDE") {
                row.ballsFaced += 1;
            }
            if (ball.batterRuns === 4) row.fours += 1;
            if (ball.batterRuns === 6) row.sixes += 1;
        }

        if (ball.isWicket && ball.dismissedPlayerId) {
            const row = ensureRow(ball.dismissedPlayerId);
            row.dismissed = true;
            if (!row.dismissal) {
                row.dismissal = {
                    wicketType: ball.wicketType ?? null,
                    bowlerId: ball.bowlerId ?? null,
                    fielderId: ball.fielderId ?? null,
                    ballId: ball.id ?? null,
                };
            }
        }
    }

    return Array.from(rows.values()).map((row) => ({
        playerId: row.playerId,
        runs: row.runs,
        ballsFaced: row.ballsFaced,
        balls: row.ballsFaced,
        fours: row.fours,
        sixes: row.sixes,
        strikeRate: calculateStrikeRate(row.runs, row.ballsFaced),
        dismissed: row.dismissed,
        isNotOut: !row.dismissed,
        dismissal: row.dismissal,
    }));
}

export function aggregateBattingInnings(
    innings: BattingInningsBreakdown[],
): BattingCareerStats {
    let runs = 0;
    let ballsFaced = 0;
    let fours = 0;
    let sixes = 0;
    let dismissals = 0;
    let notOuts = 0;
    let highestScore = 0;
    let highestScoreNotOut = false;
    let ducks = 0;
    let scores30Plus = 0;
    let halfCenturies = 0;
    let centuries = 0;
    let doubleCenturies = 0;

    for (const entry of innings) {
        runs += entry.runs;
        ballsFaced += entry.ballsFaced;
        fours += entry.fours;
        sixes += entry.sixes;

        if (entry.dismissed) {
            dismissals += 1;
            if (entry.runs === 0) ducks += 1;
        } else {
            notOuts += 1;
        }

        if (
            entry.runs > highestScore ||
            (entry.runs === highestScore &&
                !entry.dismissed &&
                !highestScoreNotOut)
        ) {
            highestScore = entry.runs;
            highestScoreNotOut = !entry.dismissed;
        }

        if (entry.runs >= 30) scores30Plus += 1;
        if (entry.runs >= 50 && entry.runs < 100) halfCenturies += 1;
        if (entry.runs >= 100 && entry.runs < 200) centuries += 1;
        if (entry.runs >= 200) doubleCenturies += 1;
    }

    const boundaryRuns = fours * 4 + sixes * 6;

    return {
        innings: innings.length,
        runs,
        notOuts,
        dismissals,
        highestScore,
        highestScoreNotOut,
        highestScoreDisplay:
            innings.length > 0
                ? `${highestScore}${highestScoreNotOut ? "*" : ""}`
                : "0",
        average: calculateBattingAverage(runs, dismissals),
        strikeRate: calculateStrikeRate(runs, ballsFaced),
        ballsFaced,
        balls: ballsFaced,
        fours,
        sixes,
        ducks,
        scores30Plus,
        halfCenturies,
        fifties: halfCenturies,
        centuries,
        hundreds: centuries,
        doubleCenturies,
        doubleHundreds: doubleCenturies,
        boundaryPercentage:
            runs > 0 ? roundTo((boundaryRuns / runs) * 100) : null,
    };
}
