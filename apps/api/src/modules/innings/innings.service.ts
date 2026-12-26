import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { emitToMatch } from "../../realtime/socket.js";
import type { CreateInningsInput } from "./innings.types.js";
import { recalculateMatchResult } from "../matches/match-result.service.js";
import { followOnLeadThreshold } from "../matches/match-result.calculator.js";
import {
    evaluatePredictionsAfterResult,
    notifyInningsStartedAfterCommit,
    notifyMatchResultAfterCommit,
    notifyMatchStartedAfterCommit,
} from "../engagement/engagement.hooks.js";

export class InningsServiceError extends Error {
    constructor(
        message: string,
        public statusCode: number,
    ) {
        super(message);
        this.name = "InningsServiceError";
    }
}

const inningsInclude = {
    battingTeam: true,
    bowlingTeam: true,
    striker: true,
    nonStriker: true,
    currentBowler: true,
} satisfies Prisma.InningsInclude;

async function createInningsRecord(
    input: CreateInningsInput,
    followOn = false,
) {
    const { innings, startedMatch } = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${input.matchId} FOR UPDATE`;

        const match = await tx.match.findUnique({
            where: { id: input.matchId },
            include: {
                innings: {
                    orderBy: { inningsNumber: "asc" },
                },
            },
        });

        if (!match) {
            throw new InningsServiceError("Match not found", 404);
        }

        if (match.status === "COMPLETED") {
            throw new InningsServiceError(
                "Cannot create innings for a completed match",
                409,
            );
        }

        if (!match.teamAId || !match.teamBId) {
            throw new InningsServiceError(
                "Both teams must be linked to the match before creating innings",
                409,
            );
        }

        const maxInnings = match.format === "TEST" ? 4 : 2;
        const inningsNumber = match.innings.length + 1;

        if (inningsNumber > maxInnings) {
            throw new InningsServiceError(
                `This match format allows a maximum of ${maxInnings} innings`,
                409,
            );
        }

        const validMatchTeams = [match.teamAId, match.teamBId];

        if (!validMatchTeams.includes(input.battingTeamId) || !validMatchTeams.includes(input.bowlingTeamId)) {
            throw new InningsServiceError(
                "Selected teams must belong to this match",
                400,
            );
        }

        if (inningsNumber === 1) {
            if (input.battingTeamId === input.bowlingTeamId || !validMatchTeams.includes(input.battingTeamId)) {
                throw new InningsServiceError(
                    "Invalid opening innings teams",
                    400,
                );
            }
        } else {
            if (match.innings.length === 0) {
                throw new InningsServiceError(
                    "Previous innings information is missing",
                    409,
                );
            }

            if (match.innings.some((previous) => previous.status !== "COMPLETED")) {
                throw new InningsServiceError(
                    "The previous innings must be completed first",
                    409,
                );
            }

            const firstInnings = match.innings[0]!;
            const secondInnings = match.innings[1];
            const thirdInnings = match.innings[2];
            let expectedBattingTeamId: string;

            if (match.format !== "TEST") {
                expectedBattingTeamId = firstInnings.bowlingTeamId;
            } else if (inningsNumber === 2) {
                expectedBattingTeamId = firstInnings.bowlingTeamId;
            } else if (inningsNumber === 3) {
                if (followOn) {
                    if (!secondInnings) {
                        throw new InningsServiceError(
                            "A follow-on is only available after the second innings",
                            409,
                        );
                    }
                    const requiredLead = followOnLeadThreshold(match.testDays);
                    const lead = secondInnings.totalRuns - firstInnings.totalRuns;
                    if (lead < requiredLead) {
                        throw new InningsServiceError(
                            `The lead of ${lead} runs does not meet the ${requiredLead}-run follow-on requirement`,
                            409,
                        );
                    }
                    expectedBattingTeamId = secondInnings.battingTeamId;
                } else {
                    expectedBattingTeamId = firstInnings.battingTeamId;
                }
            } else {
                if (!secondInnings || !thirdInnings || followOn) {
                    throw new InningsServiceError(
                        "Invalid fourth-innings sequence",
                        409,
                    );
                }
                expectedBattingTeamId =
                    thirdInnings.battingTeamId === secondInnings.battingTeamId
                        ? firstInnings.battingTeamId
                        : secondInnings.battingTeamId;
            }

            const expectedBowlingTeamId =
                expectedBattingTeamId === match.teamAId
                    ? match.teamBId
                    : match.teamAId;

            if (
                input.battingTeamId !== expectedBattingTeamId ||
                input.bowlingTeamId !== expectedBowlingTeamId
            ) {
                throw new InningsServiceError(
                    "Selected teams do not match the required innings sequence",
                    400,
                );
            }

            if (followOn && (match.format !== "TEST" || inningsNumber !== 3)) {
                throw new InningsServiceError(
                    "A follow-on can only be applied to the third Test innings",
                    409,
                );
            }
        }

        const playerIds = [
            input.strikerId,
            input.nonStrikerId,
            input.currentBowlerId,
        ];

        const players = await tx.player.findMany({
            where: {
                id: { in: playerIds },
            },
            select: {
                id: true,
                teamId: true,
            },
        });

        if (players.length !== 3) {
            throw new InningsServiceError(
                "One or more selected players do not exist",
                404,
            );
        }

        const playerMap = new Map(players.map((player) => [player.id, player]));

        const striker = playerMap.get(input.strikerId);
        const nonStriker = playerMap.get(input.nonStrikerId);
        const bowler = playerMap.get(input.currentBowlerId);

        if (striker?.teamId !== input.battingTeamId || nonStriker?.teamId !== input.battingTeamId) {
            throw new InningsServiceError(
                "Opening batters must belong to the batting team",
                400,
            );
        }

        if (bowler?.teamId !== input.bowlingTeamId) {
            throw new InningsServiceError(
                "Opening bowler must belong to the bowling team",
                400,
            );
        }

        const innings = await tx.innings.create({
            data: {
                matchId: match.id,
                inningsNumber,
                battingTeamId: input.battingTeamId,
                bowlingTeamId: input.bowlingTeamId,
                target: match.format === "TEST"
                    ? inningsNumber === 4
                        ? Math.max(
                            1,
                            match.innings
                                .filter((previous) => previous.battingTeamId === input.bowlingTeamId)
                                .reduce((total, previous) => total + previous.totalRuns, 0) -
                                match.innings
                                    .filter((previous) => previous.battingTeamId === input.battingTeamId)
                                    .reduce((total, previous) => total + previous.totalRuns, 0) +
                                1,
                        )
                        : null
                    : inningsNumber === 2
                        ? (match.innings[0]?.totalRuns ?? 0) + 1
                        : null,
                strikerId: input.strikerId,
                nonStrikerId: input.nonStrikerId,
                currentBowlerId: input.currentBowlerId,
            },
            include: inningsInclude,
        });

        const startedMatch = match.status === "SCHEDULED";

        if (startedMatch) {
            await tx.match.update({
                where: { id: match.id },
                data: { status: "LIVE" },
            });
        }

        return { innings, startedMatch };
    });

    emitToMatch(innings.matchId, "innings:started", {
        inningsId: innings.id,
        innings,
    });

    await notifyInningsStartedAfterCommit({
        id: innings.id,
        matchId: innings.matchId,
        inningsNumber: innings.inningsNumber,
    });

    if (startedMatch) {
        await notifyMatchStartedAfterCommit(innings.matchId);
    }

    return innings;
}

export async function createInnings(input: CreateInningsInput) {
    return createInningsRecord(input);
}

export async function applyFollowOn(
    matchId: string,
    players: Omit<CreateInningsInput, "matchId" | "battingTeamId" | "bowlingTeamId">,
) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
            innings: { orderBy: { inningsNumber: "asc" } },
        },
    });

    if (!match) {
        throw new InningsServiceError("Match not found", 404);
    }
    if (!match.teamAId || !match.teamBId) {
        throw new InningsServiceError("Both teams must be linked to the match before applying a follow-on", 409);
    }

    if (match.format !== "TEST" || match.innings.length !== 2) {
        throw new InningsServiceError(
            "A follow-on can only be applied after the second innings of a Test match",
            409,
        );
    }

    const secondInnings = match.innings[1]!;
    const firstInnings = match.innings[0]!;
    const innings = await createInningsRecord({
        matchId,
        battingTeamId: secondInnings.battingTeamId,
        bowlingTeamId: firstInnings.battingTeamId,
        ...players,
    }, true);
    const currentFirst = await prisma.innings.findUnique({
        where: { matchId_inningsNumber: { matchId, inningsNumber: 1 } },
        select: { totalRuns: true },
    });
    const currentSecond = await prisma.innings.findUnique({
        where: { matchId_inningsNumber: { matchId, inningsNumber: 2 } },
        select: { totalRuns: true },
    });

    emitToMatch(matchId, "innings:follow_on", {
        matchId,
        innings,
        leadRuns: (currentSecond?.totalRuns ?? secondInnings.totalRuns) -
            (currentFirst?.totalRuns ?? firstInnings.totalRuns),
    });

    return innings;
}

export async function declareInnings(inningsId: string) {
    const { innings, matchResult } = await prisma.$transaction(async (tx) => {
        const reference = await tx.innings.findUnique({
            where: { id: inningsId },
            select: { matchId: true },
        });

        if (!reference) {
            throw new InningsServiceError("Innings not found", 404);
        }

        await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${reference.matchId} FOR UPDATE`;

        const current = await tx.innings.findUnique({
            where: { id: inningsId },
            include: { match: true },
        });

        if (!current) {
            throw new InningsServiceError("Innings not found", 404);
        }
        if (current.match.status === "COMPLETED") {
            throw new InningsServiceError("Cannot declare innings in a completed match", 409);
        }
        if (current.match.format !== "TEST") {
            throw new InningsServiceError("Only Test innings can be declared", 409);
        }
        if (current.status !== "IN_PROGRESS") {
            throw new InningsServiceError("Only an in-progress innings can be declared", 409);
        }

        const innings = await tx.innings.update({
            where: { id: inningsId },
            data: { isDeclared: true, status: "COMPLETED" },
            include: inningsInclude,
        });
        const matchResult = await recalculateMatchResult(tx, innings.matchId);
        return { innings, matchResult };
    });

    emitToMatch(innings.matchId, "innings:declared", {
        matchId: innings.matchId,
        innings,
    });

    if (matchResult.changed) {
        emitToMatch(innings.matchId, "match:result_updated", {
            matchId: innings.matchId,
            match: matchResult.match,
            result: matchResult.calculation,
        });
        if (matchResult.completedNow) {
            emitToMatch(innings.matchId, "match:completed", {
                matchId: innings.matchId,
                match: matchResult.match,
                result: matchResult.calculation,
            });
        }

        await evaluatePredictionsAfterResult(innings.matchId);

        if (
            matchResult.match.status === "COMPLETED" &&
            matchResult.match.resultType
        ) {
            await notifyMatchResultAfterCommit(matchResult.match);
        }
    }

    return innings;
}

export async function getInningsById(id: string) {
    const innings = await prisma.innings.findUnique({
        where: { id },
        include: {
            ...inningsInclude,
            balls: {
                orderBy: { seq: "asc" },
            },
        },
    });

    if (!innings) {
        throw new InningsServiceError("Innings not found", 404);
    }

    return innings;
}

export async function getInningsByMatchId(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
    });

    if (!match) {
        throw new InningsServiceError("Match not found", 404);
    }

    return prisma.innings.findMany({
        where: { matchId },
        orderBy: { inningsNumber: "asc" },
        include: inningsInclude,
    });
}