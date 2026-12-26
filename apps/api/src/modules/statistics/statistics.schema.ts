import { z } from "zod";

export const statisticsFormatSchema = z.enum(["T20", "ODI", "TEST"]);

export const formatQuerySchema = z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine(
        (value) =>
            ["T20", "ODI", "TEST", "ALL", "OVERALL"].includes(value),
        { message: "Format must be T20, ODI, TEST, ALL or OVERALL" },
    )
    .transform((value) =>
        value === "ALL" || value === "OVERALL"
            ? undefined
            : (value as "T20" | "ODI" | "TEST"),
    )
    .optional();

const paginationShape = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const playerIdParamsSchema = z.object({
    playerId: z.string().uuid(),
});

export const teamIdParamsSchema = z.object({
    teamId: z.string().uuid(),
});

export const matchIdParamsSchema = z.object({
    matchId: z.string().uuid(),
});

export const matchInningsParamsSchema = z.object({
    matchId: z.string().uuid(),
    inningsId: z.string().uuid(),
});

export const playerStatisticsQuerySchema = z.object({
    format: formatQuerySchema,
});

export const playerRecentPerformancesQuerySchema = z.object({
    format: formatQuerySchema,
    limit: z.coerce.number().int().min(1).max(20).default(5),
});

export const playerMatchesQuerySchema = z.object({
    ...paginationShape,
    format: formatQuerySchema,
});

export const teamStatisticsQuerySchema = z.object({
    format: formatQuerySchema,
});

export const teamMatchesQuerySchema = z.object({
    ...paginationShape,
    format: formatQuerySchema,
    status: z.enum(["SCHEDULED", "LIVE", "COMPLETED"]).optional(),
});

export const assignPlayerOfMatchSchema = z
    .object({
        playerId: z.string().uuid().nullable(),
    })
    .strict();

export const BATTING_SORT_KEYS = [
    "runs",
    "average",
    "strikeRate",
    "highestScore",
    "centuries",
    "halfCenturies",
    "ducks",
    "matches",
    "innings",
    "ballsFaced",
    "fours",
    "sixes",
    "notOuts",
    "scores30Plus",
    "doubleCenturies",
    "boundaryPercentage",
] as const;

export const BOWLING_SORT_KEYS = [
    "wickets",
    "average",
    "economy",
    "strikeRate",
    "maidens",
    "bestBowling",
    "matches",
    "innings",
    "runsConceded",
    "legalBalls",
    "fiveWicketHauls",
    "fourWicketHauls",
    "threeWicketHauls",
] as const;

export const FIELDING_SORT_KEYS = [
    "totalDismissals",
    "catches",
    "runOuts",
    "stumpings",
] as const;

export type BattingSortKey = (typeof BATTING_SORT_KEYS)[number];
export type BowlingSortKey = (typeof BOWLING_SORT_KEYS)[number];
export type FieldingSortKey = (typeof FIELDING_SORT_KEYS)[number];

function normalizeSortInput(value: string): string {
    return value.trim().replace(/[\s_-]/g, "").toLowerCase();
}

function buildAliasMap(
    aliases: Record<string, string>,
): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(aliases)) {
        result[normalizeSortInput(key)] = value;
    }
    return result;
}

const battingAliasMap = buildAliasMap({
    runs: "runs",
    totalRuns: "runs",
    average: "average",
    avg: "average",
    battingAverage: "average",
    strikeRate: "strikeRate",
    sr: "strikeRate",
    highestScore: "highestScore",
    hs: "highestScore",
    highScore: "highestScore",
    centuries: "centuries",
    hundreds: "centuries",
    "100s": "centuries",
    halfCenturies: "halfCenturies",
    fifties: "halfCenturies",
    "50s": "halfCenturies",
    ducks: "ducks",
    matches: "matches",
    innings: "innings",
    ballsFaced: "ballsFaced",
    balls: "ballsFaced",
    fours: "fours",
    sixes: "sixes",
    notOuts: "notOuts",
    notouts: "notOuts",
    scores30Plus: "scores30Plus",
    "30s": "scores30Plus",
    doubleCenturies: "doubleCenturies",
    doubleHundreds: "doubleCenturies",
    boundaryPercentage: "boundaryPercentage",
    boundaryPct: "boundaryPercentage",
});

const bowlingAliasMap = buildAliasMap({
    wickets: "wickets",
    wkts: "wickets",
    average: "average",
    avg: "average",
    bowlingAverage: "average",
    economy: "economy",
    econ: "economy",
    economyRate: "economy",
    strikeRate: "strikeRate",
    sr: "strikeRate",
    bowlingStrikeRate: "strikeRate",
    maidens: "maidens",
    bestBowling: "bestBowling",
    best: "bestBowling",
    bestBowlingFigures: "bestBowling",
    matches: "matches",
    matchesBowled: "matches",
    innings: "innings",
    runsConceded: "runsConceded",
    runs: "runsConceded",
    legalBalls: "legalBalls",
    balls: "legalBalls",
    fiveWicketHauls: "fiveWicketHauls",
    fiveWickets: "fiveWicketHauls",
    "5w": "fiveWicketHauls",
    fourWicketHauls: "fourWicketHauls",
    "4w": "fourWicketHauls",
    threeWicketHauls: "threeWicketHauls",
    "3w": "threeWicketHauls",
});

const fieldingAliasMap = buildAliasMap({
    totalDismissals: "totalDismissals",
    total: "totalDismissals",
    dismissals: "totalDismissals",
    catches: "catches",
    catchesTaken: "catches",
    runOuts: "runOuts",
    runouts: "runOuts",
    stumpings: "stumpings",
    stumps: "stumpings",
});

function makeSortBySchema<T extends readonly [string, ...string[]]>(
    allowed: T,
    aliases: Record<string, string>,
) {
    return z.preprocess((value) => {
        if (typeof value !== "string") return value;
        return aliases[normalizeSortInput(value)] ?? value;
    }, z.enum(allowed));
}

export const battingSortBySchema = makeSortBySchema(
    BATTING_SORT_KEYS,
    battingAliasMap,
);

export const bowlingSortBySchema = makeSortBySchema(
    BOWLING_SORT_KEYS,
    bowlingAliasMap,
);

export const fieldingSortBySchema = makeSortBySchema(
    FIELDING_SORT_KEYS,
    fieldingAliasMap,
);

const leaderboardBaseShape = {
    ...paginationShape,
    format: formatQuerySchema,
    order: z.enum(["asc", "desc"]).optional(),
    minimumQualification: z.coerce
        .number()
        .int()
        .min(0)
        .max(1_000_000)
        .optional(),
};

export const battingLeaderboardQuerySchema = z.object({
    ...leaderboardBaseShape,
    sortBy: battingSortBySchema.optional(),
});

export const bowlingLeaderboardQuerySchema = z.object({
    ...leaderboardBaseShape,
    sortBy: bowlingSortBySchema.optional(),
});

export const fieldingLeaderboardQuerySchema = z.object({
    ...leaderboardBaseShape,
    sortBy: fieldingSortBySchema.optional(),
});

export const leaderboardDisciplineSchema = z.enum([
    "batting",
    "bowling",
    "fielding",
]);
