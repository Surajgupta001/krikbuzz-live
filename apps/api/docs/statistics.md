# Phase 4.7 — Advanced Cricket Statistics API

This module provides read-only cricket statistics and analytics under `/api/statistics`, Player of the Match administration under `/api/matches`, and enhanced scorecard fields under `/api/scoring`.

## Setup

Prisma schema changes add `Match.playerOfMatchId`, the related `Player` and `Match` relations, `Player.playerOfMatchAwards`, and supporting indexes.

Apply and generate the Prisma client before starting the API:

```bash
bun run db:push
bun run db:generate
```

Run the API and tests from `apps/api`:

```bash
bun run dev
bun run build
NODE_ENV=test bun run test
```

## Module Structure

```text
src/modules/statistics/
  statistics.errors.ts
  statistics.schema.ts
  statistics.types.ts
  statistics.controller.ts
  statistics.routes.ts
  calculations/
    statistics.helpers.ts
    batting.calculator.ts
    bowling.calculator.ts
    fielding.calculator.ts
    partnership.calculator.ts
    over-analysis.calculator.ts
    calculations.test.ts
  repositories/
    player-statistics.repository.ts
    team-statistics.repository.ts
    match-statistics.repository.ts
    leaderboard.repository.ts
  services/
    batting-statistics.service.ts
    bowling-statistics.service.ts
    fielding-statistics.service.ts
    player-statistics.service.ts
    recent-performances.service.ts
    team-statistics.service.ts
    match-analytics.service.ts
    leaderboard.service.ts
    player-of-match.service.ts
  statistics.integration.test.ts
```

Statistics responses use `{ success: true, data }`. List endpoints include `pagination`. Errors use `{ error: { code, message } }`.

## Endpoints

### Player Statistics

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/statistics/players/:playerId` | Career profile, format breakdown, records, recent form |
| GET | `/api/statistics/players/:playerId/batting` | Batting career statistics |
| GET | `/api/statistics/players/:playerId/bowling` | Bowling career statistics |
| GET | `/api/statistics/players/:playerId/fielding` | Fielding statistics |
| GET | `/api/statistics/players/:playerId/recent` | Recent match performances (`format`, `limit` 1–20, default 5) |
| GET | `/api/statistics/players/:playerId/matches` | Paginated player match history |

Player statistics accept optional `format` (`T20`, `ODI`, `TEST`, `ALL`, `OVERALL`; case-insensitive). Match history accepts `format`, `page`, and `limit`.

Career profile shape:

```json
{
  "success": true,
  "data": {
    "player": {},
    "filters": { "format": null },
    "matchesPlayed": 1,
    "batting": {},
    "bowling": {},
    "fielding": {},
    "playerOfMatchAwards": 0,
    "playerOfMatchMatches": [],
    "careerRecords": {},
    "recentPerformances": [],
    "byFormat": {
      "overall": {},
      "T20": {},
      "ODI": {},
      "TEST": {}
    }
  }
}
```

### Team Statistics

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/statistics/teams/:teamId` | Team record, scoring aggregates, recent results, format breakdown |
| GET | `/api/statistics/teams/:teamId/matches` | Paginated team match history (`format`, `status`, `page`, `limit`) |

### Match Analytics

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/statistics/matches/:matchId` | Full match analytics |
| GET | `/api/statistics/matches/:matchId/innings/:inningsId` | Single-innings analytics |
| GET | `/api/statistics/matches/:matchId/partnerships` | All partnerships grouped by innings |
| GET | `/api/statistics/matches/:matchId/fall-of-wickets` | All fall-of-wicket records |
| GET | `/api/statistics/matches/:matchId/overs` | Over-by-over summaries |

Full match analytics includes match/result/player-of-match metadata and each innings' batting, bowling, fall of wickets, partnerships, over-by-over data, run-rate progression, run summary, and powerplay summary.

### Leaderboards

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/statistics/leaderboards/batting` | Batting leaderboard |
| GET | `/api/statistics/leaderboards/bowling` | Bowling leaderboard |
| GET | `/api/statistics/leaderboards/fielding` | Fielding leaderboard |

Query parameters:

- `format`: T20, ODI, TEST, ALL, OVERALL
- `sortBy`: discipline-specific sort field or alias
- `order`: `asc` or `desc`
- `minimumQualification`: minimum balls faced, legal balls bowled, or dismissals
- `page`: defaults to 1
- `limit`: defaults to 20, maximum 100

Sort aliases include `avg`/`average`, `sr`/`strikeRate`, `econ`/`economy`, `fifties`/`halfCenturies`, `hundreds`/`centuries`, `dismissals`/`totalDismissals`.

### Player of the Match

```text
PATCH /api/matches/:matchId/player-of-the-match
Cookie: krikbuzz_access=<ADMIN JWT>
Content-Type: application/json

{ "playerId": "<player uuid or null>" }
```

ADMIN only. The selected player must have participated in the match through an innings or delivery reference. Sending `null` clears the award. Responses include `success`, `message`, `match`, and `playerOfMatch`.

### Enhanced Scorecard

`GET /api/scoring/:inningsId/scorecard` retains its existing fields and adds:

- `innings.runRate`
- batting `ballsFaced`, `strikeRate`, dismissal `wicketType`, `bowler`, `fielder`, `ballId`
- bowling `runsConceded`, `legalBalls`, `overs`, `maidens`, `economy`, `average`, `strikeRate`

## Calculation Rules

- Balls faced count deliveries where the batter is striker and `extraType !== "WIDE"`; no-balls count as balls faced.
- A batting innings is recorded only when a player faces at least one ball or is dismissed.
- Batting average is `null` with zero dismissals; strike rate and boundary percentage are `null` with zero balls faced.
- Boundary percentage is `(4s * 4 + 6s * 6) / runs * 100`.
- Bowling runs conceded exclude byes, leg byes, and penalties.
- A maiden over requires six legal balls and zero charged runs in that over.
- Fielding dismissals count `fielderId` for `CAUGHT`, `RUN_OUT`, and `STUMPED`, deduplicated by delivery.
- Partnerships include runs scored on the wicket ball and split at fall-of-wicket scores.
- Powerplay overs are 0–5 for T20 and 0–9 for ODI; TEST matches have no powerplay.
- Required run rate is reported only when a target exists, remaining runs are positive, and remaining legal balls are positive.
- Leaderboard null rate values are excluded from rate-based sorts, with deterministic tie-breaking by player name and ID.

## Error Codes

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `PLAYER_NOT_IN_MATCH` | Player did not participate in the match |
| 404 | `MATCH_NOT_FOUND` | Match does not exist |
| 404 | `PLAYER_NOT_FOUND` | Player does not exist |
| 404 | `TEAM_NOT_FOUND` | Team does not exist |
| 404 | `INNINGS_NOT_FOUND` | Innings does not exist |
| 422 | validation errors | Invalid UUID, format, status, pagination, or sort field |

## Tests

```bash
NODE_ENV=test bun run test
bun run build
```

Coverage includes:

- Unit tests for batting, bowling, fielding, partnerships, fall of wickets, over analysis, run context, and powerplays.
- Integration tests for all statistics endpoints, format/status filters, pagination, validation, empty and tied matches, enhanced scorecards, leaderboards, and Player of the Match assignment/reassignment/clearing.
- Existing authentication, team, player, match, innings, scoring, result, and realtime regression suites.

Last verified result: **7 test files / 100 tests passed**, TypeScript build passed.

## Limitations

- Statistics are calculated on the fly from stored matches, innings, and deliveries; no materialized aggregate tables or caching layer are used yet.
- Leaderboard queries use raw PostgreSQL SQL through Prisma `$queryRaw`.
- There are no Prisma migration files; schema updates use `prisma db push`.
