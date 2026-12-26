# Krikbuzz Live — Production Deployment Architecture

## Target Architecture

```
                   USERS
                     |
                     v
              VERCEL EDGE/CDN
                     |
                     v
             NEXT.JS FRONTEND
                VERCEL
                     |
          HTTPS API / WebSocket (WSS)
                     |
                     v
              EXPRESS API + SOCKET.IO
        PERSISTENT BACKEND HOST
        (Railway / Render / Fly.io)
                     |
          +----------+----------+
          |                     |
          v                     v
      POSTGRESQL              REDIS
    MANAGED DATABASE       MANAGED REDIS
    (Neon / Supabase / RDS) (Upstash / Redis Cloud)
          |                     |
          +----------+----------+
                     |
                     v
             AI PROVIDER API
    (Groq / OpenAI — configured via env vars)
```

## Hosting Decisions

### Frontend: Vercel
- Next.js 16 with Turbopack is fully supported by Vercel
- Static ISR, edge middleware, and server components all work
- Root Directory: `apps/web`
- Framework auto-detected by Vercel

### Backend: Persistent Host (NOT Vercel Functions)
The Express API + Socket.IO backend **cannot** run on Vercel Functions because:
1. Socket.IO requires persistent WebSocket connections, which serverless functions cannot maintain
2. Express `server.listen()` is incompatible with the Vercel Function execution model
3. Prisma database connections need persistent connection pooling
4. Redis adapter for Socket.IO needs a long-running process

Recommended: Railway, Render, or Fly.io — any platform that supports:
- Long-running Node.js processes
- WebSocket connections
- Environment variable injection
- Auto-deploy from GitHub

### Database: Managed PostgreSQL
- Neon, Supabase, or AWS RDS
- SSL required (`sslmode=require`)
- Connection string via `DATABASE_URL`
- Prisma migrations via `prisma migrate deploy`

### Cache/Adapter: Managed Redis
- Upstash, Redis Cloud, or Elasticache
- TLS required (`rediss://`)
- Used for: Socket.IO Redis adapter, rate limiting, caching

### AI Provider
- Groq or OpenAI (OpenAI-compatible Chat Completions API)
- API key stored as backend secret only
- Never exposed to frontend

## Deployment Order

1. Provision PostgreSQL and Redis
2. Configure backend hosting environment variables
3. Apply production database migrations (`prisma migrate deploy`)
4. Deploy backend API
5. Verify API and Socket.IO endpoints
6. Configure Vercel frontend project (root dir: `apps/web`)
7. Add frontend environment variables to Vercel
8. Deploy preview, verify, then production
9. Configure custom domain and CORS
10. Run end-to-end smoke tests

## Folder Structure

```
krikbuzz-live/
├── apps/
│   ├── web/              # Next.js frontend → Vercel
│   └── api/              # Express + Socket.IO → Persistent host
├── packages/
│   └── shared/           # Shared types
├── deployment/
│   ├── README.md         # This file
│   ├── production-checklist.md
│   ├── environment-variables.md
│   ├── database/
│   │   └── migration-guide.md
│   └── monitoring/
│       └── health-checks.md
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deployment-checks.yml
├── docker-compose.yml    # Local development only
├── vercel.json           # Vercel project config
├── .env.example          # Root template
├── package.json          # Bun workspace root
└── bun.lock
```
