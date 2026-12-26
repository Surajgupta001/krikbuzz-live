
import { prisma } from "../../lib/prisma.js";
import type { RecordBallInput } from "./scoring.types.js";
import { emitToMatch } from "../../realtime/socket.js";
import { recalculateMatchResult } from "../matches/match-result.service.js";
import {
    evaluatePredictionsAfterResult,
    notifyMatchResultAfterCommit,
    notifyWicketAfterCommit,
} from "../engagement/engagement.hooks.js";
import { scheduleBallCommentaryAfterCommit } from "../ai/services/commentary.service.js";
import {
    calculateBattingScorecard,
} from "../statistics/calculations/batting.calculator.js";
import {
    calculateBowlingScorecard,
} from "../statistics/calculations/bowling.calculator.js";
import { roundTo } from "../statistics/calculations/statistics.helpers.js";

export class ScoringError extends Error {
    constructor(
        message: string,
        public statusCode: number,
    ) {
        super(message);
        this.name = "ScoringError";
    }
}

function buildCommentary(data: {
    batterRuns: number;
    totalRuns: number;
    extraType: string;
    extraRuns: number;
    isWicket: boolean;
    wicketType?: string;
    dismissedPlayerName?: string;
}) {
    if (data.isWicket) {
        return `WICKET! ${data.dismissedPlayerName ?? "Batter"} dismissed (${data.wicketType}).`;
    }

    if (data.extraType === "WIDE") {
        return `Wide ball. ${data.totalRuns} run(s) added.`;
    }

    if (data.extraType === "NO_BALL") {
        return `No ball. ${data.totalRuns} run(s) added.`;
    }

    if (data.extraType === "BYE") {
        return `${data.extraRuns} bye run(s).`;
    }

    if (data.extraType === "LEG_BYE") {
        return `${data.extraRuns} leg-bye run(s).`;
    }

    if (data.extraType === "PENALTY") {
        return `${data.extraRuns} penalty run(s).`;
    }

    if (data.batterRuns === 6) return "SIX! What a shot!";
    if (data.batterRuns === 4) return "FOUR! Brilliant boundary!";
    if (data.batterRuns === 0) return "Dot ball.";

    return `${data.batterRuns} run(s) scored.`;
}

// ============================================================
// RECORD BALL
// ============================================================

export async function recordBall(
    inningsId: string,
    input: RecordBallInput,
) {
    const inningsReference = await prisma.innings.findUnique({
        where: { id: inningsId },
        select: {
            matchId: true,
            match: { select: { status: true } },
        },
    });

    if (!inningsReference) {
        throw new ScoringError("Innings not found", 404);
    }
    if (inningsReference.match.status === "COMPLETED") {
        throw new ScoringError("Cannot score a completed match", 409);
    }

    const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${inningsReference.matchId} FOR UPDATE`;

        const innings = await tx.innings.findUnique({
            where: { id: inningsId },
            include: {
                match: true,
                striker: true,
                nonStriker: true,
                currentBowler: true,
            },
        });

        if (!innings) {
            throw new ScoringError("Innings not found", 404);
        }

        if (innings.match.status === "COMPLETED") {
            throw new ScoringError("Cannot score a completed match", 409);
        }

        if (innings.status !== "IN_PROGRESS") {
            throw new ScoringError("Innings is not in progress", 409);
        }

        if (innings.wickets >= 10) {
            throw new ScoringError("All wickets have fallen", 409);
        }

        if (
            innings.strikerId === null ||
            innings.nonStrikerId === null
        ) {
            throw new ScoringError(
                "Opening batters or current batters are not selected",
                409,
            );
        }

        const bowlerId = input.bowlerId ?? innings.currentBowlerId;

        if (!bowlerId) {
            throw new ScoringError(
                "Select a bowler before recording a delivery",
                409,
            );
        }

        const bowler = await tx.player.findUnique({
            where: { id: bowlerId },
            select: {
                id: true,
                teamId: true,
            },
        });

        if (!bowler || bowler.teamId !== innings.bowlingTeamId) {
            throw new ScoringError(
                "Bowler must belong to the bowling team",
                400,
            );
        }

        const strikerId = innings.strikerId;
        const nonStrikerId = innings.nonStrikerId;

        const dismissedPlayerId = input.isWicket
            ? input.dismissedPlayerId ?? strikerId
            : null;

        if (
            dismissedPlayerId &&
            dismissedPlayerId !== strikerId &&
            dismissedPlayerId !== nonStrikerId
        ) {
            throw new ScoringError(
                "Dismissed player must be one of the two current batters",
                400,
            );
        }

        if (input.isWicket) {
            if (
                input.extraType === "NO_BALL" &&
                ![
                    "RUN_OUT",
                    "RETIRED_OUT",
                    "OBSTRUCTING_FIELD",
                ].includes(input.wicketType!)
            ) {
                throw new ScoringError(
                    "This dismissal is not allowed on a no-ball",
                    400,
                );
            }

            if (
                input.extraType === "WIDE" &&
                ![
                    "RUN_OUT",
                    "STUMPED",
                    "OBSTRUCTING_FIELD",
                ].includes(input.wicketType!)
            ) {
                throw new ScoringError(
                    "This dismissal is not allowed on a wide",
                    400,
                );
            }

            const replacement = await tx.player.findUnique({
                where: {
                    id: input.replacementBatterId!,
                },
                select: {
                    id: true,
                    teamId: true,
                },
            });

            if (
                !replacement ||
                replacement.teamId !== innings.battingTeamId
            ) {
                throw new ScoringError(
                    "Replacement batter must belong to the batting team",
                    400,
                );
            }

            if (
                [strikerId, nonStrikerId].includes(replacement.id)
            ) {
                throw new ScoringError(
                    "Replacement batter is already at the crease",
                    400,
                );
            }

            if (input.fielderId) {
                const fielder = await tx.player.findUnique({
                    where: {
                        id: input.fielderId,
                    },
                    select: {
                        teamId: true,
                    },
                });

                if (
                    !fielder ||
                    fielder.teamId !== innings.bowlingTeamId
                ) {
                    throw new ScoringError(
                        "Fielder must belong to the bowling team",
                        400,
                    );
                }
            }
        }

        // ----------------------------------------------------
        // EXTRAS AND TOTAL RUNS
        // ----------------------------------------------------

        const isLegal =
            input.extraType !== "WIDE" &&
            input.extraType !== "NO_BALL";

        const wideRuns =
            input.extraType === "WIDE"
                ? input.extraRuns + 1
                : 0;

        const noBallRuns =
            input.extraType === "NO_BALL"
                ? input.extraRuns + 1
                : 0;

        const byeRuns =
            input.extraType === "BYE"
                ? input.extraRuns
                : 0;

        const legByeRuns =
            input.extraType === "LEG_BYE"
                ? input.extraRuns
                : 0;

        const penaltyRuns =
            input.extraType === "PENALTY"
                ? input.extraRuns
                : 0;

        const extras =
            wideRuns +
            noBallRuns +
            byeRuns +
            legByeRuns +
            penaltyRuns;

        const totalRuns = input.batterRuns + extras;

        // ----------------------------------------------------
        // STRIKE ROTATION
        // ----------------------------------------------------

        let nextStrikerId = strikerId;
        let nextNonStrikerId = nonStrikerId;

        if (totalRuns % 2 === 1) {
            [nextStrikerId, nextNonStrikerId] = [
                nextNonStrikerId,
                nextStrikerId,
            ];
        }

        // Replace the dismissed batter.
        if (dismissedPlayerId) {
            if (dismissedPlayerId === nextStrikerId) {
                nextStrikerId = input.replacementBatterId!;
            } else {
                nextNonStrikerId = input.replacementBatterId!;
            }
        }

        // ----------------------------------------------------
        // OVER CALCULATION
        // ----------------------------------------------------

        const nextLegalBalls =
            innings.legalBalls + (isLegal ? 1 : 0);

        const overCompleted =
            isLegal && nextLegalBalls % 6 === 0;

        if (overCompleted) {
            [nextStrikerId, nextNonStrikerId] = [
                nextNonStrikerId,
                nextStrikerId,
            ];
        }

        const previousBalls = await tx.ball.count({
            where: {
                matchId: innings.matchId,
            },
        });

        const ballInOver =
            (innings.legalBalls % 6) + 1;

        const over =
            Math.floor(innings.legalBalls / 6);

        // ----------------------------------------------------
        // COMMENTARY
        // ----------------------------------------------------

        const commentary = buildCommentary({
            batterRuns: input.batterRuns,
            totalRuns,
            extraType: input.extraType,
            extraRuns: input.extraRuns,
            isWicket: input.isWicket,
            wicketType: input.wicketType,
            dismissedPlayerName: dismissedPlayerId
                ? dismissedPlayerId === strikerId
                    ? innings.striker?.name
                    : innings.nonStriker?.name
                : undefined,
        });

        // ----------------------------------------------------
        // CREATE BALL RECORD
        // ----------------------------------------------------

        const ball = await tx.ball.create({
            data: {
                matchId: innings.matchId,
                inningsId: innings.id,
                seq: previousBalls + 1,
                innings: innings.inningsNumber,
                over,
                ballInOver,
                isLegal,
                batterRuns: input.batterRuns,
                extras,
                totalRuns,
                isWicket: input.isWicket,
                extraType: input.extraType,
                wicketType: input.wicketType,
                wideRuns,
                noBallRuns,
                byeRuns,
                legByeRuns,
                penaltyRuns,
                strikerId,
                nonStrikerId,
                bowlerId,
                dismissedPlayerId,
                fielderId: input.fielderId,
                commentary,
            },
        });

        // ----------------------------------------------------
        // UPDATE INNINGS SCORE
        // ----------------------------------------------------

        const updatedInnings = await tx.innings.update({
            where: {
                id: innings.id,
            },
            data: {
                totalRuns: {
                    increment: totalRuns,
                },
                wickets: {
                    increment: input.isWicket ? 1 : 0,
                },
                legalBalls: nextLegalBalls,
                strikerId: nextStrikerId,
                nonStrikerId: nextNonStrikerId,
                currentBowlerId: bowlerId,
            },
            include: {
                battingTeam: true,
                bowlingTeam: true,
                striker: true,
                nonStriker: true,
                currentBowler: true,
            },
        });

        // ----------------------------------------------------
        // CHECK INNINGS COMPLETION
        // ----------------------------------------------------

        const allOut = updatedInnings.wickets >= 10;

        const matchFormat = innings.match.format;

        const maxOvers =
            matchFormat === "T20"
                ? 20
                : matchFormat === "ODI"
                    ? 50
                    : null;

        const oversFinished =
            maxOvers !== null &&
            updatedInnings.legalBalls >= maxOvers * 6;

        const targetReached =
            updatedInnings.target !== null &&
            updatedInnings.totalRuns >= updatedInnings.target;

        const inningsCompleted =
            allOut || oversFinished || targetReached;

        let finalInnings = updatedInnings;

        if (inningsCompleted) {
            finalInnings = await tx.innings.update({
                where: {
                    id: innings.id,
                },
                data: {
                    status: "COMPLETED",
                },
                include: {
                    battingTeam: true,
                    bowlingTeam: true,
                    striker: true,
                    nonStriker: true,
                    currentBowler: true,
                },
            });
        }

        const matchResult = inningsCompleted
            ? await recalculateMatchResult(tx, innings.matchId)
            : null;

        return {
            ball,
            innings: finalInnings,
            overCompleted,
            inningsCompleted,
            matchResult,
        };
    });

    // ========================================================
    // SOCKET.IO BROADCASTING
    // Runs only after the database transaction commits.
    // ========================================================

    emitToMatch(
        result.innings.matchId,
        "score:updated",
        {
            inningsId,
            ball: result.ball,
            innings: result.innings,
            overCompleted: result.overCompleted,
            inningsCompleted: result.inningsCompleted,
        },
    );

    if (result.ball.isWicket) {
        emitToMatch(
            result.innings.matchId,
            "wicket:fallen",
            {
                inningsId,
                ball: result.ball,
                innings: result.innings,
            },
        );
    }

    if (result.ball.batterRuns === 4) {
        emitToMatch(
            result.innings.matchId,
            "boundary:four",
            {
                inningsId,
                ball: result.ball,
            },
        );
    }

    if (result.ball.batterRuns === 6) {
        emitToMatch(
            result.innings.matchId,
            "boundary:six",
            {
                inningsId,
                ball: result.ball,
            },
        );
    }

    if (result.overCompleted) {
        emitToMatch(
            result.innings.matchId,
            "over:completed",
            {
                inningsId,
                innings: result.innings,
            },
        );
    }

    if (result.inningsCompleted) {
        emitToMatch(
            result.innings.matchId,
            "innings:completed",
            {
                inningsId,
                innings: result.innings,
            },
        );
    }

    scheduleBallCommentaryAfterCommit(
        result.innings.matchId,
        result.ball.id,
    );

    if (result.matchResult?.changed) {
        emitToMatch(result.innings.matchId, "match:result_updated", {
            matchId: result.innings.matchId,
            match: result.matchResult.match,
            result: result.matchResult.calculation,
        });

        if (result.matchResult.completedNow) {
            emitToMatch(result.innings.matchId, "match:completed", {
                matchId: result.innings.matchId,
                match: result.matchResult.match,
                result: result.matchResult.calculation,
            });
        }
    }

    if (result.ball.isWicket) {
        await notifyWicketAfterCommit(result.innings.matchId, result.ball);
    }

    if (result.matchResult?.changed) {
        await evaluatePredictionsAfterResult(result.innings.matchId);

        if (
            result.matchResult.match.status === "COMPLETED" &&
            result.matchResult.match.resultType
        ) {
            await notifyMatchResultAfterCommit(result.matchResult.match);
        }
    }

    return result;
}

// ============================================================
// GET SCORECARD
// ============================================================

export async function getScorecard(inningsId: string) {
    const innings = await prisma.innings.findUnique({
        where: {
            id: inningsId,
        },
        include: {
            battingTeam: true,
            bowlingTeam: true,
            striker: true,
            nonStriker: true,
            currentBowler: true,
            balls: {
                orderBy: {
                    seq: "asc",
                },
                include: {
                    striker: true,
                    bowler: true,
                    dismissedPlayer: true,
                    fielder: true,
                },
            },
        },
    });

    if (!innings) {
        throw new ScoringError("Innings not found", 404);
    }

    const playerMap = new Map<
        string,
        | NonNullable<(typeof innings.balls)[number]["striker"]>
        | NonNullable<(typeof innings.balls)[number]["bowler"]>
        | NonNullable<(typeof innings.balls)[number]["dismissedPlayer"]>
        | NonNullable<(typeof innings.balls)[number]["fielder"]>
        | NonNullable<typeof innings.striker>
        | NonNullable<typeof innings.nonStriker>
        | NonNullable<typeof innings.currentBowler>
    >();

    const addPlayer = (
        player:
            | (typeof innings.balls)[number]["striker"]
            | (typeof innings.balls)[number]["bowler"]
            | (typeof innings.balls)[number]["dismissedPlayer"]
            | (typeof innings.balls)[number]["fielder"]
            | typeof innings.striker
            | typeof innings.nonStriker
            | typeof innings.currentBowler,
    ) => {
        if (player) playerMap.set(player.id, player);
    };

    addPlayer(innings.striker);
    addPlayer(innings.nonStriker);
    addPlayer(innings.currentBowler);

    for (const ball of innings.balls) {
        addPlayer(ball.striker);
        addPlayer(ball.bowler);
        addPlayer(ball.dismissedPlayer);
        addPlayer(ball.fielder);
    }

    const batting = calculateBattingScorecard(innings.balls).map((row) => ({
        player: playerMap.get(row.playerId) ?? null,
        playerId: row.playerId,
        runs: row.runs,
        balls: row.balls,
        ballsFaced: row.ballsFaced,
        fours: row.fours,
        sixes: row.sixes,
        strikeRate: row.strikeRate,
        dismissed: row.dismissed,
        isNotOut: row.isNotOut,
        dismissal: row.dismissal
            ? {
                  wicketType: row.dismissal.wicketType,
                  bowler: row.dismissal.bowlerId
                      ? playerMap.get(row.dismissal.bowlerId) ?? null
                      : null,
                  fielder: row.dismissal.fielderId
                      ? playerMap.get(row.dismissal.fielderId) ?? null
                      : null,
                  ballId: row.dismissal.ballId,
              }
            : null,
    }));

    const bowling = calculateBowlingScorecard(innings.balls).map(
        (row) => ({
            player: playerMap.get(row.playerId) ?? null,
            playerId: row.playerId,
            runs: row.runsConceded,
            runsConceded: row.runsConceded,
            wickets: row.wickets,
            balls: row.legalBalls,
            legalBalls: row.legalBalls,
            overs: row.overs,
            maidens: row.maidens,
            economy: row.economy,
            average: row.average,
            strikeRate: row.strikeRate,
        }),
    );

    return {
        innings: {
            id: innings.id,
            inningsNumber: innings.inningsNumber,
            battingTeam: innings.battingTeam,
            bowlingTeam: innings.bowlingTeam,
            totalRuns: innings.totalRuns,
            wickets: innings.wickets,
            legalBalls: innings.legalBalls,
            overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
            runRate:
                innings.legalBalls > 0
                    ? roundTo((innings.totalRuns * 6) / innings.legalBalls)
                    : null,
            status: innings.status,
            target: innings.target,
        },

        batting,
        bowling,

        commentary: innings.balls.map((ball) => ({
            id: ball.id,
            over: `${ball.over}.${ball.ballInOver}`,
            text: ball.commentary,
            totalRuns: ball.totalRuns,
            isWicket: ball.isWicket,
        })),
    };
}

// ============================================================
// UNDO LATEST DELIVERY
// ============================================================

export async function undoLastBall(inningsId: string) {
    const result = await prisma.$transaction(async (tx) => {
        const inningsReference = await tx.innings.findUnique({
            where: { id: inningsId },
            select: { matchId: true },
        });

        if (!inningsReference) {
            throw new ScoringError("Innings not found", 404);
        }

        await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${inningsReference.matchId} FOR UPDATE`;

        const innings = await tx.innings.findUnique({
            where: {
                id: inningsId,
            },
        });

        if (!innings) {
            throw new ScoringError("Innings not found", 404);
        }

        const latestInnings = await tx.innings.findFirst({
            where: { matchId: innings.matchId },
            orderBy: { inningsNumber: "desc" },
            select: { id: true },
        });
        if (latestInnings?.id !== inningsId) {
            throw new ScoringError(
                "Cannot undo an innings after a later innings has started",
                409,
            );
        }

        const lastBall = await tx.ball.findFirst({
            where: {
                inningsId,
            },
            orderBy: {
                seq: "desc",
            },
        });

        if (!lastBall) {
            throw new ScoringError(
                "No delivery available to undo",
                404,
            );
        }

        await tx.ball.delete({
            where: {
                id: lastBall.id,
            },
        });

        const updated = await tx.innings.update({
            where: {
                id: inningsId,
            },
            data: {
                totalRuns: {
                    decrement: lastBall.totalRuns,
                },
                wickets: {
                    decrement: lastBall.isWicket ? 1 : 0,
                },
                legalBalls: {
                    decrement: lastBall.isLegal ? 1 : 0,
                },
                strikerId: lastBall.strikerId,
                nonStrikerId: lastBall.nonStrikerId,
                currentBowlerId: lastBall.bowlerId,
                status: "IN_PROGRESS",
                isDeclared: false,
            },
            include: {
                battingTeam: true,
                bowlingTeam: true,
                striker: true,
                nonStriker: true,
                currentBowler: true,
            },
        });

        const matchResult = await recalculateMatchResult(tx, innings.matchId);

        return {
            message: "Latest delivery undone successfully",
            innings: updated,
            undoneBall: lastBall,
            matchResult,
        };
    });

    // Broadcast the correction after successful commit.
    emitToMatch(
        result.innings.matchId,
        "score:corrected",
        {
            inningsId,
            innings: result.innings,
            undoneBall: result.undoneBall,
        },
    );

    if (result.matchResult.changed) {
        emitToMatch(result.innings.matchId, "match:result_updated", {
            matchId: result.innings.matchId,
            match: result.matchResult.match,
            result: result.matchResult.calculation,
        });

        if (result.matchResult.completedNow) {
            emitToMatch(result.innings.matchId, "match:completed", {
                matchId: result.innings.matchId,
                match: result.matchResult.match,
                result: result.matchResult.calculation,
            });
        }

        await evaluatePredictionsAfterResult(result.innings.matchId);

        if (
            result.matchResult.match.status === "COMPLETED" &&
            result.matchResult.match.resultType
        ) {
            await notifyMatchResultAfterCommit(result.matchResult.match);
        }
    }

    return result;
}
