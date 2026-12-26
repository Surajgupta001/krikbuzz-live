# Phase 4.8 — Fan Engagement API

This phase adds match predictions, live chat and moderation, reactions, fan engagement analytics, notifications, and real-time delivery under `/api`, alongside the existing scoring and statistics APIs.

## Setup

Prisma schema changes add predictions, chat messages and reports, reactions and buffered reaction aggregates, notifications, and related enums/indexes. `Notification.matchId` uses a cascading relation so match cleanup also removes match-linked notifications.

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
src/modules/predictions/
  predictions.schema.ts
  predictions.types.ts
  predictions.errors.ts
  predictions.service.ts
  predictions.controller.ts
  predictions.routes.ts
src/modules/chat/
  chat.schema.ts
  chat.types.ts
  chat.errors.ts
  chat.service.ts
  chat.controller.ts
  chat.routes.ts
src/modules/notifications/
  notifications.schema.ts
  notifications.types.ts
  notifications.errors.ts
  notifications.service.ts
  notifications.controller.ts
  notifications.routes.ts
src/modules/engagement/
  engagement.schema.ts
  engagement.types.ts
  engagement.errors.ts
  reactions.service.ts
  engagement.service.ts
  engagement.hooks.ts
  engagement.controller.ts
  engagement.routes.ts
  engagement.integration.test.ts
src/realtime/
  emitters.ts
  chat.socket.ts
  engagement.socket.ts
  notification.socket.ts
  socket.ts
  engagement.socket.integration.test.ts
src/lib/rate-limit.ts
```

Responses use `{ success: true, data }` where practical, with compatibility aliases on newer endpoints (for example `message`/`data` for chat sends, `notifications` for notification lists, and `reaction`/`data` for reactions). Errors use `{ error: { code, message } }`.

## Endpoints

### Predictions

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/predictions/me` | FAN/authenticated user | Current user's open predictions |
| GET | `/api/predictions/me/history` | FAN/authenticated user | Paginated prediction history (`page`, `limit`, optional `status`, `matchId`) |
| GET | `/api/predictions/:matchId/summary` | Public | Prediction counts, team distribution, percentages, lock state, deadline |
| GET | `/api/predictions/:matchId` | Optional | Match prediction summary and authenticated user's prediction |
| POST | `/api/predictions/:matchId` | Authenticated | Create prediction (`predictedWinnerTeamId`, `predictedTeamId`, or `teamId`) |
| PATCH | `/api/predictions/:predictionId` | Authenticated owner | Update an open prediction |

Prediction rules:

- Predictions are accepted only while the match is `SCHEDULED` and its `scheduledAt` is null or in the future.
- The predicted team must be `teamAId` or `teamBId`; both teams must be linked.
- One prediction exists per `[userId, matchId]`; duplicate creation returns `409 PREDICTION_ALREADY_EXISTS`.
- Evaluation runs when results are declared/finalized and follows the match result: `TEAM_A_WON`/`TEAM_B_WON` winners mark matching predictions `CORRECT` and others `INCORRECT`; `TIE`/`DRAW`/`NO_RESULT` mark all predictions `INCORRECT`.
- Recalculating or undoing a completed result clears evaluated status back to `PENDING` before re-evaluation.
- Prediction evaluation failures are logged by safe hooks and do not roll back the primary scoring/result operation.

### Live Chat

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/chat/:matchId` | Public | Paginated chat history (`page`, `limit`; aliases `/api/chat/matches/:matchId`) |
| POST | `/api/chat/:matchId` | Authenticated | Send chat message (`text`) (alias `/api/chat/matches/:matchId`) |
| DELETE | `/api/chat/:messageId` | Owner or ADMIN | Soft-delete message with optional `reason` (alias `/api/chat/messages/:messageId`) |
| POST | `/api/chat/:messageId/report` | Authenticated | Report a message with `reason` (alias `/api/chat/messages/:messageId/report`) |
| GET | `/api/chat/:matchId/reports` | Authenticated | FAN sees own reports; ADMIN sees all reports for the match |
| PATCH | `/api/chat/reports/:reportId` | ADMIN | Review report (`status`, `resolutionNote`) |
| PATCH | `/api/chat/reports/:reportId/status` | ADMIN | Alias for report review |
| POST | `/api/chat/reports/:reportId/dismiss` | ADMIN | Dismiss report with optional `resolutionNote` |

Chat rules:

- Message text is validated and trimmed; rate limit is 8 messages per 10 seconds per user/match.
- Duplicate active text from the same user in the same match within 30 seconds returns `409 DUPLICATE_MESSAGE`.
- Only the sender or an ADMIN can delete a message. Deletion is soft-only: text, ownership, deletion actor/time/reason are retained for audit.
- Deletion resolves all open reports for the message.
- One report per `[userId, messageId]`; duplicate reports are rejected.
- Audience filtering prevents FAN users from listing another user's reports.

### Reactions and Engagement Analytics

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/engagement/me` | Authenticated | User prediction accuracy, chat activity, reaction totals, notifications, and participation |
| GET | `/api/engagement/matches/:matchId/reactions` | Public | Current reaction counts and summary |
| POST | `/api/engagement/matches/:matchId/reactions` | Authenticated | Send reaction (`SIX`, `FOUR`, `WICKET`, `AMAZING`, `SUPPORT_TEAM_A`, `SUPPORT_TEAM_B`) |
| GET | `/api/engagement/matches/:matchId` | Public | Match engagement: reactions, prediction participation/distribution, chat and audience metrics |

Reaction rules:

- Reactions are rate-limited to 20 per 10 seconds per user/match.
- Increments are buffered in memory and flushed to aggregate tables every 2 seconds; pending totals are included when reading counts.
- Live reaction events are emitted to `match:<matchId>`.

### Notifications

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/notifications` | Authenticated | List own notifications (`page`, `limit`, `unreadOnly`, `unread`, or `isRead`) |
| GET | `/api/notifications/unread-count` | Authenticated | Unread count (alias `/unread`) |
| PATCH | `/api/notifications/read-all` | Authenticated | Mark all own notifications read (alias `/mark-all-read`) |
| PATCH | `/api/notifications/:notificationId/read` | Authenticated | Mark one notification read |
| DELETE | `/api/notifications/:notificationId` | Authenticated | Delete one notification |
| POST | `/api/notifications` | ADMIN | Create notification for a user; validates `userId` and optional `matchId` |

Notification rules:

- Authenticated users can only read, mark, or delete their own notifications.
- `dedupeKey` prevents duplicate notifications per user.
- Match events (start, innings start, wickets, results, Player of the Match) fan out to FAN users or the relevant user where applicable. Notifications created by match events include `matchId`.
- Prediction evaluation sends result notifications to each predictor.
- New notification events are emitted to the user's personal room `user:<userId>`.

## Socket.IO Real-Time Events

Connect to the existing Socket.IO server. Authentication is optional for public match/chat subscriptions:

- Auth token via `auth: { token }`, `Authorization: Bearer <token>`, or `krikbuzz_access` cookie.
- An invalid supplied token is rejected during handshake. A missing token yields a public connection.
- Valid authenticated sockets validate the JWT against the database, load role, and automatically join `user:<userId>`.

Client events and acknowledgements:

- `match:join` / `match:leave` — existing match room subscription (`match:<matchId>`).
- `chat:join` — validate match and join `chat:<matchId>`.
- `chat:leave` — leave chat room.
- `chat:send` — requires auth; payload `{ matchId, text }`; persists message, joins room, emits `chat:new`. Errors emit `chat:error` and return `{ success: false, error }`.
- `reaction:send` (alias `reaction:add`) — requires auth; payload `{ matchId, reaction }`; buffers reaction and emits `reaction:new` to match room. Errors emit `reaction:error`.
- `notification:join` / `notification:leave` — requires auth; subscribe/unsubscribe from the current user's personal room. Unauthorized use emits `notification:error`.

Broadcast events:

- `chat:new`, `chat:deleted` to `chat:<matchId>`
- `reaction:new` to `match:<matchId>`
- `notification:new`, `notification:unread-count` to `user:<userId>`

Existing match, scoring, and match-result real-time events remain unchanged.

## Side-Effect Hooks

The following operations invoke notification/evaluation hooks after their primary work succeeds, wrapped so hook failures are logged and cannot break the primary transaction or response:

- `scoring.recordBall` / `undoLastBall`: result evaluation, result notifications, wicket notifications.
- Innings creation and declaration: match/innings start notifications and declaration result evaluation.
- Match result finalization: prediction evaluation and match result/completion notifications.
- Match updates: start notification on `SCHEDULED -> LIVE`.
- Player of the Match assignment: fan notification.

## Error Codes

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_PREDICTED_TEAM` | Predicted team is not playing in the match |
| 401 | `UNAUTHORIZED` | Socket action requires authentication |
| 403 | `FORBIDDEN` | Actor lacks ownership or ADMIN permission |
| 404 | `MATCH_NOT_FOUND` | Match does not exist |
| 404 | `PREDICTION_NOT_FOUND` | Prediction does not exist |
| 404 | `CHAT_MESSAGE_NOT_FOUND` | Message does not exist or was already deleted |
| 404 | `CHAT_REPORT_NOT_FOUND` | Report does not exist |
| 404 | `NOTIFICATION_NOT_FOUND` | Notification does not exist for this user |
| 404 | `USER_NOT_FOUND` | Admin notification target user does not exist |
| 409 | `PREDICTION_LOCKED` | Match started or deadline passed |
| 409 | `PREDICTION_ALREADY_EXISTS` | User already predicted this match |
| 409 | `MATCH_TEAMS_NOT_CONFIGURED` | Match teams are not linked |
| 409 | `DUPLICATE_MESSAGE` | Same text sent within 30 seconds |
| 409 | `MESSAGE_ALREADY_DELETED` | Reporting a soft-deleted message |
| 409 | `REPORT_ALREADY_EXISTS` | User already reported this message |
| 429 | `RATE_LIMITED` | Chat or reaction rate limit exceeded |
| 422 | validation errors | Invalid UUID, reaction, report status, or pagination |

## Tests

```bash
NODE_ENV=test bun run test
bun run build
```

Coverage includes:

- `src/modules/engagement/engagement.integration.test.ts`: predictions, lock rules, history filters, summaries, chat send/history/rate-limit/duplicate/report/moderation/delete audit flow, report listing/dismissal, reactions, engagement analytics, notifications, and finalization-driven prediction evaluation.
- `src/realtime/engagement.socket.integration.test.ts`: socket auth rejection, public vs authenticated connections, personal notification delivery, chat room send/delete broadcasts, reaction broadcasts, unauthorized sends, and invalid reaction validation.
- Existing API, authentication, scoring, match-result, statistics, and realtime regression suites.

Last verified result: **9 test files / 110 tests passed**, TypeScript build passed.

## Limitations

- Chat/reaction rate limits and pending reaction aggregates are in-memory per API process; multi-instance deployments need a shared store or Redis-backed rate limiter and aggregate flush.
- Notification fan-out retrieves all FAN users and creates rows individually; very large user bases may need batching or background jobs.
- There are no Prisma migration files; schema updates use `prisma db push`.
