import { describe, expect, it } from "vitest";

import {
    aggregateBattingInnings,
    calculateBattingInningsForPlayer,
    calculateBattingScorecard,
    type BattingBall,
    type BatchScorecardBall,
} from "./batting.calculator.js";
import {
    aggregateBowlingInnings,
    calculateBowlingInningsForBowler,
    calculateBowlingScorecard,
    type BowlingBall,
} from "./bowling.calculator.js";
import { calculateFieldingStatistics } from "./fielding.calculator.js";
import {
    calculateFallOfWickets,
    calculateOverSummaries,
    calculatePowerplay,
    calculateRunContext,
    calculateRunRateProgression,
    getMaxOvers,
    type AnalysisBall,
} from "./over-analysis.calculator.js";
import {
    calculatePartnerships,
    type PartnershipBall,
} from "./partnership.calculator.js";
import {
    calculateBattingAverage,
    calculateBowlingAverage,
    calculateBowlingStrikeRate,
    calculateChargedRuns,
    calculateEconomy,
    calculateStrikeRate,
    isBowlerCreditedWicket,
    oversFromLegalBalls,
    roundTo,
} from "./statistics.helpers.js";

const batter = "00000000-0000-4000-8000-000000000001";
const partner = "00000000-0000-4000-8000-000000000002";
const bowler = "00000000-0000-4000-8000-000000000003";
const fielder = "00000000-0000-4000-8000-000000000004";

function battingBall(
    overrides: Partial<BattingBall> = {},
): BattingBall {
    return {
        strikerId: batter,
        dismissedPlayerId: null,
        batterRuns: 0,
        extraType: "NONE",
        isLegal: true,
        isWicket: false,
        wicketType: null,
        bowlerId: null,
        fielderId: null,
        ...overrides,
    };
}

function scorecardBall(
    overrides: Partial<BatchScorecardBall> = {},
): BatchScorecardBall {
    return {
        id: "ball-1",
        strikerId: batter,
        dismissedPlayerId: null,
        batterRuns: 0,
        extraType: "NONE",
        isLegal: true,
        isWicket: false,
        wicketType: null,
        bowlerId: bowler,
        fielderId: null,
        ...overrides,
    };
}

function bowlingBall(
    overrides: Partial<BowlingBall> = {},
): BowlingBall {
    return {
        bowlerId: bowler,
        over: 0,
        isLegal: true,
        isWicket: false,
        wicketType: null,
        totalRuns: 0,
        byeRuns: 0,
        legByeRuns: 0,
        penaltyRuns: 0,
        ...overrides,
    };
}

function partnershipBall(
    overrides: Partial<PartnershipBall> = {},
): PartnershipBall {
    return {
        id: "ball-1",
        seq: 1,
        over: 0,
        ballInOver: 1,
        strikerId: batter,
        nonStrikerId: partner,
        batterRuns: 0,
        totalRuns: 0,
        isLegal: true,
        isWicket: false,
        wicketType: null,
        dismissedPlayerId: null,
        bowlerId: bowler,
        fielderId: null,
        ...overrides,
    };
}

function analysisBall(
    overrides: Partial<AnalysisBall> = {},
): AnalysisBall {
    return {
        id: "ball-1",
        seq: 1,
        over: 0,
        ballInOver: 1,
        strikerId: batter,
        nonStrikerId: partner,
        bowlerId: bowler,
        batterRuns: 0,
        extras: 0,
        totalRuns: 0,
        extraType: "NONE",
        isLegal: true,
        isWicket: false,
        wicketType: null,
        dismissedPlayerId: null,
        fielderId: null,
        ...overrides,
    };
}

describe("statistics helpers", () => {
    it("rounds values, formats overs, and calculates charged runs", () => {
        expect(roundTo(1.005)).toBe(1.01);
        expect(roundTo(8.333333)).toBe(8.33);
        expect(oversFromLegalBalls(0)).toBe("0.0");
        expect(oversFromLegalBalls(6)).toBe("1.0");
        expect(oversFromLegalBalls(13)).toBe("2.1");
        expect(oversFromLegalBalls(-2)).toBe("0.0");
        expect(
            calculateChargedRuns({
                totalRuns: 6,
                byeRuns: 1,
                legByeRuns: 2,
                penaltyRuns: 1,
            }),
        ).toBe(2);
    });

    it("calculates rate metrics and identifies bowler-credited wickets", () => {
        expect(calculateEconomy(16, 12)).toBe(8);
        expect(calculateEconomy(10, 0)).toBeNull();
        expect(calculateStrikeRate(11, 4)).toBe(275);
        expect(calculateStrikeRate(0, 0)).toBeNull();
        expect(calculateBattingAverage(100, 4)).toBe(25);
        expect(calculateBattingAverage(25, 0)).toBeNull();
        expect(calculateBowlingAverage(24, 3)).toBe(8);
        expect(calculateBowlingAverage(24, 0)).toBeNull();
        expect(calculateBowlingStrikeRate(18, 3)).toBe(6);
        expect(calculateBowlingStrikeRate(18, 0)).toBeNull();
        expect(calculateBowlingStrikeRate(0, 1)).toBeNull();

        for (const type of [
            "BOWLED",
            "CAUGHT",
            "LBW",
            "STUMPED",
            "HIT_WICKET",
        ]) {
            expect(isBowlerCreditedWicket(type)).toBe(true);
        }
        for (const type of [
            "RUN_OUT",
            "RETIRED_OUT",
            "OBSTRUCTING_FIELD",
            "OTHER",
            null,
            undefined,
        ]) {
            expect(isBowlerCreditedWicket(type)).toBe(false);
        }
    });
});

describe("batting calculator", () => {
    it("does not create an innings for a player who never faced a ball", () => {
        const balls = [
            battingBall({ strikerId: partner, batterRuns: 1 }),
            battingBall({ strikerId: partner, batterRuns: 0, extraType: "WIDE", isLegal: false }),
        ];

        expect(calculateBattingInningsForPlayer(batter, balls)).toBeNull();
        expect(calculateBattingInningsForPlayer(partner, balls)).toEqual({
            runs: 1,
            ballsFaced: 1,
            fours: 0,
            sixes: 0,
            dismissed: false,
            notOut: true,
            strikeRate: 100,
        });
    });

    it("counts balls faced correctly for wides and no-balls", () => {
        const balls = [
            battingBall({ strikerId: batter, batterRuns: 4 }),
            battingBall({
                strikerId: batter,
                batterRuns: 1,
                extraType: "NO_BALL",
                isLegal: false,
            }),
            battingBall({
                strikerId: batter,
                batterRuns: 0,
                extraType: "WIDE",
                isLegal: false,
            }),
            battingBall({ strikerId: batter, batterRuns: 6 }),
            battingBall({
                strikerId: batter,
                batterRuns: 0,
                isWicket: true,
                wicketType: "LBW",
                dismissedPlayerId: batter,
                bowlerId: bowler,
            }),
        ];

        const result = calculateBattingInningsForPlayer(batter, balls);
        expect(result).toEqual({
            runs: 11,
            ballsFaced: 4,
            fours: 1,
            sixes: 1,
            dismissed: true,
            notOut: false,
            strikeRate: 275,
        });
    });

    it("records a dismissal even when the batter faced no delivery", () => {
        const result = calculateBattingInningsForPlayer(batter, [
            battingBall({
                strikerId: partner,
                batterRuns: 1,
                extraType: "WIDE",
                isLegal: false,
                isWicket: true,
                wicketType: "RUN_OUT",
                dismissedPlayerId: batter,
                fielderId: fielder,
            }),
        ]);

        expect(result).toEqual({
            runs: 0,
            ballsFaced: 0,
            fours: 0,
            sixes: 0,
            dismissed: true,
            notOut: false,
            strikeRate: null,
        });
    });

    it("builds a scorecard with dismissal details and excludes absent batters", () => {
        const rows = calculateBattingScorecard([
            scorecardBall({ id: "ball-1", strikerId: batter, batterRuns: 4 }),
            scorecardBall({
                id: "ball-2",
                strikerId: batter,
                batterRuns: 0,
                extraType: "WIDE",
                isLegal: false,
            }),
            scorecardBall({
                id: "ball-3",
                strikerId: batter,
                batterRuns: 0,
                isWicket: true,
                wicketType: "CAUGHT",
                dismissedPlayerId: batter,
                fielderId: fielder,
            }),
            scorecardBall({ id: "ball-4", strikerId: partner, batterRuns: 2 }),
        ]);

        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
            playerId: batter,
            runs: 4,
            ballsFaced: 2,
            balls: 2,
            fours: 1,
            sixes: 0,
            strikeRate: 200,
            dismissed: true,
            isNotOut: false,
            dismissal: {
                wicketType: "CAUGHT",
                bowlerId: bowler,
                fielderId: fielder,
                ballId: "ball-3",
            },
        });
        expect(rows[1]).toMatchObject({
            playerId: partner,
            runs: 2,
            ballsFaced: 1,
            dismissed: false,
            isNotOut: true,
            dismissal: null,
        });
    });

    it("returns empty scorecard rows when there are no deliveries", () => {
        expect(calculateBattingScorecard([])).toEqual([]);
    });

    it("aggregates career batting statistics and milestones", () => {
        const result = aggregateBattingInnings([
            {
                runs: 0,
                ballsFaced: 2,
                fours: 0,
                sixes: 0,
                dismissed: true,
                notOut: false,
                strikeRate: 0,
            },
            {
                runs: 30,
                ballsFaced: 20,
                fours: 3,
                sixes: 1,
                dismissed: true,
                notOut: false,
                strikeRate: 150,
            },
            {
                runs: 50,
                ballsFaced: 40,
                fours: 4,
                sixes: 2,
                dismissed: true,
                notOut: false,
                strikeRate: 125,
            },
            {
                runs: 50,
                ballsFaced: 35,
                fours: 5,
                sixes: 1,
                dismissed: false,
                notOut: true,
                strikeRate: 142.86,
            },
            {
                runs: 100,
                ballsFaced: 80,
                fours: 8,
                sixes: 3,
                dismissed: true,
                notOut: false,
                strikeRate: 125,
            },
            {
                runs: 200,
                ballsFaced: 150,
                fours: 15,
                sixes: 6,
                dismissed: false,
                notOut: true,
                strikeRate: 133.33,
            },
        ]);

        expect(result).toEqual({
            innings: 6,
            runs: 430,
            notOuts: 2,
            dismissals: 4,
            highestScore: 200,
            highestScoreNotOut: true,
            highestScoreDisplay: "200*",
            average: 107.5,
            strikeRate: 131.5,
            ballsFaced: 327,
            balls: 327,
            fours: 35,
            sixes: 13,
            ducks: 1,
            scores30Plus: 5,
            halfCenturies: 2,
            fifties: 2,
            centuries: 1,
            hundreds: 1,
            doubleCenturies: 1,
            doubleHundreds: 1,
            boundaryPercentage: 50.7,
        });
    });

    it("prefers a not-out score when highest scores are tied", () => {
        const result = aggregateBattingInnings([
            {
                runs: 75,
                ballsFaced: 50,
                fours: 5,
                sixes: 2,
                dismissed: true,
                notOut: false,
                strikeRate: 150,
            },
            {
                runs: 75,
                ballsFaced: 60,
                fours: 6,
                sixes: 1,
                dismissed: false,
                notOut: true,
                strikeRate: 125,
            },
        ]);

        expect(result.highestScore).toBe(75);
        expect(result.highestScoreNotOut).toBe(true);
        expect(result.highestScoreDisplay).toBe("75*");
        expect(result.average).toBe(150);
    });

    it("returns neutral career values for an empty batting record", () => {
        expect(aggregateBattingInnings([])).toEqual({
            innings: 0,
            runs: 0,
            notOuts: 0,
            dismissals: 0,
            highestScore: 0,
            highestScoreNotOut: false,
            highestScoreDisplay: "0",
            average: null,
            strikeRate: null,
            ballsFaced: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            ducks: 0,
            scores30Plus: 0,
            halfCenturies: 0,
            fifties: 0,
            centuries: 0,
            hundreds: 0,
            doubleCenturies: 0,
            doubleHundreds: 0,
            boundaryPercentage: null,
        });
    });
});

describe("bowling calculator", () => {
    it("calculates legal balls, charged runs, wickets, maidens, and rates", () => {
        const balls: BowlingBall[] = [
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({
                over: 0,
                totalRuns: 0,
                isWicket: true,
                wicketType: "BOWLED",
            }),
            bowlingBall({
                over: 1,
                totalRuns: 4,
                isWicket: true,
                wicketType: "CAUGHT",
            }),
            bowlingBall({
                over: 1,
                totalRuns: 3,
                isWicket: true,
                wicketType: "RUN_OUT",
            }),
            bowlingBall({
                over: 1,
                totalRuns: 2,
                byeRuns: 2,
                isLegal: true,
            }),
            bowlingBall({
                over: 1,
                totalRuns: 5,
                extraType: "NO_BALL",
                isLegal: false,
            }),
            bowlingBall({
                over: 1,
                totalRuns: 1,
                extraType: "WIDE",
                isLegal: false,
            }),
            bowlingBall({
                over: 1,
                totalRuns: 1,
                legByeRuns: 1,
                isLegal: true,
            }),
        ];

        expect(calculateBowlingInningsForBowler(batter, balls)).toBeNull();
        expect(calculateBowlingInningsForBowler(bowler, balls)).toEqual({
            legalBalls: 10,
            overs: "1.4",
            runsConceded: 13,
            wickets: 2,
            maidens: 1,
            economy: 7.8,
            average: 6.5,
            strikeRate: 5,
        });
    });

    it("does not award a maiden for a partial or run-scoring over", () => {
        const partialSixLegal = [
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
            bowlingBall({ over: 0, totalRuns: 0 }),
        ];
        const withWide = [
            ...Array.from({ length: 6 }, () =>
                bowlingBall({ over: 0, totalRuns: 0 }),
            ),
            bowlingBall({
                over: 0,
                totalRuns: 1,
                extraType: "WIDE",
                isLegal: false,
            }),
        ];
        const withByes = Array.from({ length: 6 }, () =>
            bowlingBall({ over: 0, totalRuns: 1, byeRuns: 1 }),
        );

        expect(
            calculateBowlingInningsForBowler(bowler, partialSixLegal)
                ?.maidens,
        ).toBe(0);
        expect(
            calculateBowlingInningsForBowler(bowler, withWide)?.maidens,
        ).toBe(0);
        expect(
            calculateBowlingInningsForBowler(bowler, withByes)?.maidens,
        ).toBe(1);
    });

    it("builds scorecard rows per bowler and ignores deliveries without a bowler", () => {
        const rows = calculateBowlingScorecard([
            bowlingBall({ bowlerId: bowler, totalRuns: 2 }),
            bowlingBall({ bowlerId: null, totalRuns: 4 }),
            bowlingBall({
                bowlerId: "00000000-0000-4000-8000-000000000099",
                totalRuns: 3,
                isLegal: false,
                extraType: "WIDE",
            }),
        ]);

        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
            playerId: bowler,
            legalBalls: 1,
            runsConceded: 2,
            runs: 2,
            balls: 1,
            wickets: 0,
        });
        expect(rows[1]).toMatchObject({
            playerId: "00000000-0000-4000-8000-000000000099",
            legalBalls: 0,
            runsConceded: 3,
            economy: null,
            average: null,
            strikeRate: null,
        });
    });

    it("aggregates career bowling stats, best figures, and hauls", () => {
        const result = aggregateBowlingInnings(
            [
                {
                    legalBalls: 24,
                    overs: "4.0",
                    runsConceded: 20,
                    wickets: 2,
                    maidens: 1,
                    economy: 5,
                    average: 10,
                    strikeRate: 12,
                },
                {
                    legalBalls: 12,
                    overs: "2.0",
                    runsConceded: 18,
                    wickets: 3,
                    maidens: 0,
                    economy: 9,
                    average: 6,
                    strikeRate: 4,
                },
                {
                    legalBalls: 6,
                    overs: "1.0",
                    runsConceded: 18,
                    wickets: 3,
                    maidens: 0,
                    economy: 18,
                    average: 6,
                    strikeRate: 2,
                },
                {
                    legalBalls: 12,
                    overs: "2.0",
                    runsConceded: 20,
                    wickets: 4,
                    maidens: 0,
                    economy: 10,
                    average: 5,
                    strikeRate: 3,
                },
                {
                    legalBalls: 12,
                    overs: "2.0",
                    runsConceded: 30,
                    wickets: 5,
                    maidens: 0,
                    economy: 15,
                    average: 6,
                    strikeRate: 2.4,
                },
            ],
            4,
        );

        expect(result).toEqual({
            matches: 4,
            matchesBowled: 4,
            innings: 5,
            legalBalls: 66,
            balls: 66,
            overs: "11.0",
            runsConceded: 106,
            runs: 106,
            wickets: 17,
            maidens: 1,
            economy: 9.64,
            average: 6.24,
            strikeRate: 3.88,
            bestBowling: {
                wickets: 5,
                runs: 30,
                figures: "5/30",
            },
            bestBowlingFigures: "5/30",
            threeWicketHauls: 4,
            fourWicketHauls: 2,
            fiveWicketHauls: 1,
        });
    });

    it("returns neutral career bowling values when no innings were bowled", () => {
        expect(aggregateBowlingInnings([], 0)).toEqual({
            matches: 0,
            matchesBowled: 0,
            innings: 0,
            legalBalls: 0,
            balls: 0,
            overs: "0.0",
            runsConceded: 0,
            runs: 0,
            wickets: 0,
            maidens: 0,
            economy: null,
            average: null,
            strikeRate: null,
            bestBowling: null,
            bestBowlingFigures: null,
            threeWicketHauls: 0,
            fourWicketHauls: 0,
            fiveWicketHauls: 0,
        });
    });
});

describe("fielding calculator", () => {
    it("counts catches, run outs, and stumpings while deduplicating ball IDs", () => {
        const result = calculateFieldingStatistics(
            [
                {
                    id: "ball-1",
                    isWicket: true,
                    wicketType: "CAUGHT",
                    fielderId: fielder,
                },
                {
                    id: "ball-1",
                    isWicket: true,
                    wicketType: "CAUGHT",
                    fielderId: fielder,
                },
                {
                    id: "ball-2",
                    isWicket: true,
                    wicketType: "RUN_OUT",
                    fielderId: fielder,
                },
                {
                    id: "ball-3",
                    isWicket: true,
                    wicketType: "STUMPED",
                    fielderId: fielder,
                },
                {
                    id: "ball-4",
                    isWicket: true,
                    wicketType: "BOWLED",
                    fielderId: fielder,
                },
                {
                    id: "ball-5",
                    isWicket: false,
                    wicketType: "CAUGHT",
                    fielderId: fielder,
                },
                {
                    id: "ball-6",
                    isWicket: true,
                    wicketType: "CAUGHT",
                    fielderId: batter,
                },
            ],
            fielder,
        );

        expect(result).toEqual({
            catches: 1,
            runOuts: 1,
            stumpings: 1,
            totalDismissals: 3,
        });
    });

    it("returns zero fielding statistics when there are no dismissals", () => {
        expect(calculateFieldingStatistics([], fielder)).toEqual({
            catches: 0,
            runOuts: 0,
            stumpings: 0,
            totalDismissals: 0,
        });
    });
});

describe("partnership calculator", () => {
    it("calculates broken and unbroken partnerships with scores and overs", () => {
        const result = calculatePartnerships([
            partnershipBall({
                id: "ball-1",
                seq: 1,
                over: 0,
                ballInOver: 1,
                batterRuns: 4,
                totalRuns: 4,
            }),
            partnershipBall({
                id: "ball-2",
                seq: 2,
                over: 0,
                ballInOver: 1,
                batterRuns: 1,
                totalRuns: 2,
                isLegal: false,
                extraType: "WIDE",
            }),
            partnershipBall({
                id: "ball-3",
                seq: 3,
                over: 0,
                ballInOver: 2,
                batterRuns: 2,
                totalRuns: 2,
            }),
            partnershipBall({
                id: "ball-4",
                seq: 4,
                over: 0,
                ballInOver: 3,
                strikerId: partner,
                nonStrikerId: batter,
                batterRuns: 0,
                totalRuns: 0,
                isWicket: true,
                wicketType: "CAUGHT",
                dismissedPlayerId: partner,
                fielderId: fielder,
            }),
            partnershipBall({
                id: "ball-5",
                seq: 5,
                over: 0,
                ballInOver: 4,
                strikerId: batter,
                nonStrikerId: fielder,
                batterRuns: 6,
                totalRuns: 6,
            }),
        ]);

        expect(result).toEqual([
            {
                partnershipNumber: 1,
                batterIds: [batter, partner],
                runs: 8,
                balls: 3,
                deliveries: 4,
                startScore: 0,
                endScore: 8,
                startOver: "0.1",
                endOver: "0.3",
                isUnbroken: false,
                dismissal: {
                    wicketType: "CAUGHT",
                    dismissedPlayerId: partner,
                    bowlerId: bowler,
                    fielderId: fielder,
                    ballId: "ball-4",
                },
            },
            {
                partnershipNumber: 2,
                batterIds: [batter, fielder],
                runs: 6,
                balls: 1,
                deliveries: 1,
                startScore: 8,
                endScore: 14,
                startOver: "0.4",
                endOver: "0.4",
                isUnbroken: true,
                dismissal: null,
            },
        ]);
    });

    it("returns no partnerships for empty input and sorts by sequence", () => {
        expect(calculatePartnerships([])).toEqual([]);

        const result = calculatePartnerships([
            partnershipBall({ id: "ball-2", seq: 2, ballInOver: 2, totalRuns: 2 }),
            partnershipBall({ id: "ball-1", seq: 1, ballInOver: 1, totalRuns: 1 }),
        ]);
        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({
            runs: 3,
            deliveries: 2,
            startOver: "0.1",
            endOver: "0.2",
        });
    });
});

describe("over analysis calculator", () => {
    it("calculates over summaries and cumulative run-rate progression", () => {
        const balls = [
            analysisBall({
                id: "ball-1",
                seq: 1,
                over: 0,
                ballInOver: 1,
                batterRuns: 4,
                totalRuns: 4,
            }),
            analysisBall({
                id: "ball-2",
                seq: 2,
                over: 0,
                ballInOver: 1,
                batterRuns: 1,
                extras: 1,
                totalRuns: 2,
                isLegal: false,
                extraType: "WIDE",
            }),
            analysisBall({
                id: "ball-3",
                seq: 3,
                over: 0,
                ballInOver: 2,
                batterRuns: 6,
                totalRuns: 6,
            }),
            analysisBall({
                id: "ball-4",
                seq: 4,
                over: 0,
                ballInOver: 3,
                batterRuns: 0,
                extras: 0,
                totalRuns: 0,
                isWicket: true,
                wicketType: "LBW",
                dismissedPlayerId: batter,
            }),
            analysisBall({
                id: "ball-5",
                seq: 5,
                over: 1,
                ballInOver: 1,
                batterRuns: 2,
                totalRuns: 2,
            }),
        ];

        const summaries = calculateOverSummaries(balls);
        expect(summaries).toEqual([
            {
                over: 0,
                overNumber: 1,
                runs: 12,
                wickets: 1,
                legalBalls: 3,
                deliveries: 4,
                extras: 1,
                fours: 1,
                sixes: 1,
                overRunRate: 24,
                cumulativeRuns: 12,
                cumulativeWickets: 1,
                cumulativeLegalBalls: 3,
                cumulativeScore: "12/1",
                runRate: 24,
            },
            {
                over: 1,
                overNumber: 2,
                runs: 2,
                wickets: 0,
                legalBalls: 1,
                deliveries: 1,
                extras: 0,
                fours: 0,
                sixes: 0,
                overRunRate: 12,
                cumulativeRuns: 14,
                cumulativeWickets: 1,
                cumulativeLegalBalls: 4,
                cumulativeScore: "14/1",
                runRate: 21,
            },
        ]);

        expect(calculateRunRateProgression(summaries)).toEqual([
            {
                over: 0,
                overNumber: 1,
                cumulativeRuns: 12,
                cumulativeWickets: 1,
                cumulativeLegalBalls: 3,
                runRate: 24,
            },
            {
                over: 1,
                overNumber: 2,
                cumulativeRuns: 14,
                cumulativeWickets: 1,
                cumulativeLegalBalls: 4,
                runRate: 21,
            },
        ]);
    });

    it("returns an empty over analysis list for no balls", () => {
        expect(calculateOverSummaries([])).toEqual([]);
        expect(calculateRunRateProgression([])).toEqual([]);
    });

    it("calculates fall of wickets including runs scored on the wicket ball", () => {
        const result = calculateFallOfWickets([
            analysisBall({
                id: "ball-1",
                seq: 1,
                over: 0,
                ballInOver: 1,
                batterRuns: 4,
                totalRuns: 4,
            }),
            analysisBall({
                id: "ball-2",
                seq: 2,
                over: 0,
                ballInOver: 2,
                batterRuns: 1,
                totalRuns: 1,
                isLegal: false,
                extraType: "NO_BALL",
            }),
            analysisBall({
                id: "ball-3",
                seq: 3,
                over: 0,
                ballInOver: 2,
                batterRuns: 0,
                totalRuns: 0,
                isWicket: true,
                wicketType: "LBW",
                dismissedPlayerId: batter,
            }),
            analysisBall({
                id: "ball-4",
                seq: 4,
                over: 0,
                ballInOver: 3,
                batterRuns: 2,
                totalRuns: 2,
                isWicket: true,
                wicketType: "RUN_OUT",
                dismissedPlayerId: partner,
                fielderId: fielder,
            }),
        ]);

        expect(result).toEqual([
            {
                wicketNumber: 1,
                batsmanId: batter,
                score: 5,
                scoreDisplay: "5/1",
                over: 0,
                ballInOver: 2,
                overDisplay: "0.2",
                wicketType: "LBW",
                bowlerId: bowler,
                fielderId: null,
                ballId: "ball-3",
            },
            {
                wicketNumber: 2,
                batsmanId: partner,
                score: 7,
                scoreDisplay: "7/2",
                over: 0,
                ballInOver: 3,
                overDisplay: "0.3",
                wicketType: "RUN_OUT",
                bowlerId: bowler,
                fielderId: fielder,
                ballId: "ball-4",
            },
        ]);
    });

    it("calculates run context for limited-overs, Test, and completed chases", () => {
        expect(getMaxOvers("t20")).toBe(20);
        expect(getMaxOvers("ODI")).toBe(50);
        expect(getMaxOvers("TEST")).toBeNull();
        expect(getMaxOvers("OTHER")).toBeNull();

        expect(
            calculateRunContext({
                totalRuns: 16,
                legalBalls: 12,
                target: 40,
                format: "T20",
            }),
        ).toEqual({
            currentRunRate: 8,
            requiredRunRate: 1.33,
            remainingRuns: 24,
            remainingLegalBalls: 108,
            maxOvers: 20,
            target: 40,
        });

        expect(
            calculateRunContext({
                totalRuns: 250,
                legalBalls: 300,
                target: 251,
                format: "ODI",
            }),
        ).toEqual({
            currentRunRate: 5,
            requiredRunRate: null,
            remainingRuns: 1,
            remainingLegalBalls: 0,
            maxOvers: 50,
            target: 251,
        });

        expect(
            calculateRunContext({
                totalRuns: 180,
                legalBalls: 0,
                target: null,
                format: "TEST",
            }),
        ).toEqual({
            currentRunRate: null,
            requiredRunRate: null,
            remainingRuns: null,
            remainingLegalBalls: null,
            maxOvers: null,
            target: null,
        });

        expect(
            calculateRunContext({
                totalRuns: 40,
                legalBalls: 18,
                target: 40,
                format: "T20",
            }),
        ).toMatchObject({
            currentRunRate: 13.33,
            requiredRunRate: null,
            remainingRuns: 0,
            remainingLegalBalls: 102,
        });
    });

    it("calculates powerplay summaries only for T20 and ODI", () => {
        const balls = [
            analysisBall({
                seq: 1,
                over: 0,
                ballInOver: 1,
                batterRuns: 4,
                totalRuns: 4,
            }),
            analysisBall({
                seq: 2,
                over: 0,
                ballInOver: 1,
                batterRuns: 0,
                extras: 1,
                totalRuns: 1,
                isLegal: false,
                extraType: "WIDE",
            }),
            analysisBall({
                seq: 3,
                over: 0,
                ballInOver: 2,
                batterRuns: 0,
                totalRuns: 0,
                isWicket: true,
                wicketType: "BOWLED",
                dismissedPlayerId: batter,
            }),
            analysisBall({
                seq: 4,
                over: 5,
                ballInOver: 1,
                batterRuns: 2,
                totalRuns: 2,
            }),
            analysisBall({
                seq: 5,
                over: 6,
                ballInOver: 1,
                batterRuns: 6,
                totalRuns: 6,
            }),
            analysisBall({
                seq: 6,
                over: 9,
                ballInOver: 1,
                batterRuns: 1,
                totalRuns: 1,
            }),
        ];

        expect(calculatePowerplay(balls, "T20")).toEqual({
            format: "T20",
            overs: 6,
            startOver: 0,
            endOver: 5,
            runs: 7,
            wickets: 1,
            legalBalls: 3,
            runRate: 14,
        });

        expect(calculatePowerplay(balls, "odi")).toEqual({
            format: "ODI",
            overs: 10,
            startOver: 0,
            endOver: 9,
            runs: 14,
            wickets: 1,
            legalBalls: 5,
            runRate: 16.8,
        });

        expect(calculatePowerplay(balls, "TEST")).toBeNull();
    });
});
