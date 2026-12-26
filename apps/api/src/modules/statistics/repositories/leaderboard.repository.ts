import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

export interface BattingLeaderboardRow {
    playerId: string;
    matches: number;
    innings: number;
    runs: number;
    highestScore: number;
    highestScoreNotOut: boolean;
    ballsFaced: number;
    fours: number;
    sixes: number;
    dismissals: number;
    notOuts: number;
    ducks: number;
    scores30Plus: number;
    halfCenturies: number;
    centuries: number;
    doubleCenturies: number;
}

export interface BowlingLeaderboardRow {
    playerId: string;
    matches: number;
    innings: number;
    legalBalls: number;
    runsConceded: number;
    wickets: number;
    maidens: number;
    bestWickets: number | null;
    bestRuns: number | null;
    threeWicketHauls: number;
    fourWicketHauls: number;
    fiveWicketHauls: number;
}

export interface FieldingLeaderboardRow {
    playerId: string;
    catches: number;
    runOuts: number;
    stumpings: number;
    totalDismissals: number;
    matches: number;
}

export const leaderboardPlayerSelect = {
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
} satisfies Prisma.PlayerSelect;

export type LeaderboardPlayer = Prisma.PlayerGetPayload<{
    select: typeof leaderboardPlayerSelect;
}>;

export async function getBattingLeaderboardRows(
    format?: string,
): Promise<BattingLeaderboardRow[]> {
    const formatParam = format ?? null;

    return prisma.$queryRaw<BattingLeaderboardRow[]>`
        WITH filtered_balls AS (
            SELECT
                b."matchId",
                b."inningsId",
                b."innings",
                b."strikerId",
                b."nonStrikerId",
                b."bowlerId",
                b."dismissedPlayerId",
                b."fielderId",
                b."batterRuns",
                b."extraType",
                b."isWicket"
            FROM "Ball" b
            JOIN "Match" m ON m."id" = b."matchId"
            WHERE (
                ${formatParam}::text IS NULL
                OR m."format"::text = ${formatParam}::text
            )
        ),
        batting_innings_keys AS (
            SELECT "strikerId" AS player_id, "matchId", "inningsId", "innings"
            FROM filtered_balls
            WHERE "strikerId" IS NOT NULL
            UNION
            SELECT "dismissedPlayerId" AS player_id, "matchId", "inningsId", "innings"
            FROM filtered_balls
            WHERE "isWicket" = true AND "dismissedPlayerId" IS NOT NULL
        ),
        innings_batting AS (
            SELECT
                "strikerId" AS player_id,
                "matchId",
                "inningsId",
                "innings",
                COALESCE(SUM("batterRuns"), 0)::int AS runs,
                COUNT(*) FILTER (WHERE "extraType" <> 'WIDE')::int AS balls_faced,
                COUNT(*) FILTER (WHERE "batterRuns" = 4)::int AS fours,
                COUNT(*) FILTER (WHERE "batterRuns" = 6)::int AS sixes
            FROM filtered_balls
            WHERE "strikerId" IS NOT NULL
            GROUP BY "strikerId", "matchId", "inningsId", "innings"
        ),
        innings_dismissed AS (
            SELECT
                "dismissedPlayerId" AS player_id,
                "matchId",
                "inningsId",
                "innings",
                COUNT(*)::int AS dismissals
            FROM filtered_balls
            WHERE "isWicket" = true AND "dismissedPlayerId" IS NOT NULL
            GROUP BY "dismissedPlayerId", "matchId", "inningsId", "innings"
        ),
        player_innings AS (
            SELECT
                k.player_id,
                k."matchId",
                k."inningsId",
                k."innings",
                COALESCE(b.runs, 0) AS runs,
                COALESCE(b.balls_faced, 0) AS balls_faced,
                COALESCE(b.fours, 0) AS fours,
                COALESCE(b.sixes, 0) AS sixes,
                CASE WHEN d.player_id IS NOT NULL THEN 1 ELSE 0 END AS dismissed
            FROM batting_innings_keys k
            LEFT JOIN innings_batting b
                ON b.player_id = k.player_id
                AND b."matchId" = k."matchId"
                AND b."inningsId" = k."inningsId"
                AND b."innings" = k."innings"
            LEFT JOIN innings_dismissed d
                ON d.player_id = k.player_id
                AND d."matchId" = k."matchId"
                AND d."inningsId" = k."inningsId"
                AND d."innings" = k."innings"
        ),
        player_totals AS (
            SELECT
                player_id,
                COUNT(*)::int AS innings,
                COALESCE(SUM(runs), 0)::int AS runs,
                COALESCE(SUM(balls_faced), 0)::int AS balls_faced,
                COALESCE(SUM(fours), 0)::int AS fours,
                COALESCE(SUM(sixes), 0)::int AS sixes,
                COALESCE(SUM(dismissed), 0)::int AS dismissals,
                COUNT(*) FILTER (WHERE dismissed = 0)::int AS not_outs,
                COUNT(*) FILTER (WHERE dismissed = 1 AND runs = 0)::int AS ducks,
                COUNT(*) FILTER (WHERE runs >= 30)::int AS scores_30_plus,
                COUNT(*) FILTER (WHERE runs >= 50 AND runs < 100)::int AS half_centuries,
                COUNT(*) FILTER (WHERE runs >= 100 AND runs < 200)::int AS centuries,
                COUNT(*) FILTER (WHERE runs >= 200)::int AS double_centuries
            FROM player_innings
            GROUP BY player_id
        ),
        highest AS (
            SELECT DISTINCT ON (player_id)
                player_id,
                runs,
                dismissed
            FROM player_innings
            ORDER BY player_id, runs DESC, dismissed ASC
        ),
        participation AS (
            SELECT player_id, COUNT(DISTINCT "matchId")::int AS matches
            FROM (
                SELECT "strikerId" AS player_id, "matchId"
                FROM filtered_balls WHERE "strikerId" IS NOT NULL
                UNION
                SELECT "nonStrikerId" AS player_id, "matchId"
                FROM filtered_balls WHERE "nonStrikerId" IS NOT NULL
                UNION
                SELECT "bowlerId" AS player_id, "matchId"
                FROM filtered_balls WHERE "bowlerId" IS NOT NULL
                UNION
                SELECT "dismissedPlayerId" AS player_id, "matchId"
                FROM filtered_balls
                WHERE "isWicket" = true AND "dismissedPlayerId" IS NOT NULL
                UNION
                SELECT "fielderId" AS player_id, "matchId"
                FROM filtered_balls WHERE "fielderId" IS NOT NULL
            ) p
            GROUP BY player_id
        )
        SELECT
            pt.player_id AS "playerId",
            COALESCE(part.matches, 0)::int AS matches,
            pt.innings,
            pt.runs,
            COALESCE(h.runs, 0)::int AS "highestScore",
            (COALESCE(h.dismissed, 0) = 0) AS "highestScoreNotOut",
            pt.balls_faced AS "ballsFaced",
            pt.fours,
            pt.sixes,
            pt.dismissals,
            pt.not_outs AS "notOuts",
            pt.ducks,
            pt.scores_30_plus AS "scores30Plus",
            pt.half_centuries AS "halfCenturies",
            pt.centuries,
            pt.double_centuries AS "doubleCenturies"
        FROM player_totals pt
        LEFT JOIN highest h ON h.player_id = pt.player_id
        LEFT JOIN participation part ON part.player_id = pt.player_id
    `;
}

export async function getBowlingLeaderboardRows(
    format?: string,
): Promise<BowlingLeaderboardRow[]> {
    const formatParam = format ?? null;

    return prisma.$queryRaw<BowlingLeaderboardRow[]>`
        WITH filtered_balls AS (
            SELECT
                b."matchId",
                b."inningsId",
                b."innings",
                b."bowlerId",
                b."over",
                b."isLegal",
                b."isWicket",
                b."wicketType",
                b."totalRuns",
                b."byeRuns",
                b."legByeRuns",
                b."penaltyRuns"
            FROM "Ball" b
            JOIN "Match" m ON m."id" = b."matchId"
            WHERE (
                ${formatParam}::text IS NULL
                OR m."format"::text = ${formatParam}::text
            )
        ),
        bowler_innings AS (
            SELECT
                "bowlerId" AS player_id,
                "matchId",
                "inningsId",
                "innings",
                COUNT(*) FILTER (WHERE "isLegal")::int AS legal_balls,
                COALESCE(
                    SUM(
                        "totalRuns" - "byeRuns" - "legByeRuns" - "penaltyRuns"
                    ),
                    0
                )::int AS runs_conceded,
                COUNT(*) FILTER (
                    WHERE "isWicket" = true
                    AND "wicketType"::text IN (
                        'BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'
                    )
                )::int AS wickets
            FROM filtered_balls
            WHERE "bowlerId" IS NOT NULL
            GROUP BY "bowlerId", "matchId", "inningsId", "innings"
        ),
        over_groups AS (
            SELECT
                "bowlerId" AS player_id,
                "matchId",
                "inningsId",
                "innings",
                "over",
                COUNT(*) FILTER (WHERE "isLegal")::int AS legal_balls,
                COALESCE(
                    SUM(
                        "totalRuns" - "byeRuns" - "legByeRuns" - "penaltyRuns"
                    ),
                    0
                )::int AS charged_runs
            FROM filtered_balls
            WHERE "bowlerId" IS NOT NULL
            GROUP BY "bowlerId", "matchId", "inningsId", "innings", "over"
        ),
        maidens AS (
            SELECT player_id, COUNT(*)::int AS maidens
            FROM over_groups
            WHERE legal_balls = 6 AND charged_runs = 0
            GROUP BY player_id
        ),
        totals AS (
            SELECT
                player_id,
                COUNT(*)::int AS innings,
                COUNT(DISTINCT "matchId")::int AS matches,
                COALESCE(SUM(legal_balls), 0)::int AS legal_balls,
                COALESCE(SUM(runs_conceded), 0)::int AS runs_conceded,
                COALESCE(SUM(wickets), 0)::int AS wickets
            FROM bowler_innings
            GROUP BY player_id
        ),
        best AS (
            SELECT DISTINCT ON (player_id)
                player_id,
                wickets,
                runs_conceded
            FROM bowler_innings
            ORDER BY player_id, wickets DESC, runs_conceded ASC
        ),
        hauls AS (
            SELECT
                player_id,
                COUNT(*) FILTER (WHERE wickets >= 3)::int AS three_wicket_hauls,
                COUNT(*) FILTER (WHERE wickets >= 4)::int AS four_wicket_hauls,
                COUNT(*) FILTER (WHERE wickets >= 5)::int AS five_wicket_hauls
            FROM bowler_innings
            GROUP BY player_id
        )
        SELECT
            t.player_id AS "playerId",
            t.matches,
            t.innings,
            t.legal_balls AS "legalBalls",
            t.runs_conceded AS "runsConceded",
            t.wickets,
            COALESCE(m.maidens, 0)::int AS maidens,
            b.wickets AS "bestWickets",
            b.runs_conceded AS "bestRuns",
            COALESCE(h.three_wicket_hauls, 0)::int AS "threeWicketHauls",
            COALESCE(h.four_wicket_hauls, 0)::int AS "fourWicketHauls",
            COALESCE(h.five_wicket_hauls, 0)::int AS "fiveWicketHauls"
        FROM totals t
        LEFT JOIN maidens m ON m.player_id = t.player_id
        LEFT JOIN best b ON b.player_id = t.player_id
        LEFT JOIN hauls h ON h.player_id = t.player_id
    `;
}

export async function getFieldingLeaderboardRows(
    format?: string,
): Promise<FieldingLeaderboardRow[]> {
    const formatParam = format ?? null;

    return prisma.$queryRaw<FieldingLeaderboardRow[]>`
        WITH filtered_balls AS (
            SELECT
                b."matchId",
                b."fielderId",
                b."isWicket",
                b."wicketType"
            FROM "Ball" b
            JOIN "Match" m ON m."id" = b."matchId"
            WHERE (
                ${formatParam}::text IS NULL
                OR m."format"::text = ${formatParam}::text
            )
        )
        SELECT
            "fielderId" AS "playerId",
            COUNT(*) FILTER (
                WHERE "isWicket" = true AND "wicketType"::text = 'CAUGHT'
            )::int AS catches,
            COUNT(*) FILTER (
                WHERE "isWicket" = true AND "wicketType"::text = 'RUN_OUT'
            )::int AS "runOuts",
            COUNT(*) FILTER (
                WHERE "isWicket" = true AND "wicketType"::text = 'STUMPED'
            )::int AS stumpings,
            COUNT(*) FILTER (
                WHERE "isWicket" = true
                AND "wicketType"::text IN ('CAUGHT', 'RUN_OUT', 'STUMPED')
            )::int AS "totalDismissals",
            COUNT(DISTINCT "matchId")::int AS matches
        FROM filtered_balls
        WHERE "fielderId" IS NOT NULL AND "isWicket" = true
        GROUP BY "fielderId"
    `;
}

export async function findLeaderboardPlayers(
    playerIds: string[],
): Promise<Map<string, LeaderboardPlayer>> {
    if (playerIds.length === 0) return new Map();
    const players = await prisma.player.findMany({
        where: { id: { in: playerIds } },
        select: leaderboardPlayerSelect,
    });
    return new Map(players.map((player) => [player.id, player]));
}
