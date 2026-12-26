import {
    calculateBowlingAverage,
    calculateBowlingStrikeRate,
    calculateChargedRuns,
    calculateEconomy,
    isBowlerCreditedWicket,
    oversFromLegalBalls,
    roundTo,
} from "./statistics.helpers.js";

export interface BowlingBall {
    bowlerId: string | null;
    over: number;
    isLegal: boolean;
    isWicket: boolean;
    wicketType?: string | null;
    totalRuns: number;
    byeRuns: number;
    legByeRuns: number;
    penaltyRuns: number;
}

export interface BowlingInningsBreakdown {
    legalBalls: number;
    overs: string;
    runsConceded: number;
    wickets: number;
    maidens: number;
    economy: number | null;
    average: number | null;
    strikeRate: number | null;
}

export interface BestBowlingFigures {
    wickets: number;
    runs: number;
    figures: string;
}

export interface BowlingScorecardRow extends BowlingInningsBreakdown {
    playerId: string;
    runs: number;
    balls: number;
}

export interface BowlingCareerStats extends BowlingInningsBreakdown {
    matches: number;
    matchesBowled: number;
    innings: number;
    runs: number;
    balls: number;
    bestBowling: BestBowlingFigures | null;
    bestBowlingFigures: string | null;
    threeWicketHauls: number;
    fourWicketHauls: number;
    fiveWicketHauls: number;
}

function calculateMaidens(balls: BowlingBall[]): number {
    const overs = new Map<
        number,
        { legalBalls: number; chargedRuns: number }
    >();

    for (const ball of balls) {
        const current = overs.get(ball.over) ?? {
            legalBalls: 0,
            chargedRuns: 0,
        };
        if (ball.isLegal) current.legalBalls += 1;
        current.chargedRuns += calculateChargedRuns(ball);
        overs.set(ball.over, current);
    }

    let maidens = 0;
    for (const over of overs.values()) {
        if (over.legalBalls === 6 && over.chargedRuns === 0) {
            maidens += 1;
        }
    }
    return maidens;
}

export function calculateBowlingInningsForBowler(
    playerId: string,
    balls: BowlingBall[],
): BowlingInningsBreakdown | null {
    const playerBalls = balls.filter((ball) => ball.bowlerId === playerId);
    if (playerBalls.length === 0) return null;

    let legalBalls = 0;
    let runsConceded = 0;
    let wickets = 0;

    for (const ball of playerBalls) {
        if (ball.isLegal) legalBalls += 1;
        runsConceded += calculateChargedRuns(ball);
        if (ball.isWicket && isBowlerCreditedWicket(ball.wicketType)) {
            wickets += 1;
        }
    }

    return {
        legalBalls,
        overs: oversFromLegalBalls(legalBalls),
        runsConceded,
        wickets,
        maidens: calculateMaidens(playerBalls),
        economy: calculateEconomy(runsConceded, legalBalls),
        average: calculateBowlingAverage(runsConceded, wickets),
        strikeRate: calculateBowlingStrikeRate(legalBalls, wickets),
    };
}

export function calculateBowlingScorecard(
    balls: BowlingBall[],
): BowlingScorecardRow[] {
    const byBowler = new Map<string, BowlingBall[]>();
    for (const ball of balls) {
        if (!ball.bowlerId) continue;
        const list = byBowler.get(ball.bowlerId) ?? [];
        list.push(ball);
        byBowler.set(ball.bowlerId, list);
    }

    const rows: BowlingScorecardRow[] = [];
    for (const [playerId, playerBalls] of byBowler) {
        const breakdown = calculateBowlingInningsForBowler(
            playerId,
            playerBalls,
        );
        if (!breakdown) continue;
        rows.push({
            playerId,
            ...breakdown,
            runs: breakdown.runsConceded,
            balls: breakdown.legalBalls,
        });
    }

    return rows;
}

export function aggregateBowlingInnings(
    innings: BowlingInningsBreakdown[],
    matchesBowled: number,
): BowlingCareerStats {
    let legalBalls = 0;
    let runsConceded = 0;
    let wickets = 0;
    let maidens = 0;
    let best: BestBowlingFigures | null = null;
    let threeWicketHauls = 0;
    let fourWicketHauls = 0;
    let fiveWicketHauls = 0;

    for (const entry of innings) {
        legalBalls += entry.legalBalls;
        runsConceded += entry.runsConceded;
        wickets += entry.wickets;
        maidens += entry.maidens;

        if (entry.wickets >= 3) threeWicketHauls += 1;
        if (entry.wickets >= 4) fourWicketHauls += 1;
        if (entry.wickets >= 5) fiveWicketHauls += 1;

        if (
            entry.wickets > 0 &&
            (!best ||
                entry.wickets > best.wickets ||
                (entry.wickets === best.wickets &&
                    entry.runsConceded < best.runs))
        ) {
            best = {
                wickets: entry.wickets,
                runs: entry.runsConceded,
                figures: `${entry.wickets}/${entry.runsConceded}`,
            };
        }
    }

    return {
        matches: matchesBowled,
        matchesBowled,
        innings: innings.length,
        legalBalls,
        balls: legalBalls,
        overs: oversFromLegalBalls(legalBalls),
        runsConceded,
        runs: runsConceded,
        wickets,
        maidens,
        economy: calculateEconomy(runsConceded, legalBalls),
        average: calculateBowlingAverage(runsConceded, wickets),
        strikeRate: calculateBowlingStrikeRate(legalBalls, wickets),
        bestBowling: best,
        bestBowlingFigures: best?.figures ?? null,
        threeWicketHauls,
        fourWicketHauls,
        fiveWicketHauls,
    };
}

export function formatOvers(legalBalls: number): string {
    return oversFromLegalBalls(legalBalls);
}

export function roundRate(value: number): number {
    return roundTo(value);
}
