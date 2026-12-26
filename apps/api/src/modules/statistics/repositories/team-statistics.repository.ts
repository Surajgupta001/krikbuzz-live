import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { StatisticsError } from "../statistics.errors.js";

export const teamProfileSelect = {
    id: true,
    name: true,
    shortName: true,
    country: true,
    logo: true,
    createdAt: true,
} satisfies Prisma.TeamSelect;

const teamCompletedMatchSelect = {
    id: true,
    title: true,
    teamA: true,
    teamB: true,
    teamAId: true,
    teamBId: true,
    venue: true,
    format: true,
    status: true,
    resultType: true,
    resultSummary: true,
    winnerTeamId: true,
    playerOfMatchId: true,
    scheduledAt: true,
    completedAt: true,
    createdAt: true,
    innings: {
        orderBy: { inningsNumber: "asc" },
        select: {
            id: true,
            inningsNumber: true,
            battingTeamId: true,
            bowlingTeamId: true,
            totalRuns: true,
            wickets: true,
            legalBalls: true,
            target: true,
            status: true,
            isDeclared: true,
        },
    },
} satisfies Prisma.MatchSelect;

const teamHistoryMatchSelect = {
    id: true,
    title: true,
    teamA: true,
    teamB: true,
    teamAId: true,
    teamBId: true,
    venue: true,
    format: true,
    testDays: true,
    status: true,
    resultType: true,
    resultSummary: true,
    winnerTeamId: true,
    playerOfMatchId: true,
    scheduledAt: true,
    completedAt: true,
    createdAt: true,
    teamARecord: {
        select: { id: true, name: true, shortName: true },
    },
    teamBRecord: {
        select: { id: true, name: true, shortName: true },
    },
    innings: {
        orderBy: { inningsNumber: "asc" },
        select: {
            id: true,
            inningsNumber: true,
            battingTeamId: true,
            bowlingTeamId: true,
            totalRuns: true,
            wickets: true,
            legalBalls: true,
            target: true,
            status: true,
        },
    },
} satisfies Prisma.MatchSelect;

export type TeamProfile = Prisma.TeamGetPayload<{
    select: typeof teamProfileSelect;
}>;

export type TeamCompletedMatch = Prisma.MatchGetPayload<{
    select: typeof teamCompletedMatchSelect;
}>;

export type TeamHistoryMatch = Prisma.MatchGetPayload<{
    select: typeof teamHistoryMatchSelect;
}>;

export interface TeamMatchHistoryPage {
    matches: TeamHistoryMatch[];
    total: number;
}

export async function findTeamProfile(
    teamId: string,
): Promise<TeamProfile | null> {
    return prisma.team.findUnique({
        where: { id: teamId },
        select: teamProfileSelect,
    });
}

export async function requireTeamProfile(
    teamId: string,
): Promise<TeamProfile> {
    const team = await findTeamProfile(teamId);
    if (!team) {
        throw new StatisticsError("Team not found", 404, "TEAM_NOT_FOUND");
    }
    return team;
}

export async function findCompletedMatchesForTeam(
    teamId: string,
): Promise<TeamCompletedMatch[]> {
    return prisma.match.findMany({
        where: {
            AND: [
                { OR: [{ teamAId: teamId }, { teamBId: teamId }] },
                { status: "COMPLETED" },
                { resultType: { not: null } },
            ],
        },
        select: teamCompletedMatchSelect,
        orderBy: [
            { completedAt: { sort: "desc", nulls: "last" } },
            { scheduledAt: { sort: "desc", nulls: "last" } },
            { createdAt: "desc" },
            { id: "asc" },
        ],
    });
}

export async function findTeamMatchHistoryPage(
    teamId: string,
    options: {
        format?: string;
        status?: "SCHEDULED" | "LIVE" | "COMPLETED";
        page: number;
        limit: number;
    },
): Promise<TeamMatchHistoryPage> {
    const where: Prisma.MatchWhereInput = {
        AND: [
            { OR: [{ teamAId: teamId }, { teamBId: teamId }] },
            ...(options.format ? [{ format: options.format }] : []),
            ...(options.status ? [{ status: options.status }] : []),
        ],
    };

    const [total, matches] = await prisma.$transaction([
        prisma.match.count({ where }),
        prisma.match.findMany({
            where,
            select: teamHistoryMatchSelect,
            orderBy: [
                { completedAt: { sort: "desc", nulls: "last" } },
                { scheduledAt: { sort: "desc", nulls: "last" } },
                { createdAt: "desc" },
                { id: "asc" },
            ],
            skip: (options.page - 1) * options.limit,
            take: options.limit,
        }),
    ]);

    return { matches, total };
}
