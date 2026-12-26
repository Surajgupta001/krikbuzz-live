import {
    calculateBattingAverage,
    calculateBowlingAverage,
    calculateBowlingStrikeRate,
    calculateEconomy,
    calculateStrikeRate,
    oversFromLegalBalls,
    roundTo,
} from "../calculations/statistics.helpers.js";
import { StatisticsError } from "../statistics.errors.js";
import {
    buildPagination,
    type BattingLeaderboardQuery,
    type BowlingLeaderboardQuery,
    type FieldingLeaderboardQuery,
} from "../statistics.types.js";
import {
    findLeaderboardPlayers,
    getBattingLeaderboardRows,
    getBowlingLeaderboardRows,
    getFieldingLeaderboardRows,
    type LeaderboardPlayer,
} from "../repositories/leaderboard.repository.js";

interface BattingEntryStats {
    matches: number;
    innings: number;
    runs: number;
    highestScore: number;
    highestScoreNotOut: boolean;
    highestScoreDisplay: string;
    average: number | null;
    strikeRate: number | null;
    ballsFaced: number;
    balls: number;
    fours: number;
    sixes: number;
    dismissals: number;
    notOuts: number;
    ducks: number;
    scores30Plus: number;
    halfCenturies: number;
    fifties: number;
    centuries: number;
    hundreds: number;
    doubleCenturies: number;
    doubleHundreds: number;
    boundaryPercentage: number | null;
}

interface BowlingEntryStats {
    matches: number;
    matchesBowled: number;
    innings: number;
    legalBalls: number;
    balls: number;
    overs: string;
    runsConceded: number;
    runs: number;
    wickets: number;
    maidens: number;
    average: number | null;
    economy: number | null;
    strikeRate: number | null;
    bestBowling: {
        wickets: number;
        runs: number;
        figures: string;
    } | null;
    bestBowlingFigures: string | null;
    threeWicketHauls: number;
    fourWicketHauls: number;
    fiveWicketHauls: number;
}

interface FieldingEntryStats {
    matches: number;
    catches: number;
    runOuts: number;
    stumpings: number;
    totalDismissals: number;
}

interface LeaderboardEntryBase {
    playerId: string;
    playerName: string;
    player: LeaderboardPlayer | null;
    team: LeaderboardPlayer["team"] | null;
    country: string | null;
}

const BATTING_RATE_FIELDS = new Set([
    "average",
    "strikeRate",
    "boundaryPercentage",
]);
const BOWLING_RATE_FIELDS = new Set([
    "average",
    "economy",
    "strikeRate",
]);
const BOWLING_ASC_DEFAULT_FIELDS = new Set([
    "average",
    "economy",
    "strikeRate",
]);

function sortEntries<T extends LeaderboardEntryBase>(
    entries: T[],
    metric: (entry: T) => number | null,
    order: "asc" | "desc",
    includeNullLast = false,
): T[] {
    const direction = order === "desc" ? -1 : 1;

    return [...entries].sort((a, b) => {
        const aValue = metric(a);
        const bValue = metric(b);

        if (aValue === null && bValue === null) {
            // fall through to name tie-break
        } else if (aValue === null) {
            return includeNullLast ? 1 : -1;
        } else if (bValue === null) {
            return includeNullLast ? -1 : 1;
        } else if (aValue !== bValue) {
            return (aValue - bValue) * direction;
        }

        const nameCompare = a.playerName.localeCompare(b.playerName);
        if (nameCompare !== 0) return nameCompare;
        return a.playerId.localeCompare(b.playerId);
    });
}

function toPlayerEntryBase(
    playerId: string,
    players: Map<string, LeaderboardPlayer>,
): LeaderboardEntryBase {
    const player = players.get(playerId) ?? null;
    return {
        playerId,
        playerName: player?.name ?? "Unknown player",
        player,
        team: player?.team ?? null,
        country: player?.country ?? null,
    };
}

function getBattingMetric(
    entry: BattingEntryStats,
    sortBy: NonNullable<BattingLeaderboardQuery["sortBy"]>,
): number | null {
    switch (sortBy) {
        case "runs":
            return entry.runs;
        case "average":
            return entry.average;
        case "strikeRate":
            return entry.strikeRate;
        case "highestScore":
            return entry.highestScore;
        case "centuries":
            return entry.centuries;
        case "halfCenturies":
            return entry.halfCenturies;
        case "ducks":
            return entry.ducks;
        case "matches":
            return entry.matches;
        case "innings":
            return entry.innings;
        case "ballsFaced":
            return entry.ballsFaced;
        case "fours":
            return entry.fours;
        case "sixes":
            return entry.sixes;
        case "notOuts":
            return entry.notOuts;
        case "scores30Plus":
            return entry.scores30Plus;
        case "doubleCenturies":
            return entry.doubleCenturies;
        case "boundaryPercentage":
            return entry.boundaryPercentage;
    }
}

function getBowlingMetric(
    entry: BowlingEntryStats,
    sortBy: NonNullable<BowlingLeaderboardQuery["sortBy"]>,
): number | null {
    switch (sortBy) {
        case "wickets":
            return entry.wickets;
        case "average":
            return entry.average;
        case "economy":
            return entry.economy;
        case "strikeRate":
            return entry.strikeRate;
        case "maidens":
            return entry.maidens;
        case "bestBowling":
            return entry.bestBowling
                ? entry.bestBowling.wickets * 1000 -
                      entry.bestBowling.runs
                : null;
        case "matches":
            return entry.matches;
        case "innings":
            return entry.innings;
        case "runsConceded":
            return entry.runsConceded;
        case "legalBalls":
            return entry.legalBalls;
        case "fiveWicketHauls":
            return entry.fiveWicketHauls;
        case "fourWicketHauls":
            return entry.fourWicketHauls;
        case "threeWicketHauls":
            return entry.threeWicketHauls;
    }
}

function getFieldingMetric(
    entry: FieldingEntryStats,
    sortBy: NonNullable<FieldingLeaderboardQuery["sortBy"]>,
): number {
    switch (sortBy) {
        case "totalDismissals":
            return entry.totalDismissals;
        case "catches":
            return entry.catches;
        case "runOuts":
            return entry.runOuts;
        case "stumpings":
            return entry.stumpings;
    }
}

export async function getBattingLeaderboard(
    query: BattingLeaderboardQuery,
) {
    const sortBy = query.sortBy ?? "runs";
    const order = query.order ?? "desc";
    const isRateBased = BATTING_RATE_FIELDS.has(sortBy);
    const minimumQualification =
        query.minimumQualification ?? (isRateBased ? 1 : 0);

    const rows = await getBattingLeaderboardRows(query.format);

    const mapped = rows
        .map((row) => {
            const boundaryRuns = row.fours * 4 + row.sixes * 6;
            const stats: BattingEntryStats = {
                matches: row.matches,
                innings: row.innings,
                runs: row.runs,
                highestScore: row.highestScore,
                highestScoreNotOut: row.highestScoreNotOut,
                highestScoreDisplay: `${row.highestScore}${row.highestScoreNotOut ? "*" : ""}`,
                average: calculateBattingAverage(
                    row.runs,
                    row.dismissals,
                ),
                strikeRate: calculateStrikeRate(
                    row.runs,
                    row.ballsFaced,
                ),
                ballsFaced: row.ballsFaced,
                balls: row.ballsFaced,
                fours: row.fours,
                sixes: row.sixes,
                dismissals: row.dismissals,
                notOuts: row.notOuts,
                ducks: row.ducks,
                scores30Plus: row.scores30Plus,
                halfCenturies: row.halfCenturies,
                fifties: row.halfCenturies,
                centuries: row.centuries,
                hundreds: row.centuries,
                doubleCenturies: row.doubleCenturies,
                doubleHundreds: row.doubleCenturies,
                boundaryPercentage:
                    row.runs > 0
                        ? roundTo((boundaryRuns / row.runs) * 100)
                        : null,
            };
            return { playerId: row.playerId, stats };
        })
        .filter(({ stats }) => {
            if (stats.ballsFaced < minimumQualification) return false;
            if (
                isRateBased &&
                getBattingMetric(stats, sortBy) === null
            ) {
                return false;
            }
            return true;
        });

    const playerIds = mapped.map((entry) => entry.playerId);
    const players = await findLeaderboardPlayers(playerIds);

    const entries = mapped.map(({ playerId, stats }) => ({
        ...toPlayerEntryBase(playerId, players),
        ...stats,
    }));

    const sorted = sortEntries(
        entries,
        (entry) => getBattingMetric(entry, sortBy),
        order,
        true,
    );

    const offset = (query.page - 1) * query.limit;
    const paginated = sorted
        .slice(offset, offset + query.limit)
        .map((entry, index) => ({
            rank: offset + index + 1,
            ...entry,
        }));

    return {
        discipline: "batting" as const,
        filters: {
            format: query.format ?? null,
            sortBy,
            order,
            minimumQualification,
        },
        data: paginated,
        pagination: buildPagination(
            query.page,
            query.limit,
            sorted.length,
        ),
    };
}

export async function getBowlingLeaderboard(
    query: BowlingLeaderboardQuery,
) {
    const sortBy = query.sortBy ?? "wickets";
    const order =
        query.order ??
        (BOWLING_ASC_DEFAULT_FIELDS.has(sortBy) ? "asc" : "desc");
    const isRateBased = BOWLING_RATE_FIELDS.has(sortBy);
    const minimumQualification =
        query.minimumQualification ?? (isRateBased ? 1 : 0);

    const rows = await getBowlingLeaderboardRows(query.format);

    const mapped = rows
        .map((row) => {
            const bestBowling =
                row.bestWickets !== null && row.bestWickets > 0
                    ? {
                          wickets: row.bestWickets,
                          runs: row.bestRuns ?? 0,
                          figures: `${row.bestWickets}/${row.bestRuns ?? 0}`,
                      }
                    : null;
            const stats: BowlingEntryStats = {
                matches: row.matches,
                matchesBowled: row.matches,
                innings: row.innings,
                legalBalls: row.legalBalls,
                balls: row.legalBalls,
                overs: oversFromLegalBalls(row.legalBalls),
                runsConceded: row.runsConceded,
                runs: row.runsConceded,
                wickets: row.wickets,
                maidens: row.maidens,
                average: calculateBowlingAverage(
                    row.runsConceded,
                    row.wickets,
                ),
                economy: calculateEconomy(
                    row.runsConceded,
                    row.legalBalls,
                ),
                strikeRate: calculateBowlingStrikeRate(
                    row.legalBalls,
                    row.wickets,
                ),
                bestBowling,
                bestBowlingFigures: bestBowling?.figures ?? null,
                threeWicketHauls: row.threeWicketHauls,
                fourWicketHauls: row.fourWicketHauls,
                fiveWicketHauls: row.fiveWicketHauls,
            };
            return { playerId: row.playerId, stats };
        })
        .filter(({ stats }) => {
            if (stats.legalBalls < minimumQualification) return false;
            if (
                isRateBased &&
                getBowlingMetric(stats, sortBy) === null
            ) {
                return false;
            }
            if (
                sortBy === "bestBowling" &&
                stats.bestBowling === null
            ) {
                return false;
            }
            return true;
        });

    const playerIds = mapped.map((entry) => entry.playerId);
    const players = await findLeaderboardPlayers(playerIds);

    const entries = mapped.map(({ playerId, stats }) => ({
        ...toPlayerEntryBase(playerId, players),
        ...stats,
    }));

    const sorted = sortEntries(
        entries,
        (entry) => getBowlingMetric(entry, sortBy),
        order,
        true,
    );

    const offset = (query.page - 1) * query.limit;
    const paginated = sorted
        .slice(offset, offset + query.limit)
        .map((entry, index) => ({
            rank: offset + index + 1,
            ...entry,
        }));

    return {
        discipline: "bowling" as const,
        filters: {
            format: query.format ?? null,
            sortBy,
            order,
            minimumQualification,
        },
        data: paginated,
        pagination: buildPagination(
            query.page,
            query.limit,
            sorted.length,
        ),
    };
}

export async function getFieldingLeaderboard(
    query: FieldingLeaderboardQuery,
) {
    const sortBy = query.sortBy ?? "totalDismissals";
    const order = query.order ?? "desc";
    const minimumQualification = query.minimumQualification ?? 0;

    const rows = await getFieldingLeaderboardRows(query.format);

    const mapped = rows
        .map((row) => {
            const stats: FieldingEntryStats = {
                matches: row.matches,
                catches: row.catches,
                runOuts: row.runOuts,
                stumpings: row.stumpings,
                totalDismissals: row.totalDismissals,
            };
            return { playerId: row.playerId, stats };
        })
        .filter(
            ({ stats }) =>
                stats.totalDismissals >= minimumQualification,
        );

    const playerIds = mapped.map((entry) => entry.playerId);
    const players = await findLeaderboardPlayers(playerIds);

    const entries = mapped.map(({ playerId, stats }) => ({
        ...toPlayerEntryBase(playerId, players),
        ...stats,
    }));

    const sorted = sortEntries(
        entries,
        (entry) => getFieldingMetric(entry, sortBy),
        order,
        true,
    );

    const offset = (query.page - 1) * query.limit;
    const paginated = sorted
        .slice(offset, offset + query.limit)
        .map((entry, index) => ({
            rank: offset + index + 1,
            ...entry,
        }));

    return {
        discipline: "fielding" as const,
        filters: {
            format: query.format ?? null,
            sortBy,
            order,
            minimumQualification,
        },
        data: paginated,
        pagination: buildPagination(
            query.page,
            query.limit,
            sorted.length,
        ),
    };
}

export async function getLeaderboard(
    discipline: "batting" | "bowling" | "fielding",
    query:
        | BattingLeaderboardQuery
        | BowlingLeaderboardQuery
        | FieldingLeaderboardQuery,
) {
    switch (discipline) {
        case "batting":
            return getBattingLeaderboard(
                query as BattingLeaderboardQuery,
            );
        case "bowling":
            return getBowlingLeaderboard(
                query as BowlingLeaderboardQuery,
            );
        case "fielding":
            return getFieldingLeaderboard(
                query as FieldingLeaderboardQuery,
            );
        default:
            throw new StatisticsError(
                "Invalid leaderboard discipline",
                400,
                "INVALID_DISCIPLINE",
            );
    }
}
