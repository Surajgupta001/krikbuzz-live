# 🏏 Krikbuzz Live

> **Every ball. Every moment. Live.**  
> A full-stack cricket platform for live ball-by-ball scoring, match analytics, fan predictions, real-time chat, notifications and AI-powered cricket insights.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Runtime-Bun-f9f1e1?logo=bun)](https://bun.sh/)
[![Express](https://img.shields.io/badge/API-Express%205-000000?logo=express)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/ORM-Prisma%207-2d3748?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169e1?logo=postgresql)](https://www.postgresql.org/)
[![Socket.IO](https://img.shields.io/badge/Realtime-Socket.IO-010101?logo=socketdotio)](https://socket.io/)
[![Vercel](https://img.shields.io/badge/Frontend%20Hosting-Vercel-000000?logo=vercel)](https://vercel.com/)

---

## Table of Contents

- [Overview](#overview)
- [Live Application](#live-application)
- [Product Highlights](#product-highlights)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Monorepo Structure](#monorepo-structure)
- [Application Request Flow](#application-request-flow)
- [Real-Time Architecture](#real-time-architecture)
- [Cricket Scoring Engine](#cricket-scoring-engine)
- [Statistics and Analytics](#statistics-and-analytics)
- [Predictions and Fan Engagement](#predictions-and-fan-engagement)
- [AI Features](#ai-features)
- [Database Design](#database-design)
- [Authentication and Authorization](#authentication-and-authorization)
- [API Overview](#api-overview)
- [Socket.IO Events](#socketio-events)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [Testing and Quality](#testing-and-quality)
- [Production Deployment](#production-deployment)
- [Engineering Challenges and Solutions](#engineering-challenges-and-solutions)
- [Security Considerations](#security-considerations)
- [Future Improvements](#future-improvements)
- [Learning Outcomes](#learning-outcomes)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**Krikbuzz Live** is a full-stack cricket platform designed to bring live match coverage and fan engagement into one application. It combines a real-time scoring engine with structured cricket statistics, match predictions, community chat and AI features grounded in match data.

The project is built as a **Bun-powered TypeScript monorepo**. The Next.js web application communicates with an Express API. PostgreSQL stores the persistent cricket and user data, Prisma provides database access, Redis supports infrastructure needs, and Socket.IO delivers real-time events to connected clients.

The application is designed around three cricket formats:

- **T20**
- **One Day International (ODI)**
- **Test cricket**

The scoring and result logic must respect format-specific rules rather than treating every match as a simple fixed-over game.

### Project goals

1. Build a complete cricket scoring backend instead of relying on static score data.
2. Deliver live score updates to multiple connected viewers.
3. Model teams, players, matches, innings and deliveries in a relational database.
4. Calculate player and team statistics from recorded match data.
5. Let fans participate through predictions, chat and reactions.
6. Add AI commentary and match assistance without allowing AI to become the source of truth for scores.
7. Deliver a responsive web experience and prepare the application for production hosting.

## Live Application

| Resource | URL |
|---|---|
| Web application | **[Add your Vercel production URL]** |
| Backend API | **[Add your production API URL]** |
| GitHub repository | https://github.com/Surajgupta001/krikbuzz-live |

> Replace the deployment placeholders above with the actual public URLs before publishing this README. Do not publish private service URLs, credentials or environment values.

---

## Product Highlights

### Live cricket experience
- Match discovery and match details.
- Ball-by-ball scoring.
- Innings and scorecard data.
- Batter, non-striker and bowler context.
- Wickets, extras, legal deliveries and over progression.
- Match status and result information.
- Live updates through Socket.IO.

### Cricket statistics
- Batting, bowling and fielding statistics.
- Player career profiles.
- Team performance summaries.
- Match analytics.
- Partnerships and fall of wickets.
- Over-by-over summaries.
- Format-aware leaderboards.

### Fan engagement
- Match winner predictions.
- Prediction locking and evaluation.
- Match-specific chat.
- Message reporting and moderation.
- Fan reactions.
- In-app notifications.

### AI cricket intelligence
- AI-generated ball commentary.
- Ask the Match assistant.
- Innings summaries.
- Match insights.
- Match-context retrieval to ground responses in recorded data.

### Administration
- Role-based access for fans and administrators.
- Match, team and player management.
- Scoring and match-result administration.
- Player of the Match assignment.
- Chat moderation and notification management.

---

## Technology Stack

The following versions are based on the repository's package manifests at the time this README was prepared. Check the lockfile and package manifests before upgrading dependencies.

### Frontend

| Technology | Purpose |
|---|---|
| Next.js 16 | React framework, routing and application rendering |
| React 19 | Component-based user interface |
| TypeScript | Static typing across frontend code |
| Tailwind CSS 4 | Utility-first styling |
| shadcn/ui / Base UI | Reusable interface components |
| Lucide React | Icons |
| Socket.IO Client | Real-time browser communication |
| React Hook Form | Form state management |
| next-themes | Theme management |
| Sonner | Toast notifications |

### Backend

| Technology | Purpose |
|---|---|
| Bun | JavaScript runtime, package manager and workspace tooling |
| TypeScript | Backend application language |
| Express 5 | REST API and middleware |
| Prisma 7 | ORM and database access |
| PostgreSQL | Persistent relational data |
| Redis | Cache and real-time infrastructure support |
| Socket.IO 4 | Bidirectional real-time communication |
| Zod 4 | Runtime validation and environment validation |
| jose | JWT creation and verification |
| Argon2 | Password hashing |
| Helmet | HTTP security headers |
| CORS | Cross-origin access control |
| Pino / pino-http | Structured application and HTTP logging |
| pg / Prisma PostgreSQL adapter | PostgreSQL connectivity |

### Development and infrastructure

- Bun workspaces for monorepo package management.
- Docker Compose for local PostgreSQL and Redis.
- Vitest for backend tests.
- Supertest for HTTP integration tests.
- Vercel for Next.js frontend hosting.
- Git and GitHub for source control.

---

## System Architecture

Krikbuzz Live separates the browser interface, HTTP API, real-time transport, business logic and persistence layer.

```mermaid
flowchart TB
    U[Cricket Fans / Admins] --> WEB[Next.js Web Application]
    WEB --> API[Express REST API]
    WEB <-->|Socket.IO| RT[Socket.IO Server]

    API --> AUTH[Authentication & Authorization]
    API --> MOD[Application Modules]
    MOD --> DB[(PostgreSQL)]
    MOD --> REDIS[(Redis)]
    MOD --> AI[AI Provider]

    RT --> AUTH
    RT --> CHAT[Chat / Engagement / Notification Handlers]
    RT --> DB
    RT --> REDIS

    MOD --> MATCH[Matches & Innings]
    MOD --> SCORE[Scoring Engine]
    MOD --> STATS[Statistics Engine]
    MOD --> PRED[Predictions]
    MOD --> AIF[AI Services]

    SCORE --> DB
    MATCH --> DB
    STATS --> DB
    PRED --> DB
    CHAT --> DB
    AIF --> DB
    AIF --> AI
```

### Architectural responsibilities

| Layer | Responsibility |
|---|---|
| Next.js frontend | Pages, user interactions, data presentation and client-side real-time updates |
| Express API | HTTP routing, validation, authentication and response handling |
| Domain modules | Match, scoring, statistics, predictions, chat, notifications and AI use cases |
| Prisma | Typed database queries and transactions |
| PostgreSQL | Durable application state and cricket records |
| Redis | Shared infrastructure capabilities where configured |
| Socket.IO | Live event delivery to connected clients |
| AI provider | Language generation based on retrieved match context |

### Deployment topology

The frontend is deployed through Vercel. The API, database and Redis must run on services compatible with their runtime and connection requirements. The API starts a Node HTTP server and attaches Socket.IO to that server; therefore, the deployed backend must support the application's persistent real-time connection model.

```mermaid
flowchart TB
    B[Browser / Mobile Browser] --> CDN[Vercel CDN]
    CDN --> NEXT[Next.js Application]

    NEXT -->|HTTPS REST| API[Production Express API]
    NEXT -->|WebSocket / polling| SOCKET[Socket.IO on API Server]

    API --> PG[(Managed PostgreSQL)]
    API --> R[(Managed Redis)]
    API --> LLM[External AI Provider]
    SOCKET --> R
    SOCKET --> PG
```

> The exact backend hosting provider, database provider, Redis provider, custom domain and production URLs should be filled in with the services actually used for your deployment. Vercel is the frontend hosting platform; do not assume a serverless function is equivalent to a persistent Socket.IO server.

---

## Monorepo Structure

The repository uses Bun workspaces:

```text
krikbuzz-live/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── migrations/
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── lib/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── matches/
│   │   │   │   ├── teams/
│   │   │   │   ├── players/
│   │   │   │   ├── innings/
│   │   │   │   ├── scoring/
│   │   │   │   ├── statistics/
│   │   │   │   ├── predictions/
│   │   │   │   ├── chat/
│   │   │   │   ├── notifications/
│   │   │   │   ├── engagement/
│   │   │   │   └── ai/
│   │   │   ├── realtime/
│   │   │   ├── routes/
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── tests/
│   │   ├── prisma.config.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/
│       ├── public/
│       ├── src/
│       │   ├── app/
│       │   ├── components/
│       │   ├── hooks/
│       │   ├── lib/
│       │   ├── providers/
│       │   ├── services/
│       │   ├── stores/
│       │   └── types/
│       ├── next.config.ts
│       └── package.json
│
├── packages/
│   └── shared/
├── docker-compose.yml
├── package.json
└── bun.lock
```

### Backend module conventions

Most backend features are organized by domain. A module typically contains some combination of:

- `*.routes.ts` — Express route definitions.
- `*.controller.ts` — HTTP request and response handling.
- `*.service.ts` — business rules and orchestration.
- `*.schema.ts` — Zod request validation.
- `*.types.ts` — TypeScript types.
- `*.errors.ts` — domain-specific errors.

The exact files differ by module. This separation keeps route handling, validation and domain logic from becoming one large controller.

### Important backend entry points

| File | Responsibility |
|---|---|
| `apps/api/src/server.ts` | Connects PostgreSQL and Redis, creates the HTTP server, initializes Socket.IO and starts listening |
| `apps/api/src/app.ts` | Configures Express middleware, mounts API routers and normalizes errors |
| `apps/api/src/config/env.ts` | Validates environment configuration with Zod |
| `apps/api/src/lib/prisma.ts` | Creates the Prisma client with the PostgreSQL adapter |
| `apps/api/src/realtime/socket.ts` | Initializes Socket.IO, authenticates socket clients and handles match rooms |
| `apps/api/prisma/schema.prisma` | Relational data model |
| `apps/api/prisma.config.ts` | Prisma 7 schema, migration, seed and datasource configuration |

---

## Application Request Flow

### REST request lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant Browser
    participant Express
    participant Middleware
    participant Controller
    participant Service
    participant Prisma
    participant DB as PostgreSQL

    Browser->>Express: HTTP request
    Express->>Middleware: CORS, Helmet, JSON, logging
    Middleware->>Controller: Route + authentication
    Controller->>Controller: Zod validation
    Controller->>Service: Validated input
    Service->>Prisma: Query / transaction
    Prisma->>DB: SQL
    DB-->>Prisma: Result
    Prisma-->>Service: Typed result
    Service-->>Controller: Domain result
    Controller-->>Browser: JSON response
```

### Express middleware and error handling

The API configures security headers, CORS, JSON body parsing, Pino HTTP logging and cookie parsing. Routes are mounted under `/api`. Zod validation errors and known domain errors are converted into structured JSON responses. Unexpected errors are logged and returned as a generic internal-server-error response.

---

## Real-Time Architecture

Socket.IO is attached to the same Node HTTP server used by Express. The current server authenticates a socket when a token is supplied, validates the user against the database, and joins authenticated users to a user-specific room. Match viewers can join a room using `match:join`.

Room conventions include:

- `match:<matchId>` — events for a specific match.
- `user:<userId>` — events addressed to a specific authenticated user.

The socket implementation registers chat, engagement and notification handlers and supports match room join/leave operations.

```mermaid
sequenceDiagram
    autonumber
    participant ClientA as Scoring Client
    participant API as Express / Scoring Service
    participant DB as PostgreSQL
    participant IO as Socket.IO
    participant ClientB as Match Viewer

    ClientB->>IO: Connect with auth token
    IO->>DB: Verify user
    DB-->>IO: User and role
    ClientB->>IO: match:join(matchId)
    IO-->>ClientB: Join acknowledgement

    ClientA->>API: Submit delivery
    API->>DB: Transaction: create ball + update innings
    DB-->>API: Commit
    API->>IO: Emit score event to match room
    IO-->>ClientB: score:updated
    ClientB->>API: Fetch refreshed scorecard if needed
    API-->>ClientB: Current authoritative score
```

**Important design principle:** PostgreSQL remains the source of truth. Socket.IO communicates changes; clients should be able to refresh from the API after reconnecting instead of assuming that no events were missed.

---

## Cricket Scoring Engine

The scoring engine records deliveries and updates innings state. A ball record includes:

- Match and innings references.
- Sequence, innings, over and ball-in-over.
- Striker, non-striker and bowler references.
- Batter runs and extras.
- Extra type and extra-specific run fields.
- Legal-delivery flag.
- Wicket flag and dismissal type.
- Dismissed player and fielder.
- Commentary.

### Delivery lifecycle

```mermaid
flowchart TD
    A[Receive scoring request] --> B[Validate innings and match]
    B --> C[Validate batter and bowler]
    C --> D[Validate extras and dismissal]
    D --> E[Calculate batter runs and extras]
    E --> F[Determine legal delivery]
    F --> G[Calculate total runs and wickets]
    G --> H[Update strike and over state]
    H --> I[Persist ball and innings in transaction]
    I --> J{Innings completed?}
    J -->|Yes| K[Mark innings complete]
    J -->|No| L[Keep innings in progress]
    K --> M[Emit committed events]
    L --> M
    M --> N[Clients update live view]
```

### Cricket rules represented in the domain

- Extras distinguish wides, no-balls, byes, leg-byes and penalty runs.
- Legal balls are tracked separately from total deliveries.
- Wickets have explicit dismissal types.
- Innings track batting and bowling teams, total runs, wickets and legal balls.
- Match formats include T20, ODI and Test.
- Test innings support declarations and match-specific innings sequencing.
- Match results distinguish team wins, ties, draws and no-results.

The scoring service should commit database changes before emitting the corresponding real-time event. This prevents clients from receiving an update for a delivery that failed to persist.

---

## Statistics and Analytics

The statistics module exposes player, team, match and leaderboard data. The core principle is to calculate statistics from recorded match and ball data rather than maintaining unsupported or fabricated career totals.

### Batting

Common calculations:

- Average = runs scored / dismissals.
- Strike rate = (runs scored / balls faced) × 100.
- Highest score, boundaries, milestones and not-outs.

### Bowling

Common calculations:

- Overs are represented using legal-ball counts, not decimal arithmetic.
- Economy = runs conceded / overs.
- Bowling average = runs conceded / wickets.
- Bowling strike rate = legal balls bowled / wickets.
- Byes and leg-byes are not charged to the bowler.
- Wides and no-ball penalties are treated according to the scoring model.

### Fielding

Fielding dismissals are derived from wicket records and fielder references. The current data model stores one `fielderId` per ball; it cannot fully represent every multi-fielder run-out contribution.

### Analytics endpoints

The statistics API includes player career, batting, bowling, fielding, recent performances and match history; team statistics and history; match analytics, innings analytics, partnerships, fall of wickets and over summaries; and discipline-based leaderboards.

---

## Predictions and Fan Engagement

### Predictions

The Prediction model links a user, match and predicted winning team. It stores a status of `PENDING`, `CORRECT` or `INCORRECT`, with evaluation timestamps. A unique constraint on `(userId, matchId)` prevents multiple prediction rows for the same user and match.

The application validates match state before accepting or changing predictions. Results are evaluated after the match result becomes available.

### Chat and moderation

Chat messages are persisted with user and match references. Moderation fields preserve deletion metadata, including who deleted a message, when it was deleted and the reason. Chat reports have statuses such as `OPEN`, `RESOLVED` and `DISMISSED`.

### Reactions

The schema includes match-level and user-level reaction aggregates. This allows reaction counts to be stored as aggregates rather than requiring a permanent row for every reaction event.

### Notifications

Notifications belong to a user and can optionally reference a match. They include a type, title, message, JSON data, read state and optional deduplication key.

---

## AI Features

The AI module is designed to make match information easier to understand. AI is not the authoritative scoring system.

### AI capabilities

1. **Ball commentary** — generate natural-language commentary using a committed delivery and its match context.
2. **Ask the Match** — answer questions using retrieved match and statistics data.
3. **Innings summaries** — summarize an innings using scorecard and delivery information.
4. **Match insights** — explain performance patterns and match context.

### Grounded AI flow

```mermaid
flowchart TD
    Q[User asks a cricket question] --> V[Validate user, match and request]
    V --> R[Retrieve relevant match context]
    R --> DB[(PostgreSQL and statistics services)]
    DB --> C[Build bounded structured context]
    C --> LLM[Configured AI provider]
    LLM --> G[Validate and format response]
    G --> A[Return answer to user]
    DB -. authoritative facts .-> G
    LLM -. cannot modify scores .-> DB
```

### AI reliability principles

- Retrieve match facts from the database before asking the model to explain them.
- Keep the actual score and result authoritative in PostgreSQL.
- Do not let generated text modify a delivery, score or result.
- Keep provider credentials on the backend.
- Handle provider errors and unavailable context explicitly.
- Avoid sending unrelated match or private conversation data to the model.

### AI API routes

- `GET /api/ai/matches/:matchId/commentary`
- `POST /api/ai/matches/:matchId/commentary/:ballId/generate`
- `POST /api/ai/matches/:matchId/ask`
- `GET /api/ai/matches/:matchId/conversations`
- `POST /api/ai/matches/:matchId/conversations`
- `GET /api/ai/conversations/:conversationId`
- `DELETE /api/ai/conversations/:conversationId`
- `GET /api/ai/matches/:matchId/innings/:inningsId/summary`
- `POST /api/ai/matches/:matchId/innings/:inningsId/summary/generate`
- `GET /api/ai/matches/:matchId/insights`
- `POST /api/ai/matches/:matchId/insights/generate`

---

## Database Design

PostgreSQL stores relational application state. Prisma 7 provides the schema and typed access through the PostgreSQL adapter.

### Main entities

| Model | Purpose |
|---|---|
| User | Account, credentials and FAN / ADMIN role |
| Team | Team identity and metadata |
| Player | Player profile, role and current team |
| Match | Fixture, teams, format, status and result |
| Innings | Batting/bowling sides, score, wickets and innings state |
| Ball | Delivery-level scoring, extras, wicket and commentary |
| Prediction | User prediction and evaluation |
| ChatMessage | Persistent match chat and moderation metadata |
| ChatReport | Fan reports and moderation resolution |
| MatchReactionAggregate | Match-wide reaction counts |
| UserReactionAggregate | Per-user reaction counts |
| Notification | User notifications and read state |
| AIConversation | User- and match-scoped AI conversation |
| AIMessage | Messages in an AI conversation |
| AICommentary | Generated delivery commentary |
| AIInningsSummary | Generated innings summary |
| AIInsights | Match insight record |

The schema also defines enums for roles, match status, match result, player role, innings status, extras, wickets, prediction status, moderation status, reaction types, notification types and AI message roles.

### Relationship overview

```mermaid
erDiagram
    USER ||--o{ PREDICTION : makes
    MATCH ||--o{ PREDICTION : receives
    TEAM ||--o{ PLAYER : currently_has
    MATCH ||--o{ INNINGS : contains
    TEAM ||--o{ INNINGS : bats
    TEAM ||--o{ INNINGS : bowls
    INNINGS ||--o{ BALL : records
    MATCH ||--o{ BALL : contains
    USER ||--o{ CHAT_MESSAGE : writes
    MATCH ||--o{ CHAT_MESSAGE : hosts
    CHAT_MESSAGE ||--o{ CHAT_REPORT : receives
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AI_CONVERSATION : owns
    MATCH ||--o{ AI_CONVERSATION : contextualizes
    AI_CONVERSATION ||--o{ AI_MESSAGE : contains
    PLAYER ||--o{ BALL : bats
    PLAYER ||--o{ BALL : bowls
    PLAYER ||--o{ MATCH : wins_award
```

> This is a high-level relationship view. The Prisma schema is the authoritative source for optional relations, relation names, indexes and referential actions.

### Data integrity

Notable schema constraints include:

- Unique user email.
- Unique team name and short name.
- Unique innings number per match.
- Unique ball sequence per match.
- Unique prediction per user and match.
- Unique reaction aggregate per match and reaction type.
- Unique user reaction aggregate per user, match and reaction type.
- Unique report per user and message.
- Notification deduplication by user and dedupe key where a key is supplied.

---

## Authentication and Authorization

The backend supports two roles:

- `FAN`
- `ADMIN`

Authentication uses signed JWT access tokens. Passwords are hashed with Argon2. The API uses authentication middleware for protected endpoints and authorization middleware for role-restricted operations.

Socket authentication accepts a token from the handshake auth payload, an Authorization header or the configured access cookie. When a token is present, the socket verifies it and checks that the user still exists and has the expected role.

Public routes and optional-authentication routes are used where appropriate. Frontend route protection is a user-experience layer; the backend remains responsible for enforcing authorization.

---

## API Overview

The API is mounted under `/api`.

| Prefix | Responsibility |
|---|---|
| `/api/health` | Health checks |
| `/api/auth` | Registration, login and authentication |
| `/api/matches` | Match management and discovery |
| `/api/teams` | Team management |
| `/api/players` | Player management |
| `/api/innings` | Innings lifecycle |
| `/api/scoring` | Ball recording, scorecards and scoring operations |
| `/api/statistics` | Player, team, match and leaderboard statistics |
| `/api/predictions` | Match predictions and prediction history |
| `/api/chat` | Match chat and moderation |
| `/api/notifications` | User notifications |
| `/api/engagement` | Engagement data |
| `/api/ai` | Commentary, Ask the Match, summaries and insights |

### Response and validation conventions

- Request input is validated with Zod.
- Authentication is applied at route or router level.
- Domain errors carry HTTP status information.
- Validation failures return a structured error response.
- Unknown routes return a not-found response.
- Unexpected errors are logged and returned without leaking internal details.

For exact request bodies, query parameters and response shapes, refer to each module's schema, controller and service. Do not treat this overview as a replacement for generated OpenAPI documentation.

---

## Socket.IO Events

The backend initializes Socket.IO from `apps/api/src/realtime/socket.ts`. Existing handlers are registered for chat, engagement and notifications, with match room join/leave support.

### Match room lifecycle

| Event | Direction | Purpose |
|---|---|---|
| `match:join` | Client → Server | Join a match room and receive acknowledgement |
| `match:leave` | Client → Server | Leave a match room |

### Scoring event families

The scoring implementation emits events for score updates, wickets, boundaries, over completion, innings completion and score corrections. Event names used by the scoring layer include:

- `score:updated`
- `wicket:fallen`
- `boundary:four`
- `boundary:six`
- `over:completed`
- `innings:completed`
- `score:corrected`

Other event families are used for chat, reactions, notifications and AI features. Check the corresponding socket handler and emitter files for the exact payload contracts before building another client.

---

## Getting Started

### Prerequisites

Install the following:

- [Bun](https://bun.sh/) — repository uses Bun 1.3.14 in the web workspace manifest.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — for local PostgreSQL and Redis.
- [Git](https://git-scm.com/).
- A configured AI provider account if you want to exercise live AI generation.

### 1. Clone the repository

```bash
git clone https://github.com/Surajgupta001/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Install dependencies

```bash
bun install
```

### 3. Configure environment variables

Create the API environment file using the API example file if one is present, or create `apps/api/.env` based on the variables listed below.

Create the frontend environment file according to the frontend API client configuration. Do not guess variable names: inspect `apps/web/src/lib/api.ts` and the socket client implementation.

Never commit real credentials.

### 4. Start local infrastructure

The repository's Docker Compose configuration exposes PostgreSQL on host port **5433** and Redis on host port **6380**.

```bash
docker compose up -d
docker compose ps
```

Local PostgreSQL defaults in the checked-in development compose file:

- Database: `krikbuzz`
- User: `krikbuzz`
- Host port: `5433)

Local Redis host port: `6380`.

These are development defaults only. Change credentials before any shared or public deployment.

### 5. Configure the database URL

For the supplied local Docker Compose defaults, the database URL follows this pattern:

```env
DATABASE_URL="postgresql://krikbuzz:<LOCAL_PASSWORD>@localhost:5433/krikbuzz"
REDIS_URL="redis://localhost:6380"
```

Use the actual local password configured in your environment. Do not copy production credentials into this file.

### 6. Generate Prisma Client and apply migrations

Run from the repository root:

```bash
bun run --cwd apps/api db:generate
```

For a local development database, use the migration workflow already present in the repository. Inspect the available scripts and migration history before applying changes. The root script `db:push` uses Prisma db push and is intended for local schema synchronization, not production migration management.

For production, use the migration deployment process described below.

### 7. Start the application

From the root:

```bash
bun run dev
```

The root workspace scripts start the web and API applications in parallel.

Default local endpoints:

| Service | URL |
|---|---|
| Next.js frontend | http://localhost:3000 |
| Express API | http://localhost:4000 |
| API health | http://localhost:4000/api/health |
| PostgreSQL | localhost:5433 |
| Redis | localhost:6380 |

---

## Environment Variables

### Backend

The backend validates its environment using Zod in `apps/api/src/config/env.ts`.

| Variable | Required | Purpose |
|---|---:|---|
| `NODE_ENV` | No | Runtime mode; defaults to development |
| `API_PORT` | No | API port; defaults to 4000 |
| `API_HOST` | No | Bind host; defaults to 0.0.0.0 |
| `DATABASE_URL` | Yes | PostgreSQL connection URL |
| `REDIS_URL` | Yes | Redis connection URL |
| `WEB_ORIGIN` | No | Allowed web origin; defaults to localhost:3000 |
| `JWT_SECRET` | Yes | JWT signing secret; minimum 32 characters |
| `JWT_ISSUER` | No | JWT issuer |
| `JWT_AUDIENCE` | No | JWT audience |
| `JWT_EXPIRES_IN` | No | Access token lifetime |
| `AI_PROVIDER` | Optional | Configured AI provider |
| `AI_API_KEY` | Optional | Provider credential |
| `AI_MODEL` | Optional | Model identifier |
| `AI_BASE_URL` | Optional | Provider-compatible API base URL |
| `AI_TIMEOUT_MS` | Optional | AI request timeout |
| `AI_MAX_TOKENS` | Optional | Maximum generated tokens |
| `AI_TEMPERATURE` | Optional | Generation temperature |
| `AI_MAX_RETRIES` | Optional | Retry count |
| `AI_RETRY_DELAY_MS` | Optional | Retry delay |
| `AI_RATE_LIMIT_MAX` | Optional | AI rate-limit maximum |
| `AI_RATE_LIMIT_WINDOW_MS` | Optional | AI rate-limit window |
| `GROQ_API_KEY` | Optional | Groq credential if used by provider implementation |
| `GROQ_MODEL` | Optional | Groq model if used |
| `OPENAI_API_KEY` | Optional | OpenAI credential if used |

The AI provider implementation determines which provider-specific variables are actually needed. Do not set every optional key unless the configured provider uses it.

### Frontend

Document the exact frontend variables from the current API and Socket.IO client implementation before deployment. Public Next.js variables must never contain secrets. Typical configuration concepts include the public API base URL and public Socket.IO URL, but the actual variable names in the code are authoritative.

---

## Database Setup

Prisma 7 configuration is in `apps/api/prisma.config.ts`. It points to:

- Schema: `prisma/schema.prisma`
- Migrations: `prisma/migrations`
- Seed command: `bun run prisma/seed.ts`

The generated client is configured with the `prisma-client` generator and output path `src/generated/prisma`. The Prisma client uses `@prisma/adapter-pg`.

Useful commands:

```bash
# Generate Prisma Client
bun run --cwd apps/api db:generate

# Open Prisma Studio
bun run --cwd apps/api db:studio

# Seed local development data
bun run --cwd apps/api db:seed
```

> Only seed a database when you understand what the seed script writes. Never run development seed or destructive database commands against production without a reviewed data plan.

---

## Running the Application

### Root scripts

| Command | Purpose |
|---|---|
| `bun run dev` | Run frontend and API in parallel |
| `bun run dev:web` | Run Next.js |
| `bun run dev:api` | Run Express API |
| `bun run build` | Build web and API |
| `bun run build:web` | Build frontend |
| `bun run build:api` | Build backend |
| `bun run lint:web` | Lint frontend |
| `bun run db:generate` | Generate Prisma Client |
| `bun run db:push` | Push local schema to database |
| `bun run db:seed` | Run seed script |
| `bun run db:studio` | Open Prisma Studio |
| `bun run infra:up` | Start Docker infrastructure |
| `bun run infra:down` | Stop Docker infrastructure |
| `bun run infra:logs` | Follow Docker logs |

### Workspace-specific scripts

Backend:

```bash
bun run --cwd apps/api build
bun run --cwd apps/api test
bun run --cwd apps/api start
```

Frontend:

```bash
bun run --cwd apps/web dev
bun run --cwd apps/web build
bun run --cwd apps/web start
bun run --cwd apps/web lint
```

---

## Testing and Quality

The API package defines Vitest tests under `src` and includes Supertest for HTTP testing.

Recommended pre-release checks:

```bash
bun install --frozen-lockfile
bun run --cwd apps/api db:generate
bun run --cwd apps/api test
bun run --cwd apps/api build
bun run --cwd apps/web lint
bun run --cwd apps/web build
```

Also verify the following manually or through end-to-end tests:

- Registration, login, logout and protected routes.
- FAN and ADMIN authorization.
- Match creation and updates.
- Innings creation and innings sequencing.
- Legal and illegal deliveries, extras and wickets.
- Score corrections and undo.
- T20, ODI and Test result cases.
- Player and team statistics.
- Prediction creation, locking and evaluation.
- Chat, reports and moderation.
- Notification ownership and read status.
- AI context grounding and provider failure behavior.
- Socket.IO reconnect and multi-client event delivery.
- Mobile and desktop layouts.

Do not describe a test as passing unless it has actually been run in the target environment.

---

## Production Deployment

### Frontend on Vercel

1. Import the GitHub repository into Vercel.
2. Configure the project root directory as `apps/web`.
3. Keep the Bun workspace and lockfile available to the build process.
4. Configure frontend production environment variables.
5. Configure Preview variables separately from Production.
6. Deploy a Preview build and verify API integration.
7. Promote to Production after smoke tests.
8. Add the custom domain if configured.

Official documentation:
- [Vercel monorepos](https://vercel.com/docs/monorepos)
- [Next.js on Vercel](https://vercel.com/docs/frameworks/nextjs)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)

### Backend, PostgreSQL and Redis

The backend entry point creates a Node HTTP server, connects to PostgreSQL and Redis, attaches Socket.IO and listens for HTTP traffic. Deploy it to a runtime that supports the required long-lived server and WebSocket behavior. If using a serverless backend, independently verify WebSocket lifecycle, reconnect behavior, multi-instance event delivery and background processing; do not infer support from successful REST requests alone.

Use managed PostgreSQL and Redis services for production. Configure TLS/SSL and connection pooling according to the providers' instructions.

### Production database migrations

Use the existing Prisma migration history and apply migrations as a controlled release step:

```bash
bunx prisma migrate deploy
```

Run this from the API workspace with the production environment loaded and the correct Prisma configuration. Do not use `prisma migrate dev`, `prisma db push` or destructive reset commands against production.

### Production checklist

- [ ] Frontend deployed to Vercel.
- [ ] Backend deployed to a compatible production runtime.
- [ ] Production PostgreSQL provisioned and secured.
- [ ] Production Redis provisioned and secured.
- [ ] Environment variables configured independently per environment.
- [ ] Database migrations applied.
- [ ] CORS restricted to the correct frontend origin.
- [ ] HTTPS enabled.
- [ ] Socket.IO authentication and reconnect tested.
- [ ] Multiple clients receive the same match updates.
- [ ] AI provider credentials stored only on the backend.
- [ ] Health checks and structured logs verified.
- [ ] Database backups and restore procedure documented.
- [ ] Production smoke tests passed.

---

## Engineering Challenges and Solutions

The following are the main engineering problems this system is designed to handle. They describe the technical complexity of the implementation; adapt the wording to your own development experience before using them as a personal interview story.

### 1. Modeling cricket rules correctly

**Challenge:** Cricket scoring is not simply adding runs to a total. Wides and no-balls affect legal-ball counts differently from byes and leg-byes. Wicket eligibility also depends on dismissal type.

**Approach:** Store delivery-level data, explicit extra types, legal-delivery state and wicket types. Calculate innings totals and state transitions from the delivery record rather than relying on a manually edited total.

### 2. Supporting multiple match formats

**Challenge:** T20 and ODI matches have over limits, while Test cricket uses multiple innings, declarations and draw outcomes.

**Approach:** Keep match format and innings state explicit. Separate match-result logic from the basic delivery calculation and represent wins, ties, draws and no-results distinctly.

### 3. Keeping real-time clients consistent

**Challenge:** A live match can have many viewers. Clients can disconnect, reconnect or miss an event.

**Approach:** Persist scoring changes first, then emit Socket.IO events to match-specific rooms. Treat REST/database state as authoritative and refresh the match snapshot after reconnecting.

### 4. Avoiding incorrect player statistics

**Challenge:** Career statistics must account for not-outs, dismissals, legal balls, bowler-charged runs and player participation. A player may also change teams.

**Approach:** Derive statistics from match and ball records, preserve player references in historical deliveries, and distinguish current team membership from historical participation.

### 5. Making AI answers trustworthy

**Challenge:** A language model can produce plausible but incorrect scores, player names or match events.

**Approach:** Retrieve relevant facts from the database and statistics services first. Use the model to explain retrieved information, not to invent authoritative scores or modify match state.

### 6. Combining REST and WebSocket infrastructure

**Challenge:** HTTP request/response APIs and long-lived socket connections have different lifecycle and scaling requirements.

**Approach:** Keep REST controllers and Socket.IO event handlers separate while sharing domain services and the same persistent data source. Validate the production host against actual WebSocket requirements.

### 7. Protecting user-generated content

**Challenge:** Match chat and reactions create opportunities for spam, abuse and unauthorized moderation.

**Approach:** Authenticate write operations, scope messages to matches and users, validate input, rate-limit actions and preserve moderation metadata.

### 8. Deploying a monorepo

**Challenge:** A frontend hosted independently from the API must still resolve workspace dependencies and use the correct environment-specific API and socket URLs.

**Approach:** Configure the Vercel project root and workspace-aware installation/build settings. Keep frontend public configuration separate from backend secrets and verify Preview and Production independently.

---

## Security Considerations

- Hash passwords with Argon2; never store plaintext passwords.
- Keep JWT secrets and AI provider credentials server-side.
- Validate request payloads using Zod.
- Enforce ADMIN authorization on privileged operations.
- Scope private conversations, notifications and user records to their owner.
- Restrict CORS to trusted origins in production.
- Use Helmet and safe error responses.
- Apply rate limits to authentication, chat, predictions and AI endpoints.
- Avoid logging credentials, access tokens or private conversation contents.
- Use TLS for production database and Redis connections.
- Keep dependencies and runtime versions updated through reviewed upgrades.

---

## Future Improvements

Potential improvements for future iterations:

- OpenAPI / Swagger API documentation.
- More comprehensive end-to-end browser coverage.
- Dedicated background job processing for expensive AI generation.
- Distributed Socket.IO adapter and horizontal scaling verification.
- Advanced observability with metrics and tracing.
- Automated database backup verification.
- Tournament and series management.
- Player comparison and advanced visual analytics.
- Internationalization and accessibility audits.
- More detailed cricket rules and edge-case test fixtures.

---

## Learning Outcomes

Building Krikbuzz Live brings together several full-stack engineering disciplines:

- Designing a TypeScript monorepo with Bun workspaces.
- Building modular REST APIs with Express.
- Modeling relational data with PostgreSQL and Prisma.
- Implementing authentication and role-based access control.
- Translating cricket rules into transactional backend logic.
- Designing real-time communication with Socket.IO.
- Calculating analytics from event-level data.
- Building user engagement features with persistence and moderation.
- Integrating LLMs with retrieved, database-grounded context.
- Deploying a Next.js application through Vercel.
- Handling production configuration, migrations and operational concerns.

---

## Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Follow the existing module and naming conventions.
4. Add or update tests for behavior changes.
5. Run the relevant build, lint and test commands.
6. Open a pull request with a clear description.

For cricket scoring changes, include the match format and delivery scenario covered by the change.

---

## License

No license file was found at the repository root when this README was prepared. Add a `LICENSE` file and update this section before presenting the project as open source. Until then, do not assume that others have permission to reuse the code.

---

<p align="center">
  <strong>Krikbuzz Live — Every ball. Every moment. Live.</strong><br/>
  Built with TypeScript, Bun, Next.js, Express, PostgreSQL, Prisma and Socket.IO.
</p>
