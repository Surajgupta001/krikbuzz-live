
import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { notifyMatchStartedAfterCommit } from "../engagement/engagement.hooks.js";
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

async function getValidatedTeams(
    teamAId: string,
    teamBId: string,
    db: Pick<Prisma.TransactionClient, "team"> = prisma,
) {
    if (teamAId === teamBId) {
        throw new MatchServiceError(
            "Team A and Team B must be different",
            400,
            "SAME_TEAMS",
        );
    }

    const teamA = await db.team.findUnique({
        where: { id: teamAId },
    });
    const teamB = await db.team.findUnique({
        where: { id: teamBId },
    });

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
            testDays: input.testDays ?? 5,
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
            playerOfMatch: {
                select: {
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
                },
            },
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
    let startedMatch = false;

    const match = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Match" WHERE "id" = ${id} FOR UPDATE`;

        const existingMatch = await tx.match.findUnique({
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

        if (existingMatch.status === "COMPLETED") {
            throw new MatchServiceError(
                "Completed matches cannot be changed",
                409,
                "MATCH_ALREADY_COMPLETED",
            );
        }

        if (input.status === "COMPLETED") {
            throw new MatchServiceError(
                "Use a match result action to complete the match",
                409,
                "MATCH_RESULT_REQUIRED",
            );
        }
        if (
            input.status === "SCHEDULED" &&
            existingMatch._count.innings > 0
        ) {
            throw new MatchServiceError(
                "A match cannot be rescheduled after innings have started",
                409,
                "MATCH_INNINGS_ALREADY_STARTED",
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
            if (
                existingMatch._count.innings > 0 &&
                input.format !== existingMatch.format
            ) {
                throw new MatchServiceError(
                    "Match format cannot be changed after innings have started",
                    409,
                    "MATCH_INNINGS_ALREADY_STARTED",
                );
            }
            updateData.format = input.format;
        }

        if (input.testDays !== undefined) {
            const resultingFormat = input.format ?? existingMatch.format;
            if (resultingFormat !== "TEST") {
                throw new MatchServiceError(
                    "Test duration can only be changed for Test matches",
                    400,
                    "INVALID_TEST_DURATION",
                );
            }

            if (
                existingMatch._count.innings > 0 &&
                input.testDays !== existingMatch.testDays
            ) {
                throw new MatchServiceError(
                    "Test duration cannot be changed after innings have started",
                    409,
                    "MATCH_INNINGS_ALREADY_STARTED",
                );
            }

            updateData.testDays = input.testDays;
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
                tx,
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

        startedMatch =
            existingMatch.status === "SCHEDULED" &&
            input.status === "LIVE";

        return tx.match.update({
            where: { id },
            data: updateData,
            include: matchRelations,
        });
    });

    if (startedMatch) {
        await notifyMatchStartedAfterCommit(id);
    }

    return match;
}
