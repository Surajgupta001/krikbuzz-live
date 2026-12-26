import {
    calculateChargedRuns,
    oversFromLegalBalls,
    roundTo,
} from "./statistics.helpers.js";
import { formatDelivery } from "./partnership.calculator.js";

export interface AnalysisBall {
    id?: string;
    seq: number;
    over: number;
    ballInOver: number;
    strikerId?: string | null;
    nonStrikerId?: string | null;
    bowlerId?: string | null;
    batterRuns: number;
    extras?: number;
    totalRuns: number;
    extraType?: string;
    isLegal: boolean;
    isWicket: boolean;
    wicketType?: string | null;
    dismissedPlayerId?: string | null;
    fielderId?: string | null;
}

export interface OverSummary {
    over: number;
    overNumber: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    deliveries: number;
    extras: number;
    fours: number;
    sixes: number;
    overRunRate: number | null;
    cumulativeRuns: number;
    cumulativeWickets: number;
    cumulativeLegalBalls: number;
    cumulativeScore: string;
    runRate: number | null;
}

export interface RunRatePoint {
    over: number;
    overNumber: number;
    cumulativeRuns: number;
    cumulativeWickets: number;
    cumulativeLegalBalls: number;
    runRate: number | null;
}

export interface FallOfWicket {
    wicketNumber: number;
    batsmanId: string | null;
    score: number;
    scoreDisplay: string;
    over: number;
    ballInOver: number;
    overDisplay: string;
    wicketType: string | null;
    bowlerId: string | null;
    fielderId: string | null;
    ballId: string | null;
}

export interface RunContext {
    currentRunRate: number | null;
    requiredRunRate: number | null;
    remainingRuns: number | null;
    remainingLegalBalls: number | null;
    maxOvers: number | null;
    target: number | null;
}

export interface PowerplaySummary {
    format: string;
    overs: number;
    startOver: number;
    endOver: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    runRate: number | null;
}

export function getMaxOvers(format: string): number | null {
    switch (format.toUpperCase()) {
        case "T20":
            return 20;
        case "ODI":
            return 50;
        case "TEST":
            return null;
        default:
            return null;
    }
}

export function calculateOverSummaries(
    inputBalls: AnalysisBall[],
): OverSummary[] {
    const balls = [...inputBalls].sort((a, b) => a.seq - b.seq);
    const groups = new Map<number, AnalysisBall[]>();

    for (const ball of balls) {
        const group = groups.get(ball.over) ?? [];
        group.push(ball);
        groups.set(ball.over, group);
    }

    const summaries: OverSummary[] = [];
    let cumulativeRuns = 0;
    let cumulativeWickets = 0;
    let cumulativeLegalBalls = 0;

    const sortedOvers = Array.from(groups.keys()).sort((a, b) => a - b);

    for (const over of sortedOvers) {
        const overBalls = groups.get(over) ?? [];
        let runs = 0;
        let wickets = 0;
        let legalBalls = 0;
        let extras = 0;
        let fours = 0;
        let sixes = 0;

        for (const ball of overBalls) {
            runs += ball.totalRuns;
            if (ball.isWicket) wickets += 1;
            if (ball.isLegal) legalBalls += 1;
            extras +=
                ball.extras !== undefined
                    ? ball.extras
                    : ball.totalRuns - ball.batterRuns;
            if (ball.batterRuns === 4) fours += 1;
            if (ball.batterRuns === 6) sixes += 1;
        }

        cumulativeRuns += runs;
        cumulativeWickets += wickets;
        cumulativeLegalBalls += legalBalls;

        summaries.push({
            over,
            overNumber: over + 1,
            runs,
            wickets,
            legalBalls,
            deliveries: overBalls.length,
            extras,
            fours,
            sixes,
            overRunRate:
                legalBalls > 0
                    ? roundTo((runs * 6) / legalBalls)
                    : null,
            cumulativeRuns,
            cumulativeWickets,
            cumulativeLegalBalls,
            cumulativeScore: `${cumulativeRuns}/${cumulativeWickets}`,
            runRate:
                cumulativeLegalBalls > 0
                    ? roundTo((cumulativeRuns * 6) / cumulativeLegalBalls)
                    : null,
        });
    }

    return summaries;
}

export function calculateRunRateProgression(
    overSummaries: OverSummary[],
): RunRatePoint[] {
    return overSummaries.map((over) => ({
        over: over.over,
        overNumber: over.overNumber,
        cumulativeRuns: over.cumulativeRuns,
        cumulativeWickets: over.cumulativeWickets,
        cumulativeLegalBalls: over.cumulativeLegalBalls,
        runRate: over.runRate,
    }));
}

export function calculateFallOfWickets(
    inputBalls: AnalysisBall[],
): FallOfWicket[] {
    const balls = [...inputBalls].sort((a, b) => a.seq - b.seq);
    const fallOfWickets: FallOfWicket[] = [];
    let cumulativeRuns = 0;
    let wicketNumber = 0;

    for (const ball of balls) {
        cumulativeRuns += ball.totalRuns;

        if (!ball.isWicket) continue;

        wicketNumber += 1;
        fallOfWickets.push({
            wicketNumber,
            batsmanId: ball.dismissedPlayerId ?? null,
            score: cumulativeRuns,
            scoreDisplay: `${cumulativeRuns}/${wicketNumber}`,
            over: ball.over,
            ballInOver: ball.ballInOver,
            overDisplay: formatDelivery(ball),
            wicketType: ball.wicketType ?? null,
            bowlerId: ball.bowlerId ?? null,
            fielderId: ball.fielderId ?? null,
            ballId: ball.id ?? null,
        });
    }

    return fallOfWickets;
}

export function calculateRunContext(input: {
    totalRuns: number;
    legalBalls: number;
    target: number | null;
    format: string;
}): RunContext {
    const maxOvers = getMaxOvers(input.format);
    const currentRunRate =
        input.legalBalls > 0
            ? roundTo((input.totalRuns * 6) / input.legalBalls)
            : null;

    let remainingLegalBalls: number | null = null;
    if (maxOvers !== null) {
        remainingLegalBalls = Math.max(
            0,
            maxOvers * 6 - input.legalBalls,
        );
    }

    const target = input.target;
    const remainingRuns =
        target !== null ? Math.max(0, target - input.totalRuns) : null;

    const requiredRunRate =
        remainingRuns !== null &&
        remainingRuns > 0 &&
        remainingLegalBalls !== null &&
        remainingLegalBalls > 0
            ? roundTo((remainingRuns * 6) / remainingLegalBalls)
            : null;

    return {
        currentRunRate,
        requiredRunRate,
        remainingRuns,
        remainingLegalBalls,
        maxOvers,
        target,
    };
}

export function calculatePowerplay(
    balls: AnalysisBall[],
    format: string,
): PowerplaySummary | null {
    const normalized = format.toUpperCase();
    const powerplayOvers =
        normalized === "T20" ? 6 : normalized === "ODI" ? 10 : null;

    if (powerplayOvers === null) return null;

    const powerplayBalls = balls.filter(
        (ball) => ball.over < powerplayOvers,
    );

    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;

    for (const ball of powerplayBalls) {
        runs += ball.totalRuns;
        if (ball.isWicket) wickets += 1;
        if (ball.isLegal) legalBalls += 1;
    }

    return {
        format: normalized,
        overs: powerplayOvers,
        startOver: 0,
        endOver: powerplayOvers - 1,
        runs,
        wickets,
        legalBalls,
        runRate:
            legalBalls > 0
                ? roundTo((runs * 6) / legalBalls)
                : null,
    };
}

export function formatInningsOvers(legalBalls: number): string {
    return oversFromLegalBalls(legalBalls);
}

export function totalChargedRuns(ball: {
    totalRuns: number;
    byeRuns: number;
    legByeRuns: number;
    penaltyRuns: number;
}): number {
    return calculateChargedRuns(ball);
}
