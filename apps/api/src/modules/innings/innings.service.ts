import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { emitToMatch } from "../../realtime/socket.js";
import type { CreateInningsInput } from "./innings.types.js";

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

export async function createInnings(input: CreateInningsInput) {
    const innings = await prisma.$transaction(async (tx) => {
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
            const firstInnings = match.innings[0];

            if (!firstInnings) {
                throw new InningsServiceError(
                    "Previous innings information is missing",
                    409,
                );
            }

            const expectedBattingTeamId = inningsNumber % 2 === 0 ? firstInnings.bowlingTeamId : firstInnings.battingTeamId;

            const expectedBowlingTeamId = inningsNumber % 2 === 0 ? firstInnings.battingTeamId : firstInnings.bowlingTeamId;

            if (input.battingTeamId !== expectedBattingTeamId || input.bowlingTeamId !== expectedBowlingTeamId) {
                throw new InningsServiceError(
                    "Teams must alternate batting and bowling between innings",
                    400,
                );
            }

            if (match.innings.some((innings) => innings.status !== "COMPLETED",)) {
                throw new InningsServiceError(
                    "The previous innings must be completed first",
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
                strikerId: input.strikerId,
                nonStrikerId: input.nonStrikerId,
                currentBowlerId: input.currentBowlerId,
            },
            include: inningsInclude,
        });

        if (match.status === "SCHEDULED") {
            await tx.match.update({
                where: { id: match.id },
                data: { status: "LIVE" },
            });
        }

        return innings;
    });

    emitToMatch(innings.matchId, "innings:started", {
        inningsId: innings.id,
        innings,
    });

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