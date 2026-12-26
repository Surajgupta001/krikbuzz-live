import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { StatisticsError } from "../statistics.errors.js";

export const playerProfileSelect = {
    id: true,
    name: true,
    fullName: true,
    country: true,
    dateOfBirth: true,
    role: true,
    battingStyle: true,
    bowlingStyle: true,
    image: true,
    teamId: true,
    team: {
        select: {
            id: true,
            name: true,
            shortName: true,
            country: true,
            logo: true,
        },
    },
} satisfies Prisma.PlayerSelect;

export const playerMatchInfoSelect = {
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
} satisfies Prisma.MatchSelect;

const playerBallCoreSelect = {
    id: true,
    matchId: true,
    inningsId: true,
    innings: true,
    seq: true,
    over: true,
    ballInOver: true,
    strikerId: true,
    nonStrikerId: true,
    bowlerId: true,
    batterRuns: true,
    extras: true,
    totalRuns: true,
    extraType: true,
    wideRuns: true,
    noBallRuns: true,
    byeRuns: true,
    legByeRuns: true,
    penaltyRuns: true,
    isLegal: true,
    isWicket: true,
    wicketType: true,
    dismissedPlayerId: true,
    fielderId: true,
} satisfies Prisma.BallSelect;

const playerDatasetBallSelect = {
    ...playerBallCoreSelect,
    commentary: true,
    match: {
        select: playerMatchInfoSelect,
    },
} satisfies Prisma.BallSelect;

const playerInningsParticipationSelect = {
    id: true,
    matchId: true,
    inningsNumber: true,
    status: true,
    strikerId: true,
    nonStrikerId: true,
    currentBowlerId: true,
    match: {
        select: playerMatchInfoSelect,
    },
} satisfies Prisma.InningsSelect;

export type PlayerProfile = Prisma.PlayerGetPayload<{
    select: typeof playerProfileSelect;
}>;

export type PlayerMatchInfo = Prisma.MatchGetPayload<{
    select: typeof playerMatchInfoSelect;
}>;

export type PlayerCoreBall = Prisma.BallGetPayload<{
    select: typeof playerBallCoreSelect;
}>;

export type PlayerDatasetBall = Prisma.BallGetPayload<{
    select: typeof playerDatasetBallSelect;
}>;

export type PlayerInningsParticipation = Prisma.InningsGetPayload<{
    select: typeof playerInningsParticipationSelect;
}>;

export interface PlayerStatisticsDataset {
    player: PlayerProfile;
    balls: PlayerDatasetBall[];
    innings: PlayerInningsParticipation[];
    awardMatches: PlayerMatchInfo[];
}

export interface PlayerMatchHistoryPage {
    matches: PlayerMatchInfo[];
    balls: PlayerCoreBall[];
    total: number;
}

export function playerBallReferences(playerId: string): Prisma.BallWhereInput[] {
    return [
        { strikerId: playerId },
        { nonStrikerId: playerId },
        { bowlerId: playerId },
        { dismissedPlayerId: playerId },
        { fielderId: playerId },
    ];
}

export function playerInningsReferences(
    playerId: string,
): Prisma.InningsWhereInput[] {
    return [
        { strikerId: playerId },
        { nonStrikerId: playerId },
        { currentBowlerId: playerId },
    ];
}

export function getParticipationMatchIds(
    dataset: PlayerStatisticsDataset,
    format?: string,
): Set<string> {
    const normalizedFormat = format?.toUpperCase();
    const matchIds = new Set<string>();

    for (const ball of dataset.balls) {
        if (
            !normalizedFormat ||
            ball.match.format.toUpperCase() === normalizedFormat
        ) {
            matchIds.add(ball.matchId);
        }
    }

    for (const innings of dataset.innings) {
        if (
            !normalizedFormat ||
            innings.match.format.toUpperCase() === normalizedFormat
        ) {
            matchIds.add(innings.matchId);
        }
    }

    return matchIds;
}

export function getDatasetBallsForFormat(
    dataset: PlayerStatisticsDataset,
    format?: string,
): PlayerDatasetBall[] {
    if (!format) return dataset.balls;
    const normalizedFormat = format.toUpperCase();
    return dataset.balls.filter(
        (ball) => ball.match.format.toUpperCase() === normalizedFormat,
    );
}

export function getDatasetAwardsForFormat(
    dataset: PlayerStatisticsDataset,
    format?: string,
): PlayerMatchInfo[] {
    if (!format) return dataset.awardMatches;
    const normalizedFormat = format.toUpperCase();
    return dataset.awardMatches.filter(
        (match) => match.format.toUpperCase() === normalizedFormat,
    );
}

export async function findPlayerProfile(
    playerId: string,
): Promise<PlayerProfile | null> {
    return prisma.player.findUnique({
        where: { id: playerId },
        select: playerProfileSelect,
    });
}

export async function requirePlayerProfile(
    playerId: string,
): Promise<PlayerProfile> {
    const player = await findPlayerProfile(playerId);
    if (!player) {
        throw new StatisticsError(
            "Player not found",
            404,
            "PLAYER_NOT_FOUND",
        );
    }
    return player;
}

export async function getPlayerStatisticsDataset(
    playerId: string,
    format?: string,
): Promise<PlayerStatisticsDataset> {
    const ballWhere: Prisma.BallWhereInput = {
        ...(format ? { match: { is: { format } } } : {}),
        OR: playerBallReferences(playerId),
    };

    const inningsWhere: Prisma.InningsWhereInput = {
        ...(format ? { match: { is: { format } } } : {}),
        OR: playerInningsReferences(playerId),
    };

    const awardWhere: Prisma.MatchWhereInput = {
        playerOfMatchId: playerId,
        ...(format ? { format } : {}),
    };

    const [player, balls, innings, awardMatches] = await Promise.all([
        requirePlayerProfile(playerId),
        prisma.ball.findMany({
            where: ballWhere,
            select: playerDatasetBallSelect,
            orderBy: [{ matchId: "asc" }, { seq: "asc" }],
        }),
        prisma.innings.findMany({
            where: inningsWhere,
            select: playerInningsParticipationSelect,
        }),
        prisma.match.findMany({
            where: awardWhere,
            select: playerMatchInfoSelect,
            orderBy: [
                { completedAt: { sort: "desc", nulls: "last" } },
                { scheduledAt: { sort: "desc", nulls: "last" } },
                { createdAt: "desc" },
                { id: "asc" },
            ],
        }),
    ]);

    return { player, balls, innings, awardMatches };
}

export async function findPlayerMatchHistoryPage(
    playerId: string,
    options: {
        format?: string;
        page: number;
        limit: number;
    },
): Promise<PlayerMatchHistoryPage> {
    const where: Prisma.MatchWhereInput = {
        ...(options.format ? { format: options.format } : {}),
        OR: [
            {
                balls: {
                    some: { OR: playerBallReferences(playerId) },
                },
            },
            {
                innings: {
                    some: { OR: playerInningsReferences(playerId) },
                },
            },
        ],
    };

    const [total, matches] = await prisma.$transaction([
        prisma.match.count({ where }),
        prisma.match.findMany({
            where,
            select: playerMatchInfoSelect,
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

    const matchIds = matches.map((match) => match.id);
    const balls =
        matchIds.length === 0
            ? []
            : await prisma.ball.findMany({
                  where: {
                      matchId: { in: matchIds },
                      OR: playerBallReferences(playerId),
                  },
                  select: playerBallCoreSelect,
                  orderBy: [{ matchId: "asc" }, { seq: "asc" }],
              });

    return { matches, balls, total };
}
