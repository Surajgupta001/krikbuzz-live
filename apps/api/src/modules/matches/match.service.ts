
import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type {CreateMatchInput, UpdateMatchInput, ListMatchesQuery } from "./match.types.js";

class MatchServiceError extends Error {
    statusCode: number;
    code: string;

    constructor(
        message: string,
        statusCode: number,
        code: string,
    ) {
        super(message);
        this.name = "MatchServiceError";
        this.statusCode = statusCode;
        this.code = code;
    }
}

const matchRelations = {
    teamARecord: true,
    teamBRecord: true,
} satisfies Prisma.MatchInclude;

async function getValidatedTeams(teamAId: string, teamBId: string) {
    if (teamAId === teamBId) {
        throw new MatchServiceError(
            "Team A and Team B must be different",
            400,
            "SAME_TEAMS",
        );
    }

    const [teamA, teamB] = await Promise.all([
        prisma.team.findUnique({
            where: { id: teamAId },
        }),
        prisma.team.findUnique({
            where: { id: teamBId },
        }),
    ]);

    if (!teamA) {
        throw new MatchServiceError(
            "Team A not found",
            404,
            "TEAM_A_NOT_FOUND",
        );
    }

    if (!teamB) {
        throw new MatchServiceError(
            "Team B not found",
            404,
            "TEAM_B_NOT_FOUND",
        );
    }

    return { teamA, teamB };
}

/**
 * Create a match using existing Team records.
 */
export async function createMatch(input: CreateMatchInput) {
    const { teamA, teamB } = await getValidatedTeams(
        input.teamAId,
        input.teamBId,
    );

    return prisma.match.create({
        data: {
            title: input.title,

            teamA: teamA.name,
            teamB: teamB.name,

            teamAId: teamA.id,
            teamBId: teamB.id,

            venue: input.venue,
            format: input.format,
            scheduledAt: input.scheduledAt,
        },
        include: matchRelations,
    });
}

/**
 * Get paginated matches.
 */
export async function getMatches(query: ListMatchesQuery) {
    const { page, limit, status } = query;

    const where: Prisma.MatchWhereInput = {
        ...(status ? { status } : {}),
    };

    const skip = (page - 1) * limit;

    const [matches, total] = await prisma.$transaction([
        prisma.match.findMany({
            where,
            skip,
            take: limit,
            include: matchRelations,
            orderBy: [
                { scheduledAt: "asc" },
                { createdAt: "desc" },
            ],
        }),

        prisma.match.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
        data: matches,
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
        },
    };
}

/**
 * Get match details.
 */
export async function getMatchById(id: string) {
    return prisma.match.findUnique({
        where: { id },
        include: {
            ...matchRelations,
            innings: {
                orderBy: {
                    inningsNumber: "asc",
                },
                include: {
                    battingTeam: true,
                    bowlingTeam: true,
                    striker: true,
                    nonStriker: true,
                    currentBowler: true,
                },
            },
        },
    });
}

/**
 * Update match information.
 * Team assignments cannot be changed after innings creation.
 */
export async function updateMatch(
    id: string,
    input: UpdateMatchInput,
) {
    const existingMatch = await prisma.match.findUnique({
        where: { id },
        include: {
            _count: {
                select: {
                    innings: true,
                },
            },
        },
    });

    if (!existingMatch) {
        throw new MatchServiceError(
            "Match not found",
            404,
            "MATCH_NOT_FOUND",
        );
    }

    const updateData: Prisma.MatchUpdateInput = {};

    if (input.title !== undefined) {
        updateData.title = input.title;
    }

    if (input.venue !== undefined) {
        updateData.venue = input.venue;
    }

    if (input.scheduledAt !== undefined) {
        updateData.scheduledAt = input.scheduledAt;
    }

    if (input.status !== undefined) {
        updateData.status = input.status;
    }

    if (input.format !== undefined) {
        updateData.format = input.format;
    }

    if (
        input.teamAId !== undefined &&
        input.teamBId !== undefined
    ) {
        if (existingMatch._count.innings > 0) {
            throw new MatchServiceError(
                "Teams cannot be changed after innings have been created",
                409,
                "MATCH_INNINGS_ALREADY_STARTED",
            );
        }

        const { teamA, teamB } = await getValidatedTeams(
            input.teamAId,
            input.teamBId,
        );

        updateData.teamA = teamA.name;
        updateData.teamB = teamB.name;

        updateData.teamARecord = {
            connect: { id: teamA.id },
        };

        updateData.teamBRecord = {
            connect: { id: teamB.id },
        };
    }

    return prisma.match.update({
        where: { id },
        data: updateData,
        include: matchRelations,
    });
}
