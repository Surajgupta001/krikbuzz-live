# Krikbuzz Live — Production Checklist

## Pre-Deployment

- [ ] PostgreSQL database provisioned (Neon, Supabase, or RDS)
- [ ] Redis provisioned (Upstash, Redis Cloud, or Elasticache)
- [ ] Backend hosting account created (Railway, Render, or Fly.io)
- [ ] Vercel account created and project connected
- [ ] Custom domain configured (optional)
- [ ] SSL certificates configured (automatic on Vercel and most backend hosts)

## Backend Deployment

- [ ] `DATABASE_URL` set with production PostgreSQL connection string
- [ ] `DIRECT_URL` set (for Prisma migrations)
- [ ] `REDIS_URL` set with production Redis connection string (TLS: `rediss://`)
- [ ] `NODE_ENV=production`
- [ ] `JWT_SECRET` set (min 32 random characters, rotated periodically)
- [ ] `WEB_ORIGIN` set to production frontend URL
- [ ] `ALLOWED_ORIGINS` set with all preview/production frontend URLs
- [ ] `AI_API_KEY`, `AI_MODEL`, `AI_PROVIDER` configured
- [ ] `prisma generate` runs during build
- [ ] `prisma migrate deploy` runs before starting the server
- [ ] Health endpoint `GET /api/health` returns 200
- [ ] Readiness endpoint `GET /api/health/ready` returns 200 (DB + Redis connected)
- [ ] Socket.IO WebSocket connections work from frontend
- [ ] Socket.IO Redis adapter broadcasts across instances
- [ ] CORS allows frontend origins (no wildcards for authenticated requests)
- [ ] Rate limiting uses Redis (not in-memory Map)

## Frontend Deployment (Vercel)

- [ ] Vercel project created with Root Directory: `apps/web`
- [ ] `NEXT_PUBLIC_API_URL` set to production backend URL
- [ ] `NEXT_PUBLIC_SOCKET_URL` set to production WebSocket URL (wss://)
- [ ] `NEXT_PUBLIC_APP_URL` set to production frontend URL
- [ ] Build command: `bun run build` (or `next build`)
- [ ] Install command: `bun install --frozen-lockfile`
- [ ] Preview deployment verified
- [ ] Production deployment promoted after preview verification
- [ ] Custom domain connected (if applicable)
- [ ] HTTPS enforced

## Post-Deployment Smoke Tests

- [ ] User can sign up and log in
- [ ] JWT cookie is set and sent with requests
- [ ] Protected routes return 401 without authentication
- [ ] FAN users cannot access ADMIN endpoints
- [ ] ADMIN users can create matches, teams, players
- [ ] Live match page loads and displays scorecard
- [ ] Socket.IO connection establishes (WebSocket, not polling fallback)
- [ ] Match room join/leave works
- [ ] Live score updates broadcast via WebSocket
- [ ] Chat messages send and receive in real-time
- [ ] Reactions (six, four, wicket) broadcast in real-time
- [ ] Predictions can be created and viewed
- [ ] AI commentary loads for a match
- [ ] Ask the Match returns grounded responses
- [ ] Statistics pages load without errors
- [ ] Mobile navigation works
- [ ] Error states display gracefully
- [ ] Health endpoint returns 200 from external monitoring

## Security

- [ ] No secrets committed to git (`.env` is in `.gitignore`)
- [ ] `NEXT_PUBLIC_*` variables contain no secrets
- [ ] CORS does not use wildcard for authenticated endpoints
- [ ] Cookies are `HttpOnly` and `Secure` in production
- [ ] JWT expires after 15 minutes
- [ ] Error responses do not leak stack traces or internal details
- [ ] PII redacted from logs (authorization headers, passwords, tokens)

## Monitoring

- [ ] Structured logging enabled (Pino JSON in production)
- [ ] Health check endpoint accessible externally
- [ ] Database connection errors logged
- [ ] Redis connection errors logged
- [ ] Socket.IO disconnections logged
- [ ] AI provider failures logged
- [ ] Deployment rollback plan documented
