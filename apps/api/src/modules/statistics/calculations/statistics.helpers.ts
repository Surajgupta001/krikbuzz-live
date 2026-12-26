export const BOWLER_CREDITED_WICKET_TYPES = [
    "BOWLED",
    "CAUGHT",
    "LBW",
    "STUMPED",
    "HIT_WICKET",
] as const;

export function roundTo(value: number, digits = 2): number {
    const factor = 10 ** digits;
    return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function oversFromLegalBalls(legalBalls: number): string {
    const safeBalls = Math.max(0, legalBalls);
    return `${Math.floor(safeBalls / 6)}.${safeBalls % 6}`;
}

export function isBowlerCreditedWicket(
    wicketType: string | null | undefined,
): boolean {
    return (
        typeof wicketType === "string" &&
        (BOWLER_CREDITED_WICKET_TYPES as readonly string[]).includes(
            wicketType,
        )
    );
}

export interface ChargedRunsBall {
    totalRuns: number;
    byeRuns: number;
    legByeRuns: number;
    penaltyRuns: number;
}

export function calculateChargedRuns(ball: ChargedRunsBall): number {
    return (
        ball.totalRuns -
        ball.byeRuns -
        ball.legByeRuns -
        ball.penaltyRuns
    );
}

export function calculateEconomy(
    runsConceded: number,
    legalBalls: number,
): number | null {
    if (legalBalls <= 0) return null;
    return roundTo((runsConceded * 6) / legalBalls);
}

export function calculateStrikeRate(
    runs: number,
    ballsFaced: number,
): number | null {
    if (ballsFaced <= 0) return null;
    return roundTo((runs / ballsFaced) * 100);
}

export function calculateBattingAverage(
    runs: number,
    dismissals: number,
): number | null {
    if (dismissals <= 0) return null;
    return roundTo(runs / dismissals);
}

export function calculateBowlingAverage(
    runsConceded: number,
    wickets: number,
): number | null {
    if (wickets <= 0) return null;
    return roundTo(runsConceded / wickets);
}

export function calculateBowlingStrikeRate(
    legalBalls: number,
    wickets: number,
): number | null {
    if (wickets <= 0 || legalBalls <= 0) return null;
    return roundTo(legalBalls / wickets);
}

export function inningsKey(matchId: string, inningsId: string | null, innings: number): string {
    return `${matchId}:${inningsId ?? `innings-${innings}`}`;
}
