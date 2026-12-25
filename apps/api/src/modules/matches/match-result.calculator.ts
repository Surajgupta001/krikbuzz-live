import type { MatchResultType } from "../../generated/prisma/client.js";

type ResultInnings = {
    inningsNumber: number;
    battingTeamId: string;
    bowlingTeamId: string;
    totalRuns: number;
    wickets: number;
    legalBalls: number;
    status: "IN_PROGRESS" | "COMPLETED";
    target: number | null;
};

export type MatchResultMatch = {
    id: string;
    format: string;
    testDays: number;
    teamAId: string | null;
    teamBId: string | null;
    teamA: string;
    teamB: string;
    innings: ResultInnings[];
};

export type CalculatedMatchResult = {
    resultType: MatchResultType | null;
    winnerTeamId: string | null;
    resultSummary: string | null;
    isFinal: boolean;
};

export function followOnLeadThreshold(testDays: number) {
    const thresholds: Record<number, number> = {
        1: 75,
        2: 100,
        3: 150,
        4: 150,
        5: 200,
    };
    const threshold = thresholds[testDays];
    if (threshold === undefined) {
        throw new RangeError("Test match duration must be between 1 and 5 days");
    }
    return threshold;
}

function winnerType(match: MatchResultMatch, teamId: string): MatchResultType {
    if (teamId === match.teamAId) return "TEAM_A_WON";
    if (teamId === match.teamBId) return "TEAM_B_WON";
    throw new Error("The winning team is not linked to this match");
}

function teamName(match: MatchResultMatch, teamId: string) {
    return teamId === match.teamAId ? match.teamA : match.teamB;
}

function completedInnings(match: MatchResultMatch) {
    return [...match.innings]
        .sort((a, b) => a.inningsNumber - b.inningsNumber)
        .filter((innings) => innings.status === "COMPLETED");
}

function limitedOversResult(match: MatchResultMatch): CalculatedMatchResult {
    const innings = completedInnings(match);
    const first = innings.find((item) => item.inningsNumber === 1);
    const chase = innings.find((item) => item.inningsNumber === 2);

    if (!first || !chase) {
        return { resultType: null, winnerTeamId: null, resultSummary: null, isFinal: false };
    }

    if (chase.totalRuns === first.totalRuns) {
        return { resultType: "TIE", winnerTeamId: null, resultSummary: "Match tied", isFinal: true };
    }

    const chaseTeamId = chase.battingTeamId;
    const firstTeamId = first.battingTeamId;
    if (chase.totalRuns > first.totalRuns) {
        const wicketsRemaining = Math.max(0, 10 - chase.wickets);
        const ballsRemaining = Math.max(
            0,
            (match.format === "T20" ? 20 : 50) * 6 - chase.legalBalls,
        );
        const ballsText = ballsRemaining > 0 ? ` with ${ballsRemaining} balls remaining` : "";
        return {
            resultType: winnerType(match, chaseTeamId),
            winnerTeamId: chaseTeamId,
            resultSummary: `${teamName(match, chaseTeamId)} won by ${wicketsRemaining} wickets${ballsText}`,
            isFinal: true,
        };
    }

    return {
        resultType: winnerType(match, firstTeamId),
        winnerTeamId: firstTeamId,
        resultSummary: `${teamName(match, firstTeamId)} won by ${first.totalRuns - chase.totalRuns} runs`,
        isFinal: true,
    };
}

function testResult(match: MatchResultMatch): CalculatedMatchResult {
    const innings = completedInnings(match);
    const byNumber = new Map(innings.map((item) => [item.inningsNumber, item]));
    const first = byNumber.get(1);
    const second = byNumber.get(2);
    const third = byNumber.get(3);
    const fourth = byNumber.get(4);

    if (!first || !second) {
        return { resultType: null, winnerTeamId: null, resultSummary: null, isFinal: false };
    }
    if (fourth && !third) {
        return { resultType: null, winnerTeamId: null, resultSummary: null, isFinal: false };
    }

    const totals = new Map<string, number>();
    for (const item of innings) {
        totals.set(item.battingTeamId, (totals.get(item.battingTeamId) ?? 0) + item.totalRuns);
    }

    if (third && !fourth) {
        const teamWithTwoInnings = third.battingTeamId;
        const opponentId = teamWithTwoInnings === match.teamAId ? match.teamBId : match.teamAId;
        if (!opponentId) {
            return { resultType: null, winnerTeamId: null, resultSummary: null, isFinal: false };
        }
        const deficit = (totals.get(teamWithTwoInnings) ?? 0) - (totals.get(opponentId) ?? 0);
        if (deficit < 0) {
            return {
                resultType: winnerType(match, opponentId),
                winnerTeamId: opponentId,
                resultSummary: `${teamName(match, opponentId)} won by an innings and ${Math.abs(deficit)} runs`,
                isFinal: true,
            };
        }
    }

    if (!fourth) {
        return { resultType: null, winnerTeamId: null, resultSummary: null, isFinal: false };
    }

    const fourthTeamId = fourth.battingTeamId;
    const opponentId = fourth.bowlingTeamId;
    const fourthTeamTotal = totals.get(fourthTeamId) ?? 0;
    const opponentTotal = totals.get(opponentId) ?? 0;

    if (fourthTeamTotal === opponentTotal) {
        return {
            resultType: "TIE",
            winnerTeamId: null,
            resultSummary: "Match tied",
            isFinal: true,
        };
    }

    if (fourthTeamTotal > opponentTotal) {
        const wicketsRemaining = Math.max(0, 10 - fourth.wickets);
        return {
            resultType: winnerType(match, fourthTeamId),
            winnerTeamId: fourthTeamId,
            resultSummary: `${teamName(match, fourthTeamId)} won by ${wicketsRemaining} wickets`,
            isFinal: true,
        };
    }

    return {
        resultType: winnerType(match, opponentId),
        winnerTeamId: opponentId,
        resultSummary: `${teamName(match, opponentId)} won by ${opponentTotal - fourthTeamTotal} runs`,
        isFinal: true,
    };
}

export function calculateMatchResult(match: MatchResultMatch): CalculatedMatchResult {
    if (match.format === "TEST") return testResult(match);
    if (match.format === "T20" || match.format === "ODI") return limitedOversResult(match);
    return { resultType: null, winnerTeamId: null, resultSummary: null, isFinal: false };
}
