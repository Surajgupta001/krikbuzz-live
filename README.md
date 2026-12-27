# 🏏 Krikbuzz Live

### Every Ball. Every Moment. Live.

**A Full-Stack Real-Time Cricket Scoring, Statistics, AI Insights & Fan Engagement Platform.**

Krikbuzz Live is a full-stack cricket platform designed to deliver real-time match experiences, ball-by-ball scoring, player and team statistics, AI-powered commentary, match predictions, fan engagement, and live match discussions.

Built using a modern monorepo architecture, the platform combines a Next.js frontend, Express.js backend, PostgreSQL database, Prisma ORM, Redis, Socket.IO, and AI integrations through Groq and OpenAI.

The application is designed around modular backend architecture, real-time communication, structured data management, secure authentication, and an extensible feature-based design.

---

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. Key Features](#2-key-features)
- [3. Technology Stack](#3-technology-stack)
- [4. System Architecture](#4-system-architecture)
- [5. Monorepo Structure](#5-monorepo-structure)
- [6. Application Architecture](#6-application-architecture)
- [7. Database Architecture](#7-database-architecture)
- [8. Authentication and Security](#8-authentication-and-security)
- [9. Cricket Scoring Engine](#9-cricket-scoring-engine)
- [10. Real-Time Communication](#10-real-time-communication)
- [11. AI Integration](#11-ai-integration)
- [12. Application Modules](#12-application-modules)
- [13. REST API Architecture](#13-rest-api-architecture)
- [14. Frontend Architecture](#14-frontend-architecture)
- [15. Application Workflows](#15-application-workflows)
- [16. Engineering Challenges and Solutions](#16-engineering-challenges-and-solutions)
- [17. Technical Decisions and Trade-offs](#17-technical-decisions-and-trade-offs)
- [18. Installation and Local Development](#18-installation-and-local-development)
- [19. Environment Configuration](#19-environment-configuration)
- [20. Testing and Code Quality](#20-testing-and-code-quality)
- [21. Vercel Deployment](#21-vercel-deployment)
- [22. Deployment Architecture](#22-deployment-architecture)
- [23. Performance and Scalability](#23-performance-and-scalability)
- [24. Development Roadmap](#24-development-roadmap)
- [25. Future Improvements](#25-future-improvements)
- [26. Contribution Guidelines](#26-contribution-guidelines)
- [27. Author](#27-author)

---

# 1. Project Overview

Krikbuzz Live is a real-time cricket platform that brings together cricket match management, live scoring, statistics, AI-powered insights, and fan engagement.

Traditional score applications primarily focus on displaying match scores. Krikbuzz Live extends this experience by combining several interconnected systems:

- Real-time cricket scoring.
- Match and innings management.
- Team and player directories.
- Batting, bowling, and fielding statistics.
- Match winner predictions.
- Live fan chat.
- Match reactions and engagement.
- User notifications.
- AI-generated cricket commentary.
- AI innings summaries.
- AI match insights.
- AI-powered conversations.

The platform follows a modular full-stack architecture in which the frontend, backend, shared package, database, and real-time infrastructure have separate responsibilities.

### Core Objectives

1. Deliver live cricket scoring and match updates.
2. Maintain structured match, innings, player, and team information.
3. Provide secure user authentication and role-based access.
4. Support real-time fan communication.
5. Generate AI-assisted cricket commentary and insights.
6. Provide statistics and match-related analytics.
7. Maintain a modular architecture that can be extended.

## Project at a Glance

| Property          | Details                             |
| ----------------- | ----------------------------------- |
| Project           | Krikbuzz Live                       |
| Category          | Sports Technology / Cricket         |
| Architecture      | Full-stack monorepo                 |
| Runtime           | Bun                                 |
| Frontend          | Next.js 16                          |
| Backend           | Express.js 5                        |
| Database          | PostgreSQL 17                       |
| ORM               | Prisma 7                            |
| Cache and Pub/Sub | Redis 7                             |
| Real-Time         | Socket.IO                           |
| Authentication    | JWT, jose, Argon2                   |
| AI Providers      | Groq / OpenAI                       |
| Frontend Hosting  | Vercel                              |
| API Hosting       | Persistent Node/Bun-compatible host |

---

# 2. Key Features

## 2.1 Authentication and User Management

- User registration.
- User login and logout.
- JWT-based authentication.
- HTTP-only cookie authentication.
- Bearer token authentication.
- Token refresh.
- Password hashing using Argon2.
- Role-based access using FAN and ADMIN roles.
- User profile and dashboard.

## 2.2 Match Management

- Create and manage cricket matches.
- Schedule matches.
- Manage match status.
- Retrieve match information.
- Calculate match results.
- Manage player of the match.

## 2.3 Team and Player Management

- Team directory.
- Player directory.
- Team information.
- Player roles.
- Player statistics.

## 2.4 Live Cricket Scoring

- Innings management.
- Ball-by-ball scoring.
- Runs and extras.
- Wickets.
- Match state tracking.
- Scorecards.
- Live match subscriptions.

## 2.5 Statistics and Analytics

- Batting statistics.
- Bowling statistics.
- Fielding statistics.
- Player leaderboards.
- Match-related statistics.

## 2.6 Fan Engagement

- Match chat.
- Chat reporting.
- Chat moderation.
- Match reactions.
- Reaction aggregates.
- User engagement.

## 2.7 Predictions

- Match winner predictions.
- User predictions.
- Prediction-related notifications.

## 2.8 Notifications

- Match started.
- Match completed.
- Innings started.
- Wicket fallen.
- Match result.
- Prediction result.
- Player of the match.

## 2.9 AI Features

- AI-generated ball-by-ball commentary.
- AI innings summaries.
- AI match insights.
- AI chat conversations.
- AI usage tracking.
- Token and latency logging.
- Groq and OpenAI provider support.

---

# 3. Technology Stack

Krikbuzz Live uses a modern TypeScript-oriented technology stack.

## 3.1 Complete Stack

| Layer            | Technology     | Version                  |
| ---------------- | -------------- | ------------------------ |
| Runtime          | Bun            | 1.3.14                   |
| Monorepo         | Bun Workspaces | Native                   |
| Backend          | Express.js     | 5.3.0                    |
| Frontend         | Next.js        | 16.5.3                   |
| UI               | React          | 19.3.1                   |
| Language         | TypeScript     | Repository configuration |
| Database         | PostgreSQL     | 17                       |
| ORM              | Prisma         | 7                        |
| Cache            | Redis          | 7                        |
| Redis Client     | ioredis        | Repository dependency    |
| Real-Time        | Socket.IO      | 4.8.4                    |
| Authentication   | jose           | Repository dependency    |
| Password Hashing | Argon2         | Repository dependency    |
| Styling          | Tailwind CSS   | 4.3.3                    |
| UI Primitives    | @base-ui/react | 1.10.0                   |
| Validation       | Zod            | 4.6.7                    |
| Logging          | Pino           | 10.4.0                   |
| AI Providers     | Groq / OpenAI  | Configurable             |
| Testing          | Vitest         | Repository dependency    |
| Infrastructure   | Neon + Upstash | Managed cloud services   |
| Frontend Hosting | Vercel         | —                        |

## 3.2 Why These Technologies Are Used

### Bun

Bun is the JavaScript runtime and package manager used by the monorepo.

Responsibilities:

- Dependency installation.
- Workspace management.
- Running development scripts.
- Executing project commands.
- Managing multiple applications.

### Bun Workspaces

The project uses a monorepo structure with:

- `apps/api`
- `apps/web`
- `packages/shared`

This makes it possible to maintain multiple applications and reusable code within one repository.

### Express.js

Express.js powers the backend API.

Responsibilities:

- HTTP request handling.
- Middleware execution.
- API routing.
- Authentication integration.
- Business module integration.
- Error handling.

### Next.js

Next.js powers the frontend using the App Router.

Responsibilities:

- Page routing.
- React rendering.
- User interfaces.
- Application navigation.
- Frontend integration with backend services.

### PostgreSQL

PostgreSQL is the primary relational database.

It stores structured application information, including:

- Users.
- Teams.
- Players.
- Matches.
- Innings.
- Balls.
- Predictions.
- Chat messages.
- Notifications.
- AI conversations and outputs.

### Prisma ORM

Prisma provides structured database access.

Responsibilities:

- Database models.
- Type-safe queries.
- Relational data access.
- Database client generation.
- Database operations.

### Redis

Redis supports:

- Caching and shared infrastructure.
- Rate limiting.
- Socket.IO cross-instance communication through its Redis adapter.

### Socket.IO

Socket.IO enables bidirectional real-time communication between connected clients and the backend.

### Zod

Zod is used for validation, including environment configuration validation.

### Pino

Pino provides structured logging for backend operations.

### jose and Argon2

- `jose` supports JWT-related authentication.
- `argon2` provides password hashing.

### Groq and OpenAI

These providers power the application's AI functionality through configurable provider integration.

---

# 4. System Architecture

Krikbuzz Live uses a modular monorepo architecture with separately deployed frontend and backend applications.

## 4.1 High-Level Architecture

```mermaid
flowchart TB
    USER["User / Browser"]

    subgraph FRONTEND["Frontend Layer"]
        NEXT["Next.js 16"]
        REACT["React 19"]
        AUTHUI["Authentication Provider"]
        SOCKETCLIENT["Socket.IO Client"]
        APICLIENT["Typed API Client"]
    end

    subgraph BACKEND["Backend Layer"]
        EXPRESS["Express.js 5"]
        MIDDLEWARE["Middleware"]
        ROUTES["API Routes"]
        MODULES["Feature Modules"]
        SOCKET["Socket.IO Server"]
        EMITTERS["Socket Emitters"]
    end

    subgraph DATA["Data Layer"]
        PRISMA["Prisma ORM"]
        POSTGRES[("PostgreSQL 17")]
        REDIS[("Redis 7")]
    end

    subgraph AI["AI Layer"]
        AISERVICE["AI Service"]
        GROQ["Groq"]
        OPENAI["OpenAI"]
    end

    SHARED["@krikbuzz/shared"]

    USER --> NEXT
    NEXT --> REACT
    REACT --> AUTHUI
    REACT --> APICLIENT
    REACT --> SOCKETCLIENT

    APICLIENT -->|"HTTP / JSON"| EXPRESS
    SOCKETCLIENT <-->|"WebSocket / Polling"| SOCKET

    EXPRESS --> MIDDLEWARE
    MIDDLEWARE --> ROUTES
    ROUTES --> MODULES
    MODULES --> PRISMA
    PRISMA --> POSTGRES

    MODULES --> REDIS
    SOCKET --> REDIS
    SOCKET --> EMITTERS

    MODULES --> AISERVICE
    AISERVICE --> GROQ
    AISERVICE --> OPENAI

    NEXT -.-> SHARED
    EXPRESS -.-> SHARED
```

The frontend communicates with the backend using HTTP APIs and Socket.IO.

The backend handles application business logic and database operations. Redis provides shared infrastructure, while AI services communicate with configured external providers.

The shared package provides reusable types and utilities across applications.

## 4.2 Monorepo Architecture

```mermaid
flowchart TB
    ROOT["Krikbuzz Live Repository"]
    ROOT --> WORKSPACE["Bun Workspaces"]

    WORKSPACE --> API["apps/api"]
    WORKSPACE --> WEB["apps/web"]
    WORKSPACE --> SHARED["packages/shared"]

    API --> APISRC["src"]
    APISRC --> MODULES["modules"]
    APISRC --> REALTIME["realtime"]
    APISRC --> LIB["lib"]
    APISRC --> CONFIG["config"]

    API --> SCHEMA["prisma/schema.prisma"]

    WEB --> WEBAPP["src/app"]
    WEB --> COMPONENTS["src/components"]
    WEB --> WEBLIB["src/lib"]

    ROOT --> SEED["prisma/seed.ts"]
    ROOT --> DEPLOY["deployment"]
```

## 4.3 Request Lifecycle

```mermaid
flowchart TD
    A["User Action"] --> B["Next.js Frontend"]
    B --> C["API Client"]
    C --> D["HTTP Request"]
    D --> E["Express Application"]
    E --> F["Middleware"]
    F --> G["API Route"]
    G --> H["Feature Module"]
    H --> I["Business Logic"]
    I --> J["Prisma ORM"]
    J --> K[("PostgreSQL")]
    K --> L["API Response"]
    L --> M["Frontend State Update"]
    M --> N["Updated UI"]
```

---

# 5. Monorepo Structure

The repository is organized into independent applications and shared packages.

```text
krikbuzz-live/
│
├── apps/
│   │
│   ├── api/
│   │   ├── src/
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
│   │   │   │
│   │   │   ├── realtime/
│   │   │   │   ├── socket.ts
│   │   │   │   ├── emitters.ts
│   │   │   │   ├── chat.socket.ts
│   │   │   │   ├── engagement.socket.ts
│   │   │   │   └── notification.socket.ts
│   │   │   │
│   │   │   ├── lib/
│   │   │   │   ├── prisma.ts
│   │   │   │   ├── redis.ts
│   │   │   │   ├── rate-limit.ts
│   │   │   │   └── logger.ts
│   │   │   │
│   │   │   ├── config/
│   │   │   │   └── env.ts
│   │   │   │
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   │
│   │   └── prisma/
│   │       └── schema.prisma
│   │
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   ├── components/
│       │   └── lib/
│       │       ├── api.ts
│       │       ├── types.ts
│       │       ├── format.ts
│       │       └── utils.ts
│       │
│       └── vercel.json
│
├── packages/
│   └── shared/
│
├── prisma/
│   └── seed.ts
│
├── deployment/

├── package.json
├── bun.lock
└── README.md
```

_This tree highlights the documented structure; inspect the repository for additional files and nested modules._

## 5.1 Backend Directory Responsibilities

| Directory   | Responsibility                      |
| ----------- | ----------------------------------- |
| `modules/`  | Feature-specific backend logic      |
| `realtime/` | Socket.IO server and event handlers |
| `lib/`      | Shared backend infrastructure       |
| `config/`   | Environment validation              |
| `prisma/`   | Database schema                     |

### Important Backend Files

| File                   | Responsibility                           |
| ---------------------- | ---------------------------------------- |
| `app.ts`               | Express application and middleware setup |
| `server.ts`            | Server bootstrap and graceful shutdown   |
| `config/env.ts`        | Zod environment validation               |
| `lib/prisma.ts`        | Prisma client                            |
| `lib/redis.ts`         | Redis connection                         |
| `lib/rate-limit.ts`    | Redis-based rate limiting                |
| `lib/logger.ts`        | Pino logging                             |
| `realtime/socket.ts`   | Socket.IO initialization                 |
| `realtime/emitters.ts` | Reusable event emitters                  |

## 5.2 Frontend Directory Responsibilities

| Directory     | Responsibility                    |
| ------------- | --------------------------------- |
| `app/`        | Next.js routes and pages          |
| `components/` | Reusable React components         |
| `lib/`        | API, types, formatting, utilities |

### Important Frontend Files

- `api.ts`: Typed API communication through `apiFetch()`.
- `types.ts`: TypeScript application types.
- `format.ts`: Formatting helpers.
- `utils.ts`: General-purpose utilities.
- `socket-provider`: Socket.IO client connection.
- `auth-provider`: Authentication state.
- `providers`: Combined provider wrapper.

---

# 6. Application Architecture

## 6.1 Backend Architecture

The Express backend uses feature-oriented modular organization.

```mermaid
flowchart TD
    CLIENT["Frontend Client"]
    APP["Express app.ts"]

    CLIENT --> APP

    APP --> SECURITY["Security Middleware"]
    SECURITY --> VALIDATION["Request / Environment Validation"]
    VALIDATION --> ROUTES["API Routes"]

    ROUTES --> AUTH["Auth Module"]
    ROUTES --> MATCHES["Matches Module"]
    ROUTES --> SCORING["Scoring Module"]
    ROUTES --> STATISTICS["Statistics Module"]
    ROUTES --> CHAT["Chat Module"]
    ROUTES --> AI["AI Module"]

    AUTH --> DB["Prisma"]
    MATCHES --> DB
    SCORING --> DB
    STATISTICS --> DB
    CHAT --> DB
    AI --> DB

    DB --> PG[("PostgreSQL")]
```

## 6.2 Frontend Architecture

```mermaid
flowchart TB
    USER["Browser"]
    APP["Next.js App Router"]

    USER --> APP

    APP --> PAGES["Application Pages"]
    APP --> PROVIDERS["Provider Layer"]

    PROVIDERS --> AUTH["Auth Provider"]
    PROVIDERS --> SOCKET["Socket Provider"]

    PAGES --> COMPONENTS["Reusable Components"]
    COMPONENTS --> API["Typed API Client"]
    COMPONENTS --> TYPES["Shared Types"]
    COMPONENTS --> FORMAT["Formatting Utilities"]

    API --> BACKEND["Express API"]
    SOCKET <-->|"Real-Time Events"| SERVER["Socket.IO Server"]
```

## 6.3 Main Frontend Routes

| Route            | Description                 |
| ---------------- | --------------------------- |
| `/`              | Landing page and matches    |
| `/matches`       | Match listings              |
| `/matches/[id]`  | Match details               |
| `/live`          | Live match view             |
| `/teams`         | Teams directory             |
| `/players`       | Players directory           |
| `/statistics`    | Statistics and leaderboards |
| `/predictions`   | Match predictions           |
| `/dashboard`     | User dashboard              |
| `/notifications` | Notifications               |
| `/profile`       | User profile                |
| `/admin`         | Admin match management      |
| `/ai`            | AI chat and commentary      |
| `/(auth)`        | Authentication pages        |

---

# 7. Database Architecture

Krikbuzz Live uses PostgreSQL 17 with Prisma ORM 7.

The documented Prisma schema is located at:

`apps/api/prisma/schema.prisma`

## 7.1 Core Database Models

| Model                  | Responsibility             |
| ---------------------- | -------------------------- |
| User                   | User accounts and roles    |
| Team                   | Cricket team information   |
| Player                 | Cricket player information |
| Match                  | Match lifecycle and result |
| Innings                | Innings information        |
| Ball                   | Ball-by-ball match data    |
| Prediction             | User match predictions     |
| ChatMessage            | Match chat messages        |
| ChatReport             | Chat moderation reports    |
| Notification           | User notifications         |
| MatchReactionAggregate | Match reaction counts      |
| UserReactionAggregate  | User reaction counts       |

## 7.2 AI Database Models

| Model            | Responsibility                |
| ---------------- | ----------------------------- |
| AIConversation   | AI conversations              |
| AIMessage        | Conversation messages         |
| AICommentary     | AI commentary                 |
| AIInningsSummary | AI innings summaries          |
| AIInsights       | AI-generated match insights   |
| AIUsage          | AI token and latency tracking |

## 7.3 Important Enums

| Enum            | Values                                                     |
| --------------- | ---------------------------------------------------------- |
| Role            | FAN, ADMIN                                                 |
| MatchStatus     | SCHEDULED, LIVE, COMPLETED                                 |
| MatchResultType | TEAM_A_WON, TEAM_B_WON, TIE, DRAW, NO_RESULT               |
| PlayerRole      | BATSMAN, BOWLER, ALL_ROUNDER, WICKET_KEEPER                |
| InningsStatus   | IN_PROGRESS, COMPLETED                                     |
| ExtraType       | NONE, WIDE, NO_BALL, BYE, LEG_BYE, PENALTY                 |
| ReactionType    | SIX, FOUR, WICKET, AMAZING, SUPPORT_TEAM_A, SUPPORT_TEAM_B |

Additional documented enums include `WicketType` and `NotificationType`.

## 7.4 Database Relationship Overview

The following is a conceptual overview. Verify exact relation names, cardinality, optionality, and foreign keys against `schema.prisma` before treating it as the authoritative ER diagram.

```mermaid
erDiagram
    USER ||--o{ PREDICTION : submits
    USER ||--o{ CHAT_MESSAGE : writes
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AI_CONVERSATION : owns
    USER ||--o{ AI_USAGE : generates

    TEAM ||--o{ PLAYER : contains
    MATCH ||--o{ INNINGS : contains
    INNINGS ||--o{ BALL : records

    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ CHAT_MESSAGE : hosts
    MATCH ||--o{ CHAT_REPORT : moderates

    MATCH ||--o{ AI_COMMENTARY : generates
    MATCH ||--o{ AI_INNINGS_SUMMARY : summarizes
    MATCH ||--o{ AI_INSIGHTS : analyzes

    AI_CONVERSATION ||--o{ AI_MESSAGE : contains
    MATCH ||--o{ MATCH_REACTION_AGGREGATE : tracks
    USER ||--o{ USER_REACTION_AGGREGATE : tracks
```

**Note:** This diagram communicates the conceptual domain. It is not a substitute for the exact Prisma schema. Confirm every relationship before making schema-level claims.

## 7.5 Database Setup

The repository documents Prisma commands:

```bash
bun run db:generate
bun run db:push
bun run db:seed
```

The documented schema does not have a migration directory. Development schema changes use `prisma db push`. Do not assume `prisma migrate deploy` can be used successfully without establishing a migration history and deployment strategy.

---

# 8. Authentication and Security

The authentication system uses JWT, jose, Argon2, and HTTP-only cookies.

## 8.1 Authentication Architecture

```mermaid
flowchart TD
    USER["User"]
    FRONTEND["Next.js Frontend"]

    USER --> FRONTEND

    FRONTEND -->|"Register / Login"| API["Express Auth API"]

    API --> VALIDATE["Validate Request"]
    VALIDATE --> HASH["Argon2 Password Verification"]

    HASH --> JWT["JWT Creation using jose"]
    JWT --> COOKIE["HTTP-only Cookie"]
    JWT --> TOKEN["Bearer Token"]

    COOKIE --> REQUEST["Authenticated Request"]
    TOKEN --> REQUEST

    REQUEST --> AUTHMIDDLEWARE["Authentication Middleware"]
    AUTHMIDDLEWARE --> ROLE["Role Authorization"]
    ROLE --> RESOURCE["Protected Resource"]
```

## 8.2 Security Controls

The documented implementation includes:

- Helmet security headers.
- Disabled `x-powered-by`.
- Configurable CORS origins.
- Credentials-enabled CORS.
- Redis-based rate limiting.
- JWT access tokens.
- HTTP-only authentication cookies.
- Argon2 password hashing.
- Authentication via bearer token or cookie.
- Prisma error normalization.
- Graceful shutdown.

The documented default access-token expiry is 15 minutes.

Security-sensitive configuration must be provided through environment variables.

---

# 9. Cricket Scoring Engine

The scoring module is responsible for ball-by-ball scoring and innings-related operations.

The system stores ball-by-ball information through the `Ball` model and organizes scoring within `Innings` and `Match`.

## 9.1 Scoring Concepts

The documented scoring model includes:

- Runs.
- Extras.
- Wickets.
- Commentary.
- Delivery information.
- Innings score.
- Innings status.
- Match result.

### Supported Extra Types

- NONE
- WIDE
- NO_BALL
- BYE
- LEG_BYE
- PENALTY

### Documented Wicket Types

- BOWLED
- CAUGHT
- LBW
- RUN_OUT
- STUMPED
- HIT_WICKET
- RETIRED_OUT
- OBSTRUCTING_FIELD
- OTHER

## 9.2 Ball-by-Ball Scoring Workflow

```mermaid
flowchart TD
    A["Scoring Request"] --> B["Request Validation"]
    B --> C["Load Match and Innings"]
    C --> D["Validate Match State"]
    D --> E["Process Delivery Information"]

    E --> F["Calculate Runs"]
    E --> G["Calculate Extras"]
    E --> H["Process Wicket Information"]

    F --> I["Update Innings Score"]
    G --> I
    H --> I

    I --> J["Persist Ball Data"]
    J --> K["Update Match / Innings State"]
    K --> L["Check Completion Conditions"]
    L --> M["Return Updated Result"]
```

This diagram represents the documented conceptual workflow. Verify the precise transaction boundaries, strike rotation, legal-ball calculations, and persistence ordering in the scoring service before documenting them as implemented behavior.

## 9.3 Match Lifecycle

```mermaid
stateDiagram-v2
    [*] --> SCHEDULED
    SCHEDULED --> LIVE: Match starts
    LIVE --> COMPLETED: Match completes
    COMPLETED --> [*]
```

The documented match statuses are `SCHEDULED`, `LIVE`, and `COMPLETED`.

## 9.4 Innings Lifecycle

```mermaid
stateDiagram-v2
    [*] --> IN_PROGRESS
    IN_PROGRESS --> COMPLETED: Innings completed
    COMPLETED --> [*]
```

The documented innings statuses are `IN_PROGRESS` and `COMPLETED`.

---

# 10. Real-Time Communication

Krikbuzz Live uses Socket.IO 4.8.4 for real-time communication.

The Socket.IO server runs on the same port as the Express API.

Default API port:

`4000`

The Redis adapter supports communication across multiple Socket.IO server instances.

## 10.1 Socket.IO Architecture

```mermaid
flowchart TB
    CLIENT1["Browser Client 1"]
    CLIENT2["Browser Client 2"]

    SOCKET1["Socket.IO Server"]
    SOCKET2["Socket.IO Server Instance"]

    REDIS[("Redis Pub/Sub")]

    MATCHROOM["match:<matchId>"]
    CHATROOM["chat:<matchId>"]
    USERROOM["user:<userId>"]

    CLIENT1 <-->|"WebSocket / Polling"| SOCKET1
    CLIENT2 <-->|"WebSocket / Polling"| SOCKET2

    SOCKET1 --> MATCHROOM
    SOCKET1 --> CHATROOM
    SOCKET1 --> USERROOM

    SOCKET1 <--> REDIS
    SOCKET2 <--> REDIS
```

## 10.2 Authentication

Socket clients can authenticate through:

1. `auth.token` in the handshake.
2. `Authorization: Bearer <token>`.
3. `krikbuzz_access` cookie.

Authenticated clients automatically join:

`user:<userId>`

## 10.3 Socket Events

| Event         | Direction       | Purpose                  |
| ------------- | --------------- | ------------------------ |
| `match:join`  | Client → Server | Join a match room        |
| `match:leave` | Client → Server | Leave a match room       |
| `chat:join`   | Client → Server | Join a chat room         |
| `chat:leave`  | Client → Server | Leave a chat room        |
| `chat:send`   | Client → Server | Send a chat message      |
| `chat:error`  | Server → Client | Report chat errors       |
| `disconnect`  | Client → Server | Connection disconnection |

The `match:join` acknowledgement returns match data.

## 10.4 Server-Side Emitters

| Function                               | Room              | Purpose                 |
| -------------------------------------- | ----------------- | ----------------------- |
| `emitToMatch(matchId, event, payload)` | `match:<matchId>` | Match-scoped broadcasts |
| `emitToChat(matchId, event, payload)`  | `chat:<matchId>`  | Chat broadcasts         |
| `emitToUser(userId, event, payload)`   | `user:<userId>`   | User-specific events    |

## 10.5 Socket.IO Sequence Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant W as Next.js Client
    participant S as Socket.IO Server
    participant A as Socket Auth
    participant R as Redis Adapter

    U->>W: Open application
    W->>S: Establish socket connection
    S->>A: Validate handshake credentials
    A-->>S: Authentication result

    alt Authenticated
        S-->>W: Connection established
        W->>S: match:join
        S->>S: Join match room
        S-->>W: Match acknowledgement
        S->>R: Cross-instance event propagation
    else Unauthorized
        S-->>W: Connection rejected
    end
```

---

# 11. AI Integration

Krikbuzz Live integrates Groq and OpenAI for AI-powered cricket functionality.

The provider can be selected using the `AI_PROVIDER` environment variable.

## 11.1 AI Features

| Feature         | Description                          |
| --------------- | ------------------------------------ |
| AI Commentary   | AI-generated ball-by-ball commentary |
| Innings Summary | AI-generated innings summaries       |
| Match Insights  | AI-generated match insights          |
| AI Chat         | User and assistant conversations     |
| Usage Tracking  | Token and latency tracking           |

## 11.2 AI Architecture

```mermaid
flowchart TD
    USER["User / Match Event"]
    FRONTEND["Next.js AI Interface"]
    API["AI API Routes"]
    SERVICE["AI Service"]

    USER --> FRONTEND
    FRONTEND --> API
    API --> SERVICE

    SERVICE --> CONFIG["Provider Configuration"]

    CONFIG --> GROQ["Groq Provider"]
    CONFIG --> OPENAI["OpenAI Provider"]

    GROQ --> RESPONSE["Generated AI Response"]
    OPENAI --> RESPONSE

    RESPONSE --> PERSIST["Persist AI Output"]
    PERSIST --> USAGE["AI Usage Tracking"]
    USAGE --> FRONTEND
```

## 11.3 AI Database Models

- `AIConversation`
- `AIMessage`
- `AICommentary`
- `AIInningsSummary`
- `AIInsights`
- `AIUsage`

## 11.4 AI Configuration

Supported environment configuration includes:

- `AI_PROVIDER`
- `AI_API_KEY`
- `GROQ_API_KEY`
- `AI_MODEL`
- `GROQ_MODEL`
- `AI_BASE_URL`
- `AI_TIMEOUT_MS`
- `AI_MAX_TOKENS`
- `AI_TEMPERATURE`

---

# 12. Application Modules

The backend is organized into feature-based modules.

| Module        | Responsibility                              |
| ------------- | ------------------------------------------- |
| Auth          | Registration, login, logout, token handling |
| Matches       | Match management and result calculation     |
| Teams         | Team management                             |
| Players       | Player management                           |
| Innings       | Innings lifecycle                           |
| Scoring       | Ball-by-ball scoring                        |
| Statistics    | Batting, bowling, fielding, leaderboards    |
| Predictions   | Match winner predictions                    |
| Chat          | Messages, reports, moderation               |
| Notifications | User notifications                          |
| Engagement    | Reactions and aggregates                    |
| AI            | AI providers, prompts, tools, services      |

Each module represents a business capability and contributes to the overall platform.

## 12.1 Module Interaction Overview

```mermaid
flowchart TD
    MATCH["Matches"]
    TEAM["Teams"]
    PLAYER["Players"]
    INNINGS["Innings"]
    SCORING["Scoring"]
    STATS["Statistics"]
    PREDICTIONS["Predictions"]
    CHAT["Chat"]
    ENGAGEMENT["Engagement"]
    NOTIFICATIONS["Notifications"]
    AI["AI"]

    TEAM --> MATCH
    PLAYER --> MATCH
    MATCH --> INNINGS
    INNINGS --> SCORING
    SCORING --> STATS
    MATCH --> PREDICTIONS
    MATCH --> CHAT
    MATCH --> ENGAGEMENT
    MATCH --> NOTIFICATIONS
    MATCH --> AI
    SCORING --> AI
```

This is a domain-level relationship overview, not a declaration that every arrow represents a direct code dependency.

---

# 13. REST API Architecture

Base URL:

`http://localhost:4000`

API prefix:

`/api`

The documented JSON response convention uses a `{ data, error }` envelope.

## 13.1 API Route Groups

| Prefix               | Module        | Purpose                               |
| -------------------- | ------------- | ------------------------------------- |
| `/api/health`        | Health        | Liveness and readiness                |
| `/api/auth`          | Auth          | Authentication                        |
| `/api/matches`       | Matches       | Match management                      |
| `/api/teams`         | Teams         | Team management                       |
| `/api/players`       | Players       | Player management                     |
| `/api/innings`       | Innings       | Innings lifecycle                     |
| `/api/scoring`       | Scoring       | Ball-by-ball scoring                  |
| `/api/statistics`    | Statistics    | Statistics and leaderboards           |
| `/api/predictions`   | Predictions   | Match predictions                     |
| `/api/chat`          | Chat          | Chat and moderation                   |
| `/api/notifications` | Notifications | User notifications                    |
| `/api/engagement`    | Engagement    | Reactions and aggregates              |
| `/api/ai`            | AI            | Commentary, summaries, insights, chat |

## 13.2 Error Handling

Documented error codes include:

| Code                    | Meaning                    |
| ----------------------- | -------------------------- |
| `NOT_FOUND`             | Resource not found         |
| `VALIDATION_ERROR`      | Request validation failed  |
| `RESOURCE_NOT_FOUND`    | Prisma P2025 normalization |
| `CONFLICT`              | Prisma P2002 normalization |
| `INTERNAL_SERVER_ERROR` | Unexpected server error    |
| `UNAUTHORIZED`          | Authentication required    |

Example validation error:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email"
      }
    ]
  }
}
```

---

# 14. Frontend Architecture

The frontend uses Next.js App Router and React.

Its main responsibilities include:

- Rendering application pages.
- Managing navigation.
- Providing reusable components.
- Handling authentication state.
- Connecting to the API.
- Managing Socket.IO connections.
- Displaying match and player information.
- Showing AI interfaces and fan engagement features.

## 14.1 API Client

File:

`apps/web/src/lib/api.ts`

The documented API client provides:

- `apiFetch()`
- `ApiError`
- `buildQuery()`
- Typed fetch communication.
- Included credentials.

## 14.2 Providers

| Provider           | Responsibility                   |
| ------------------ | -------------------------------- |
| Auth Provider      | Authentication state             |
| Socket Provider    | Real-time connection             |
| Combined Providers | Application provider composition |

---

# 15. Application Workflows

## 15.1 User Login Workflow

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js
    participant API as Express
    participant Auth as Auth Module
    participant DB as PostgreSQL

    User->>Web: Enter credentials
    Web->>API: Login request
    API->>Auth: Validate credentials
    Auth->>DB: Retrieve user
    DB-->>Auth: User record
    Auth->>Auth: Verify Argon2 password
    Auth->>Auth: Generate JWT using jose
    Auth-->>API: Authentication result
    API-->>Web: HTTP-only cookie / response
    Web-->>User: Authenticated interface
```

## 15.2 Match Management Workflow

```mermaid
flowchart TD
    ADMIN["Admin"]
    WEB["Admin Interface"]
    API["Match API"]
    SERVICE["Match Module"]
    DB[("PostgreSQL")]

    ADMIN --> WEB
    WEB --> API
    API --> SERVICE
    SERVICE --> DB
    DB --> SERVICE
    SERVICE --> API
    API --> WEB
```

## 15.3 Chat Workflow

```mermaid
sequenceDiagram
    participant User
    participant Client
    participant Socket as Socket.IO
    participant Handler as Chat Handler
    participant DB as PostgreSQL

    User->>Client: Open match chat
    Client->>Socket: chat:join
    Socket->>Socket: Join chat room

    User->>Client: Send message
    Client->>Socket: chat:send
    Socket->>Handler: Process message
    Handler->>DB: Persist message
    DB-->>Handler: Stored message
    Handler-->>Socket: Message result
    Socket-->>Client: Chat update
```

The exact server broadcast event and payload should be checked in the chat socket implementation.

## 15.4 Notification Workflow

```mermaid
flowchart TD
    EVENT["Application Event"]
    NOTIFY["Notification Module"]
    DATABASE[("PostgreSQL")]
    EMITTER["User Socket Emitter"]
    CLIENT["Connected User"]

    EVENT --> NOTIFY
    NOTIFY --> DATABASE
    NOTIFY --> EMITTER
    EMITTER --> CLIENT
```

The diagram represents the documented notification architecture. Confirm which notification types are delivered through Socket.IO and which are retrieved through REST.

## 15.5 Prediction Workflow

```mermaid
flowchart TD
    FAN["Fan"]
    WEB["Predictions Page"]
    API["Predictions API"]
    MODULE["Prediction Module"]
    DB[("PostgreSQL")]
    RESULT["Match Result"]
    NOTIFY["Prediction Notification"]

    FAN --> WEB
    WEB --> API
    API --> MODULE
    MODULE --> DB
    RESULT --> MODULE
    MODULE --> NOTIFY
```

---

# 16. Engineering Challenges and Solutions

Developing a real-time cricket platform involves more than building pages and CRUD endpoints. The system combines sports-specific business rules, relational data, live communication, authentication, AI integrations, and multiple deployment environments.

The following are the major engineering challenges addressed by the documented architecture. They describe technical problems the system is designed to handle; they should not be interpreted as a verified personal incident history unless supported by development records.

## 16.1 Managing a Full-Stack Monorepo

**Challenge:** Maintaining multiple applications inside one repository introduces dependency, configuration, and code-sharing complexity.

**Approach:**

- Use Bun workspaces.
- Separate frontend and backend applications.
- Maintain reusable code in `packages/shared`.
- Organize backend functionality into independent feature modules.

**Engineering lesson:** Clear boundaries between applications make a growing codebase easier to maintain.

## 16.2 Designing Cricket-Specific Database Models

**Challenge:** Cricket requires more than a simple match table. Matches contain innings, innings contain deliveries, and deliveries contain scoring information.

**Approach:**

- Use PostgreSQL for relational data.
- Use Prisma for structured models and relationships.
- Separate matches, innings, and balls.
- Represent domain-specific states using enums.

**Engineering lesson:** Modeling the domain correctly at the database level makes business logic more consistent and maintainable.

## 16.3 Handling Complex Cricket Scoring Rules

**Challenge:** Cricket scoring involves different delivery types, extras, wickets, and innings state transitions.

**Approach:**

- Maintain dedicated scoring functionality.
- Store ball-by-ball information.
- Represent extras using `ExtraType`.
- Represent dismissals using `WicketType`.
- Associate deliveries with innings.

**Engineering lesson:** Sports-specific rules should be handled in dedicated business logic instead of being scattered throughout frontend components.

## 16.4 Building Real-Time Communication

**Challenge:** Live applications need to communicate changes to connected clients without relying entirely on repeated HTTP requests.

**Approach:**

- Use Socket.IO.
- Organize communication into match, chat, and user rooms.
- Use reusable emitters.
- Use a Redis adapter for cross-instance communication.

**Engineering lesson:** Real-time systems need clear event boundaries and room management.

## 16.5 Supporting Multiple Socket.IO Instances

**Challenge:** A user connected to one backend instance may need to receive events emitted by another instance.

**Approach:**

- Integrate Redis with Socket.IO.
- Use the Redis adapter.
- Provide shared event propagation between instances.

**Engineering lesson:** Distributed real-time communication requires infrastructure that works across processes rather than relying only on local memory.

## 16.6 Authentication and Secure Sessions

**Challenge:** The platform needs authenticated access across HTTP APIs and real-time connections.

**Approach:**

- JWT-based authentication using jose.
- Argon2 password hashing.
- HTTP-only cookies.
- Bearer token support.
- Socket handshake authentication.
- Role-based authorization.

**Engineering lesson:** Authentication should be consistent across both HTTP and WebSocket communication.

## 16.7 Managing Multiple AI Providers

**Challenge:** AI features depend on external providers, each with its own configuration and availability characteristics.

**Approach:**

- Support Groq and OpenAI.
- Configure the provider using environment variables.
- Keep AI functionality inside a dedicated backend module.
- Track token usage and latency.

**Engineering lesson:** Provider configuration and AI business logic should be separated so that external model integrations can be maintained independently.

## 16.8 Frontend and Backend Integration

**Challenge:** Separate frontend and backend applications need consistent request formats and data structures.

**Approach:**

- Use a typed API client.
- Centralize API communication in `api.ts`.
- Maintain TypeScript types.
- Use shared packages where applicable.
- Centralize API error handling.

**Engineering lesson:** Consistent contracts between frontend and backend reduce integration errors.

## 16.9 Environment and Configuration Management

**Challenge:** Local development and production environments require different database URLs, API origins, secrets, and AI provider credentials.

**Approach:**

- Separate environment files.
- Validate API configuration using Zod.
- Use frontend-specific public environment variables.
- Use Neon for managed PostgreSQL and Upstash for managed Redis.

**Engineering lesson:** Configuration should be explicit, validated, and separated from source code.

## 16.10 Deployment Architecture

**Challenge:** Next.js frontend hosting and persistent WebSocket-enabled backend hosting have different infrastructure requirements.

**Approach:**

- Deploy frontend to Vercel.
- Deploy API to a persistent host such as Railway, Render, or Fly.io.
- Use PostgreSQL and Redis as external infrastructure services.
- Configure production origins and secrets.

**Engineering lesson:** Deployment architecture should match application runtime requirements, especially for persistent socket connections.

---

# 17. Technical Decisions and Trade-offs

| Decision       | Reason                                  | Trade-off                                                            |
| -------------- | --------------------------------------- | -------------------------------------------------------------------- |
| Bun workspaces | Unified monorepo management             | Workspace configuration needs consistency                            |
| Next.js        | Modern React routing and rendering      | Framework conventions add complexity                                 |
| Express.js     | Flexible backend API                    | Requires deliberate architecture and organization                    |
| PostgreSQL     | Relational consistency                  | Requires schema and query management                                 |
| Prisma         | Type-safe database access               | Generated client and schema workflow need maintenance                |
| Redis          | Shared infrastructure and rate limiting | Adds another service to operate                                      |
| Socket.IO      | Real-time bidirectional communication   | Requires connection and event lifecycle management                   |
| Redis adapter  | Cross-instance socket events            | Adds Redis operational dependency                                    |
| JWT            | Stateless token authentication          | Token expiry and revocation need careful design                      |
| Argon2         | Password hashing                        | Password verification has computational cost                         |
| Zod            | Runtime validation                      | Schemas must remain synchronized with application contracts          |
| Pino           | Structured logging                      | Logging configuration requires care                                  |
| Groq / OpenAI  | AI provider flexibility                 | External APIs introduce latency, cost, and availability dependencies |

---

# 18. Installation and Local Development

## 18.1 Prerequisites

Install:

- Bun 1.3.14 or later.
- Docker.
- Node.js 20 or later for documented frontend type-checking and linting workflows.
- Git.

## 18.2 Clone Repository

```bash
git clone <repository-url>
cd krikbuzz-live
```

## 18.3 Install Dependencies

```bash
bun install
```

## 18.4 Start Infrastructure

```bash
bun run infra:up
```

This starts the documented local services:

- PostgreSQL 17.
- Redis 7.

## 18.5 Configure Environment

Copy the example files:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Fill in the required values.

## 18.6 Generate Prisma Client

```bash
bun run db:generate
```

## 18.7 Set Up Database

```bash
bun run db:push
bun run db:seed
```

## 18.8 Start Development Servers

Run both applications:

```bash
bun run dev
```

Or start them individually:

```bash
bun run dev:api
```

```bash
bun run dev:web
```

Default local addresses:

| Application | Address               |
| ----------- | --------------------- |
| Frontend    | http://localhost:3000 |
| API         | http://localhost:4000 |

## 18.9 Build for Production

```bash
bun run build
```

Individual builds:

```bash
bun run build:api
bun run build:web
```

---

# 19. Environment Configuration

## 19.1 API Environment Variables

| Variable          | Purpose                      |
| ----------------- | ---------------------------- |
| `DATABASE_URL`    | PostgreSQL connection string |
| `REDIS_URL`       | Redis connection string      |
| `JWT_SECRET`      | JWT signing secret           |
| `WEB_ORIGIN`      | Frontend origin for CORS     |
| `ALLOWED_ORIGINS` | Additional allowed origins   |
| `API_PORT`        | API server port              |
| `API_HOST`        | API host binding             |
| `AI_PROVIDER`     | AI provider selection        |
| `AI_API_KEY`      | AI provider API key          |
| `GROQ_API_KEY`    | Groq credentials             |
| `AI_MODEL`        | AI model                     |
| `GROQ_MODEL`      | Groq model                   |
| `AI_BASE_URL`     | Custom AI endpoint           |
| `AI_TIMEOUT_MS`   | Generation timeout           |
| `AI_MAX_TOKENS`   | Maximum generation tokens    |
| `AI_TEMPERATURE`  | Generation temperature       |

## 19.2 Frontend Environment Variables

| Variable                 | Purpose       | Default                 |
| ------------------------ | ------------- | ----------------------- |
| `NEXT_PUBLIC_API_URL`    | API base URL  | `http://localhost:4000` |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO URL | Falls back to API URL   |

## 19.3 Example Local Configuration

API:

```env
DATABASE_URL="postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
DIRECT_URL="postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
REDIS_URL="rediss://default:password@xxx.upstash.io:6379"
JWT_SECRET="replace-with-a-secure-random-secret"
WEB_ORIGIN="http://localhost:3000"
API_PORT=4000
API_HOST="0.0.0.0"

AI_PROVIDER="groq"
GROQ_API_KEY="your-groq-api-key"
GROQ_MODEL="your-model-name"
```

Frontend:

```env
NEXT_PUBLIC_API_URL="http://localhost:4000"
NEXT_PUBLIC_SOCKET_URL="http://localhost:4000"
```

Never commit actual credentials or production secrets.

---

# 20. Testing and Code Quality

The documented project scripts include:

| Command             | Purpose                 |
| ------------------- | ----------------------- |
| `bun run lint`      | Run linting             |
| `bun run typecheck` | Type-check applications |
| `bun run test:api`  | Run API Vitest suite    |
| `bun run build`     | Build applications      |

API-level commands:

```bash
cd apps/api
bun run test
```

Frontend commands:

```bash
cd apps/web
bun run lint
bun run typecheck
```

Run the relevant checks before submitting changes.

---

# 21. Vercel Deployment

## Deployment Model

Krikbuzz Live uses a split hosting model:

| Component | Hosting Platform | Reason |
|-----------|-----------------|--------|
| Frontend (Next.js) | **Vercel** | Edge-optimized, server components, ISR, global CDN |
| Backend (Express + Socket.IO) | Persistent host (Railway / Render / Fly.io) | Socket.IO requires persistent WebSocket connections; Express `server.listen()` is incompatible with Vercel Functions |
| Database | Managed PostgreSQL (Neon / Supabase / RDS) | Prisma ORM, persistent connections |
| Cache / Adapter | Managed Redis (Upstash / Redis Cloud / Elasticache) | Socket.IO Redis adapter, rate limiting |
| AI Provider | Groq / OpenAI | API key stored server-side only |

## Why the Backend Does Not Deploy to Vercel Functions

The Express API + Socket.IO backend **cannot** run on Vercel Functions because:

1. **Socket.IO requires persistent WebSocket connections**, which serverless functions cannot maintain.
2. **Express `server.listen()` is incompatible** with the Vercel Function execution model.
3. **Prisma database connections need persistent connection pooling**, which serverless functions do not support.
4. **Redis adapter for Socket.IO needs a long-running process** for pub/sub between API instances.

## Frontend Deployment Steps (Vercel)

### 1. Connect the Repository

1. Log in to [Vercel](https://vercel.com).
2. Click **Add New → Project**.
3. Import the `krikbuzz-live` Git repository.
4. Select the branch to deploy (typically `main` or `master`).

### 2. Configure Root Directory

The frontend lives in `apps/web`. In the Vercel project settings:

- **Framework Preset**: Next.js
- **Root Directory**: `apps/web`
- **Build Command**: `bun run build`
- **Install Command**: `bun install --frozen-lockfile`
- **Development Command**: `bun run dev`

The root `vercel.json` (version 2) is present at the repository root; Vercel auto-detects the Next.js framework from `apps/web`.

### 3. Add Frontend Environment Variables

In Vercel → Project Settings → Environment Variables, add the following for **Production** (and Preview as needed):

| Variable | Required | Example |
|----------|----------|---------|
| `NEXT_PUBLIC_API_URL` | Yes | `https://api.krikbuzz-live.com` |
| `NEXT_PUBLIC_SOCKET_URL` | Yes | `wss://api.krikbuzz-live.com` |
| `NEXT_PUBLIC_APP_URL` | Yes | `https://krikbuzz-live.vercel.app` |

**Important:** All `NEXT_PUBLIC_*` variables are embedded in the browser at build time. Never put secrets here.

### 4. Deploy

1. Click **Deploy** on the first push to trigger a preview deployment.
2. Verify the preview deployment loads correctly.
3. Promote the preview to **Production** in the Vercel dashboard.

### 5. Custom Domain (Optional)

1. Go to Project Settings → Domains.
2. Add your custom domain (e.g., `krikbuzz-live.com`).
3. Configure DNS records as instructed by Vercel.
4. HTTPS is provisioned automatically.

### 6. Backend Environment Variables (Persistent Host)

Before the frontend can communicate with the API, the backend must be deployed and configured on its persistent host:

| Variable | Required | Example |
|----------|----------|---------|
| `DATABASE_URL` | Yes | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `REDIS_URL` | Yes | `rediss://user:pass@host:6379` |
| `JWT_SECRET` | Yes | 32+ random characters |
| `WEB_ORIGIN` | Yes | `https://krikbuzz-live.vercel.app` |
| `ALLOWED_ORIGINS` | No | `https://preview.vercel.app` |
| `API_PORT` | No | `4000` |
| `API_HOST` | No | `0.0.0.0` |
| `AI_PROVIDER` | No | `groq` |
| `AI_API_KEY` | No | `gsk_...` |
| `AI_MODEL` | No | `llama-3.1-8b-instant` |

### 7. Verify the Deployment

1. Open `https://krikbuzz-live.vercel.app`.
2. Confirm the frontend loads and matches are listed.
3. Confirm Socket.IO connects (WebSocket, not polling fallback).
4. Confirm sign up / login works and the JWT cookie is set.
5. Confirm live match scoring updates broadcast in real-time.
6. Confirm AI commentary and Ask the Match work.
7. Confirm statistics pages load without errors.

---


# 22. Deployment Architecture

The project separates frontend and backend deployment.

- Frontend: Vercel.
- Backend: Persistent host such as Railway, Render, or Fly.io.
- Database: PostgreSQL.
- Shared infrastructure: Redis.
- AI: Groq or OpenAI.

The Express API should run on a persistent host rather than Vercel Functions because the application uses Socket.IO.

## Deployment Diagram

```mermaid
flowchart TB
    USER["Users"]

    subgraph VERCEL["Frontend Hosting"]
        NEXT["Next.js Frontend"]
    end

    subgraph HOST["Persistent Backend Hosting"]
        API["Express API"]
        SOCKET["Socket.IO Server"]
        MODULES["Feature Modules"]
    end

    subgraph INFRA["Infrastructure"]
        DB[("PostgreSQL")]
        REDIS[("Redis")]
    end

    subgraph PROVIDERS["External AI Services"]
        GROQ["Groq"]
        OPENAI["OpenAI"]
    end

    USER --> NEXT
    NEXT -->|"HTTPS API"| API
    NEXT <-->|"WebSocket"| SOCKET

    API --> MODULES
    MODULES --> DB
    MODULES --> REDIS
    SOCKET <--> REDIS
    MODULES --> GROQ
    MODULES --> OPENAI
```

## Production Checklist

- [ ] Configure `DATABASE_URL`.
- [ ] Configure `REDIS_URL`.
- [ ] Configure `JWT_SECRET`.
- [ ] Configure `WEB_ORIGIN`.
- [ ] Configure `ALLOWED_ORIGINS`.
- [ ] Configure AI provider credentials if AI is enabled.
- [ ] Deploy API to a persistent host.
- [ ] Deploy frontend to Vercel.
- [ ] Verify database connectivity.
- [ ] Verify Redis connectivity.
- [ ] Verify WebSocket connections.
- [ ] Monitor `/api/health`.
- [ ] Review security checklist.
- [ ] Establish a production database migration strategy.

Refer to the repository's deployment documentation:

- `deployment/security-checklist.md`
- `deployment/production-checklist.md`
- `deployment/environment-variables.md`
- `deployment/database/migration-guide.md`
- `deployment/load-testing.md`
- `deployment/monitoring/health-checks.md`

---

# 23. Performance and Scalability

The architecture includes several components relevant to scalability.

## Redis

Redis is used for:

- Rate limiting.
- Socket.IO adapter communication.
- Shared infrastructure operations.

## Socket.IO Redis Adapter

The Redis adapter allows multiple Socket.IO server instances to propagate events between them.

## Modular Backend

Feature modules separate application responsibilities and support independent maintenance.

## PostgreSQL

PostgreSQL provides structured relational storage for cricket and user data.

## Potential Future Optimizations

These are recommendations, not claims of existing implementation:

- Database query optimization.
- Additional indexes based on query patterns.
- Caching frequently accessed match data.
- Background processing for expensive AI generation.
- Better observability and tracing.
- Load testing with realistic concurrent match viewers.
- Event delivery reliability improvements.
- Database backup and recovery automation.

---

# 24. Development Roadmap

The following areas provide a roadmap for further development. Actual completion status should be maintained using repository evidence.

| Area           | Potential Improvement                              |
| -------------- | -------------------------------------------------- |
| Scoring        | Expanded scoring validation and edge-case coverage |
| Statistics     | Additional advanced cricket analytics              |
| AI             | More contextual commentary and insights            |
| Real-Time      | Stronger event reliability and synchronization     |
| Engagement     | Additional fan interaction capabilities            |
| Infrastructure | More comprehensive monitoring                      |
| Testing        | Expanded integration and end-to-end coverage       |
| Security       | Periodic security reviews                          |
| Performance    | Database and real-time load testing                |

---

# 25. Future Improvements

Potential areas for future engineering work include:

1. Advanced cricket analytics.
2. More detailed player performance insights.
3. Improved AI-generated match narratives.
4. Background AI processing.
5. Enhanced moderation workflows.
6. Stronger real-time event observability.
7. Comprehensive end-to-end tests.
8. Production database migration automation.
9. Monitoring and alerting improvements.
10. Performance testing under high concurrent traffic.

These are future possibilities, not necessarily implemented features.

---

# 26. Contribution Guidelines

Contributions are welcome.

## Development Workflow

1. Fork the repository.
2. Clone your fork.
3. Create a feature branch.
4. Install dependencies.
5. Configure local infrastructure.
6. Implement changes.
7. Run tests and quality checks.
8. Commit your changes.
9. Open a pull request.

Example:

```bash
git checkout -b feature/your-feature-name

bun install

bun run lint
bun run typecheck
bun run test:api
bun run build
```

Use clear commit messages and keep changes focused.

## Reporting Issues

When reporting a bug, include:

- Description.
- Steps to reproduce.
- Expected behavior.
- Actual behavior.
- Relevant logs.
- Environment details.

---

# 27. Author

**Suraj Kumar Gupta**

Full-Stack Developer | AI Enthusiast | Software Engineer | Product Builder

- GitHub: [Surajgupta001](https://github.com/Surajgupta001)
- LinkedIn: [Suraj Gupta](https://www.linkedin.com/in/suraj-gupta-15634028a)
- Portfolio: [suraj-builds-ai](https://suraj-builds-ai.lovable.app/)

---

## Project Philosophy

Krikbuzz Live brings together full-stack engineering, real-time communication, sports-domain logic, relational database design, and AI integration into one application.

The project demonstrates how multiple technologies can work together to build an interactive, modular, and extensible real-time sports platform.

**Every Ball. Every Moment. Live.**

---

_Documentation note: This README is based on the available project documentation. For exact API endpoint methods and payloads, complete Prisma relation cardinalities, scoring edge cases, socket event payloads, and implementation details, verify the corresponding implementation files before publishing this as definitive API or architecture reference._
