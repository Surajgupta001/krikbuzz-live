# Phase 4.9 — AI Features: Intelligent Cricket Assistant & Match Commentary

This phase adds grounded AI commentary, Ask the Match conversations, innings summaries, match insights, and AI realtime events under `/api/ai`, alongside the existing scoring, statistics, and fan engagement APIs.

## Setup and Configuration

Prisma schema additions already applied with `db push`:

- `AIMessageRole`
- `AIConversation`
- `AIMessage`
- `AICommentary`
- `AIInningsSummary`
- `AIInsights`
- `AIUsage`

Apply and regenerate the Prisma client if starting from a fresh database:

```bash
bun run db:push
bun run db:generate
```

Configure an OpenAI-compatible Chat Completions provider:

```bash
AI_PROVIDER="groq"                  # groq | openai | openai-compatible
AI_API_KEY=""
AI_MODEL=""                         # defaults to llama-3.1-8b-instant for groq, gpt-4o-mini for openai
AI_BASE_URL=""                      # required for openai-compatible; provider default otherwise
AI_TIMEOUT_MS=30000
AI_MAX_TOKENS=1000
AI_TEMPERATURE=0.4
AI_MAX_RETRIES=2
AI_RETRY_DELAY_MS=250
AI_RATE_LIMIT_MAX=30
AI_RATE_LIMIT_WINDOW_MS=60000

# Provider-specific fallbacks when AI_API_KEY / AI_MODEL are empty
GROQ_API_KEY=""
GROQ_MODEL="llama-3.1-8b-instant"
```

Without a configured API key, AI-backed requests fail with `503 AI_NOT_CONFIGURED`; scoring and other non-AI APIs remain unaffected.

Run the API and tests from `apps/api`:

```bash
bun run dev
bun run build
NODE_ENV=test bun run test
```

## Module Structure

```text
src/modules/ai/
  ai.errors.ts
  ai.types.ts
  ai.schema.ts
  ai.service.ts
  ai.controller.ts
  ai.routes.ts
  providers/
    ai.provider.ts
    llm.provider.ts
  prompts/
    commentary.prompt.ts
    ask-match.prompt.ts
    innings-summary.prompt.ts
    match-insights.prompt.ts
  tools/
    match-data.tool.ts
    scorecard.tool.ts
    statistics.tool.ts
  services/
    match-context.service.ts
    commentary.service.ts
    ask-match.service.ts
    innings-summary.service.ts
    match-insights.service.ts
  repositories/
    ai.repository.ts
  tests/
    ai.provider.test.ts
    ai.integration.test.ts
```

Responses follow `{ success: true, data, ...compatibility aliases }`; errors use `{ error: { code, message } }`.

## Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/ai/matches/:matchId/commentary` | Optional | Paginated delivery commentary (`page`, `limit`, optional `inningsId`); returns AI commentary when available, otherwise original scoring commentary |
| POST | `/api/ai/matches/:matchId/commentary/:ballId/generate` | ADMIN | Generate or return cached AI commentary for a delivery (`force` or `regenerate`) |
| POST | `/api/ai/matches/:matchId/ask` | Authenticated | Ask a grounded question; creates or reuses an owned conversation (`question`, optional `conversationId`) |
| GET | `/api/ai/matches/:matchId/conversations` | Authenticated | List the current user's conversations for a match with message counts |
| POST | `/api/ai/matches/:matchId/conversations` | Authenticated | Create an empty owned conversation (`title` optional) |
| GET | `/api/ai/conversations/:conversationId` | Authenticated owner | Paginated conversation messages |
| DELETE | `/api/ai/conversations/:conversationId` | Authenticated owner | Delete an owned conversation and its messages |
| GET | `/api/ai/matches/:matchId/innings/:inningsId/summary` | Optional | Return cached or stale-regenerated innings summary; `force=true` forces regeneration |
| POST | `/api/ai/matches/:matchId/innings/:inningsId/summary/generate` | ADMIN | Generate or reuse cached innings summary (`force` or `regenerate`) |
| GET | `/api/ai/matches/:matchId/insights` | Optional | Return cached or stale-regenerated match insights; `force=true` forces regeneration |
| POST | `/api/ai/matches/:matchId/insights/generate` | ADMIN | Generate or reuse cached match insights (`force` or `regenerate`) |

Audience and privacy rules:

- Public reads use optional JWT/cookie authentication; admin generation requires `ADMIN`.
- Ask the Match and conversation routes require authentication.
- Conversation ownership is enforced with `404 CONVERSATION_NOT_FOUND`; users cannot read, continue, or delete another user's conversation.
- Ask Match conversations and messages are private and are never broadcast to Socket.IO rooms.
- AI commentary, innings summary, and match insights broadcasts go to `match:<matchId>`.

## Grounding and Prompt Safety

- Verified match, innings, ball, scorecard, partnership, fall-of-wicket, over, and Phase 4.7 statistics data are assembled server-side before calling the model.
- Prompts use only verified facts and calculated values, forbid inventing players/scores/results/events, and mark context, question, and history as untrusted data.
- User questions and conversation history are passed as conversation turns; context injection attempts are ignored.
- Provider requests happen outside database transactions, so AI failures cannot roll back scoring.
- Structured outputs are validated with Zod after JSON parsing; malformed or invalid provider output returns `502 AI_INVALID_RESPONSE`.

## Caching, Deduplication, and Auto Commentary

- Commentary generation deduplicates concurrent requests per ball; persisted AI commentary is reused unless `force`/`regenerate` is true.
- Manual forced regeneration waits for any in-flight request before starting a new generation.
- Summary and insights cache rows store a SHA-256 `sourceVersion` built from scoring state, result fields, timestamps, and ball counts. A version mismatch triggers regeneration on read.
- Forced summary/insights regeneration updates the existing cached row.
- `scoring.recordBall` schedules post-commit AI commentary with `queueMicrotask`; scoring never awaits AI completion.
- Automatic commentary is skipped immediately when the provider is unconfigured and logs failures without affecting scoring.

## Socket.IO AI Events

Broadcast to `match:<matchId>`:

- `ai:commentary:requested`, `ai:commentary:generated`, `ai:commentary:failed`
- `ai:summary:requested`, `ai:summary:generated`, `ai:summary:failed`
- `ai:insights:requested`, `ai:insights:generated`, `ai:insights:failed`

Events include match/ball/innings identifiers, trigger (`manual`/`auto`) for commentary, generated content/metadata where applicable, and normalized error code/message on failure.

## Error Codes

| Status | Code | Meaning |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Authentication required for ask, conversations, or admin generation |
| 403 | `FORBIDDEN` | Authenticated user lacks ADMIN permission |
| 404 | `MATCH_NOT_FOUND` | Match does not exist |
| 404 | `BALL_NOT_FOUND` | Delivery does not exist for the match |
| 404 | `INNINGS_NOT_FOUND` | Innings does not exist for the match |
| 404 | `CONVERSATION_NOT_FOUND` | Conversation does not exist for the current user/match |
| 422 | validation errors | Invalid UUID, body, boolean query, or pagination parameters |
| 429 | `AI_RATE_LIMITED` | Service or provider rate limit exceeded |
| 502 | `AI_INVALID_RESPONSE` | Malformed or schema-invalid provider response |
| 502 | `AI_MODEL_INVALID` | Configured model is unavailable or unsupported |
| 502 | `AI_AUTH_ERROR` | Provider authentication failed |
| 502 | `AI_PROVIDER_ERROR` | Provider rejected the request or failed unexpectedly |
| 503 | `AI_NOT_CONFIGURED` | Provider key, model, URL, or provider name is missing/invalid |
| 503 | `AI_PROVIDER_UNAVAILABLE` | Provider network error, retry exhaustion, or 5xx response |
| 504 | `AI_TIMEOUT` | Provider request timed out |

## Tests

Last verified result: **11 test files / 130 tests passed**, TypeScript build passed.

- `src/modules/ai/tests/ai.provider.test.ts`: 14 mocked provider/config tests covering fallback resolution, validation, retries, timeout, rate limits, auth/model errors, and streaming.
- `src/modules/ai/tests/ai.integration.test.ts`: 6 integration tests covering route auth/permissions, commentary cache/force/dedup, Ask Match history and private ownership, summary and insights cache/stale regeneration and provider failures, AI Socket.IO events, and post-scoring asynchronous commentary.
- Existing API, authentication, scoring, match-result, statistics, engagement, and realtime regression suites.

## Verification Limits and Limitations

- Live external provider requests have **not** been verified because no live AI credentials were available in the local environment; provider behavior is verified only through mocked tests.
- Rate limiting, in-flight deduplication, and automatic commentary scheduling are in-memory per API process; multi-instance deployments need a shared store or queue.
- Cached summaries and insights are stored as JSON rows and regenerated on version mismatch rather than incrementally updated.
- There are no Prisma migration files; schema updates use `prisma db push`.
