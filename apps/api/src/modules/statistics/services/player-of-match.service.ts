import { prisma } from "../../../lib/prisma.js";
import { notifyPlayerOfMatchAfterCommit } from "../../engagement/engagement.hooks.js";
import { StatisticsError } from "../statistics.errors.js";
import type { AssignPlayerOfMatchInput } from "../statistics.types.js";

const playerOfMatchSelect = {
    id: true,
    name: true,
    fullName: true,
    country: true,
    role: true,
    image: true,
    team: {
        select: {
            id: true,
            name: true,
            shortName: true,
        },
    },
};

function playerBallReferences(playerId: string) {
    return [
        { strikerId: playerId },
        { nonStrikerId: playerId },
        { bowlerId: playerId },
        { dismissedPlayerId: playerId },
        { fielderId: playerId },
    ];
}

function playerInningsReferences(playerId: string) {
    return [
        { strikerId: playerId },
        { nonStrikerId: playerId },
        { currentBowlerId: playerId },
    ];
}

export async function assignPlayerOfMatch(
    matchId: string,
    input: AssignPlayerOfMatchInput,
) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
    });

    if (!match) {
        throw new StatisticsError("Match not found", 404, "MATCH_NOT_FOUND");
    }

    const playerId = input.playerId;

    if (playerId !== null) {
        const [player, ballCount, inningsCount] = await Promise.all([
            prisma.player.findUnique({
                where: { id: playerId },
                select: { id: true },
            }),
            prisma.ball.count({
                where: {
                    matchId,
                    OR: playerBallReferences(playerId),
                },
            }),
            prisma.innings.count({
                where: {
                    matchId,
                    OR: playerInningsReferences(playerId),
                },
            }),
        ]);

        if (!player) {
            throw new StatisticsError(
                "Player not found",
                404,
                "PLAYER_NOT_FOUND",
            );
        }

        if (ballCount === 0 && inningsCount === 0) {
            throw new StatisticsError(
                "Player did not participate in this match",
                400,
                "PLAYER_NOT_IN_MATCH",
            );
        }
    }

    const updatedMatch = await prisma.match.update({
        where: { id: matchId },
        data: { playerOfMatchId: playerId },
        include: {
            teamARecord: true,
            teamBRecord: true,
            winnerTeam: true,
            playerOfMatch: {
                select: playerOfMatchSelect,
            },
        },
    });

    const player = updatedMatch.playerOfMatch;

    if (player) {
        await notifyPlayerOfMatchAfterCommit(matchId, {
            id: player.id,
            name: player.name,
        });
    }

    return {
        match: updatedMatch,
        playerOfMatch: player ?? null,
    };
}
