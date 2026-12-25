import { describe, expect, it } from "vitest";
import {
    calculateMatchResult,
    followOnLeadThreshold,
    type MatchResultMatch,
} from "./match-result.calculator.js";

const teamAId = "00000000-0000-4000-8000-000000000001";
const teamBId = "00000000-0000-4000-8000-000000000002";

function createMatch(
    format: string,
    innings: MatchResultMatch["innings"],
): MatchResultMatch {
    return {
        id: "00000000-0000-4000-8000-000000000003",
        format,
        testDays: 5,
        teamAId,
        teamBId,
        teamA: "Team A",
        teamB: "Team B",
        innings,
    };
}

function innings(
    inningsNumber: number,
    battingTeamId: string,
    bowlingTeamId: string,
    totalRuns: number,
    overrides: Partial<MatchResultMatch["innings"][number]> = {},
): MatchResultMatch["innings"][number] {
    return {
        inningsNumber,
        battingTeamId,
        bowlingTeamId,
        totalRuns,
        wickets: 10,
        legalBalls: 120,
        status: "COMPLETED",
        target: null,
        ...overrides,
    };
}

describe("match result calculation", () => {
    it("calculates limited-overs chase wins with wickets and balls remaining", () => {
        const result = calculateMatchResult(createMatch("T20", [
            innings(1, teamAId, teamBId, 160),
            innings(2, teamBId, teamAId, 161, { wickets: 5, legalBalls: 100, target: 161 }),
        ]));

        expect(result).toEqual({
            resultType: "TEAM_B_WON",
            winnerTeamId: teamBId,
            resultSummary: "Team B won by 5 wickets with 20 balls remaining",
            isFinal: true,
        });
    });

    it("calculates a limited-overs win by runs and a tie", () => {
        const byRuns = calculateMatchResult(createMatch("T20", [
            innings(1, teamAId, teamBId, 180),
            innings(2, teamBId, teamAId, 150),
        ]));
        const tied = calculateMatchResult(createMatch("ODI", [
            innings(1, teamAId, teamBId, 250),
            innings(2, teamBId, teamAId, 250, { legalBalls: 300 }),
        ]));

        expect(byRuns.resultSummary).toBe("Team A won by 30 runs");
        expect(tied.resultType).toBe("TIE");
        expect(tied.winnerTeamId).toBeNull();
    });

    it("handles a full 50-over ODI innings", () => {
        const result = calculateMatchResult(createMatch("ODI", [
            innings(1, teamAId, teamBId, 280, { legalBalls: 300 }),
            innings(2, teamBId, teamAId, 240, { legalBalls: 300 }),
        ]));

        expect(result.resultType).toBe("TEAM_A_WON");
        expect(result.resultSummary).toBe("Team A won by 40 runs");
    });

    it("calculates an ODI chase with balls remaining", () => {
        const result = calculateMatchResult(createMatch("ODI", [
            innings(1, teamAId, teamBId, 300, { legalBalls: 300 }),
            innings(2, teamBId, teamAId, 301, { wickets: 4, legalBalls: 288, target: 301 }),
        ]));

        expect(result.resultType).toBe("TEAM_B_WON");
        expect(result.resultSummary).toBe("Team B won by 6 wickets with 12 balls remaining");
    });

    it("does not end a Test when the third innings gives the team a lead", () => {
        const result = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 200),
            innings(2, teamBId, teamAId, 250),
            innings(3, teamAId, teamBId, 100),
        ]));

        expect(result.isFinal).toBe(false);
    });

    it("calculates innings wins and keeps a follow-on match in progress", () => {
        const normalSequence = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 100),
            innings(2, teamBId, teamAId, 250),
            innings(3, teamAId, teamBId, 120),
        ]));
        const result = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 300),
            innings(2, teamBId, teamAId, 400),
            innings(3, teamBId, teamAId, 150),
        ]));

        expect(normalSequence.resultType).toBe("TEAM_B_WON");
        expect(normalSequence.resultSummary).toBe("Team B won by an innings and 30 runs");
        expect(result.isFinal).toBe(false);
    });

    it("calculates Test wins by runs and wickets after the fourth innings", () => {
        const byRuns = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 100),
            innings(2, teamBId, teamAId, 250),
            innings(3, teamAId, teamBId, 170),
            innings(4, teamBId, teamAId, 10),
        ]));
        const byWickets = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 100),
            innings(2, teamBId, teamAId, 150),
            innings(3, teamAId, teamBId, 100),
            innings(4, teamBId, teamAId, 51, { wickets: 3 }),
        ]));

        expect(byRuns.resultSummary).toBe("Team A won by 10 runs");
        expect(byWickets.resultType).toBe("TEAM_B_WON");
        expect(byWickets.resultSummary).toBe("Team B won by 7 wickets");
    });

    it("calculates a Test chase win by runs, tie, and follow-on thresholds", () => {
        const byRuns = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 200),
            innings(2, teamBId, teamAId, 250),
            innings(3, teamAId, teamBId, 100),
            innings(4, teamBId, teamAId, 40),
        ]));
        const tied = calculateMatchResult(createMatch("TEST", [
            innings(1, teamAId, teamBId, 200),
            innings(2, teamBId, teamAId, 250),
            innings(3, teamAId, teamBId, 100),
            innings(4, teamBId, teamAId, 50),
        ]));

        expect(byRuns.resultType).toBe("TEAM_A_WON");
        expect(byRuns.resultSummary).toBe("Team A won by 10 runs");
        expect(tied.resultType).toBe("TIE");
        expect([1, 2, 3, 4, 5].map(followOnLeadThreshold)).toEqual([75, 100, 150, 150, 200]);
    });
});
