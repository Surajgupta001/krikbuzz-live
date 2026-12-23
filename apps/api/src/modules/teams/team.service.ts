
import { prisma } from "../../lib/prisma.js";
import type { CreateTeamInput, ListTeamsInput, UpdateTeamInput } from "./team.types.js";

export async function createTeam(input: CreateTeamInput) {
    const existing = await prisma.team.findFirst({
        where: {
            OR: [
                { name: { equals: input.name, mode: "insensitive" } },
                { shortName: { equals: input.shortName, mode: "insensitive" } },
            ],
        },
    });

    if (existing) {
        throw new Error("A team with this name or short name already exists.");
    }

    return prisma.team.create({
        data: input,
    });
}

export async function getTeams(input: ListTeamsInput) {
    const { page, limit, search, country } = input;

    const where = {
        ...(search ? {
            OR: [
                { name: { contains: search, mode: "insensitive" as const } },
                { shortName: { contains: search, mode: "insensitive" as const } },
            ],
        } : {}),
        ...(country
            ? { country: { equals: country, mode: "insensitive" as const } }
            : {}),
    };

    const [teams, total] = await prisma.$transaction([
        prisma.team.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { name: "asc" },
            include: {
                _count: { select: { players: true } },
            },
        }),
        prisma.team.count({ where }),
    ]);

    return {
        data: teams,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

export async function getTeamById(id: string) {
    const team = await prisma.team.findUnique({
        where: { id },
        include: {
            _count: { select: { players: true } },
        },
    });

    if (!team) throw new Error("Team not found.");

    return team;
}

export async function updateTeam(id: string, input: UpdateTeamInput) {
    const team = await prisma.team.findUnique({ where: { id } });
    if (!team) throw new Error("Team not found.");

    if (input.name || input.shortName) {
        const duplicate = await prisma.team.findFirst({
            where: {
                id: { not: id },
                OR: [
                    ...(input.name
                        ? [{ name: { equals: input.name, mode: "insensitive" as const } }]
                        : []),
                    ...(input.shortName
                        ? [{ shortName: { equals: input.shortName, mode: "insensitive" as const } }]
                        : []),
                ],
            },
        });

        if (duplicate) {
            throw new Error("Another team already uses this name or short name.");
        }
    }

    return prisma.team.update({
        where: { id },
        data: input,
    });
}

export async function deleteTeam(id: string) {
    const team = await prisma.team.findUnique({ where: { id } });
    if (!team) throw new Error("Team not found.");

    // Player.teamId becomes null because the Prisma relation uses SetNull.
    await prisma.team.delete({ where: { id } });

    return { message: "Team deleted successfully." };
}

export async function getTeamPlayers(id: string, page = 1, limit = 20) {
    const team = await prisma.team.findUnique({ where: { id } });
    if (!team) throw new Error("Team not found.");

    const [players, total] = await prisma.$transaction([
        prisma.player.findMany({
            where: { teamId: id },
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { name: "asc" },
        }),
        prisma.player.count({ where: { teamId: id } }),
    ]);

    return {
        team,
        players,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}
