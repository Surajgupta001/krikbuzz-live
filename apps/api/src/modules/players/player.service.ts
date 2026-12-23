
import { prisma } from "../../lib/prisma.js";

import type { CreatePlayerInput, ListPlayersInput, UpdatePlayerInput } from "./player.types.js";

async function ensureTeamExists(teamId?: string | null) {
    if (!teamId) return;

    const team = await prisma.team.findUnique({
        where: { id: teamId },
        select: { id: true },
    });

    if (!team) throw new Error("Team not found.");
}

export async function createPlayer(input: CreatePlayerInput) {
    await ensureTeamExists(input.teamId);

    return prisma.player.create({
        data: input,
        include: { team: true },
    });
}

export async function getPlayers(input: ListPlayersInput) {
    const { page, limit, search, country, role, teamId } = input;

    const where = {
        ...(search ? {
            OR: [
                { name: { contains: search, mode: "insensitive" as const } },
                { fullName: { contains: search, mode: "insensitive" as const } },
            ],
        } : {}), ...(country
            ? { country: { equals: country, mode: "insensitive" as const } }
            : {}),
        ...(role ? { role } : {}),
        ...(teamId ? { teamId } : {}),
    };

    const [players, total] = await prisma.$transaction([
        prisma.player.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { name: "asc" },
            include: { team: true },
        }),
        prisma.player.count({ where }),
    ]);

    return {
        data: players,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

export async function getPlayerById(id: string) {
    const player = await prisma.player.findUnique({
        where: { id },
        include: { team: true },
    });

    if (!player) throw new Error("Player not found.");

    return player;
}

export async function updatePlayer(id: string, input: UpdatePlayerInput) {
    const existing = await prisma.player.findUnique({ where: { id } });
    if (!existing) throw new Error("Player not found.");

    if (input.teamId !== undefined) {
        await ensureTeamExists(input.teamId);
    }

    return prisma.player.update({
        where: { id },
        data: input,
        include: { team: true },
    });
}

export async function deletePlayer(id: string) {
    const existing = await prisma.player.findUnique({ where: { id } });
    if (!existing) throw new Error("Player not found.");

    await prisma.player.delete({ where: { id } });

    return { message: "Player deleted successfully." };
}

export async function assignPlayerToTeam(playerId: string, teamId: string | null) {
    const player = await prisma.player.findUnique({
        where: { id: playerId },
    });

    if (!player) throw new Error("Player not found.");

    await ensureTeamExists(teamId);

    return prisma.player.update({
        where: { id: playerId },
        data: { teamId },
        include: { team: true },
    });
}
