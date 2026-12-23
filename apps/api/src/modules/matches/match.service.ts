
import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

import type {
    CreateMatchInput,
    UpdateMatchInput,
    ListMatchesQuery,
} from "./match.types.js";

export async function createMatch(input: CreateMatchInput) {
    return prisma.match.create({
        data: {
            title: input.title,
            teamA: input.teamA,
            teamB: input.teamB,
            venue: input.venue,
            format: input.format,
            scheduledAt: input.scheduledAt,
        },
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

export async function getMatchById(id: string) {
    return prisma.match.findUnique({
        where: { id },
    });
}

export async function updateMatch(
    id: string,
    input: UpdateMatchInput
) {
    return prisma.match.update({
        where: { id },
        data: input,
    });
}
