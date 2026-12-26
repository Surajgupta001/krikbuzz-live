# Krikbuzz Live — Security Checklist

## Authentication & Authorization

- [ ] JWT_SECRET is at least 32 random characters
- [ ] JWT tokens expire after 15 minutes
- [ ] JWT_SECRET is never committed to git
- [ ] JWT_SECRET is rotated periodically
- [ ] Passwords hashed with argon2id
- [ ] FAN role cannot access ADMIN endpoints (403)
- [ ] Unauthenticated requests to protected endpoints return 401
- [ ] Cookie-based sessions use `HttpOnly` and `Secure` flags in production
- [ ] SameSite=`lax` on auth cookies

## CORS & Network

- [ ] CORS does not use `*` wildcard for authenticated requests
- [ ] `WEB_ORIGIN` set to production frontend URL
- [ ] `ALLOWED_ORIGINS` includes all preview/production frontend URLs
- [ ] Socket.IO CORS matches Express CORS configuration
- [ ] HTTPS enforced in production (Vercel automatic, backend host TLS)

## Data Protection

- [ ] `DATABASE_URL` uses SSL (`sslmode=require`)
- [ ] `REDIS_URL` uses TLS (`rediss://`) where supported
- [ ] Database credentials never committed to git
- [ ] Redis credentials never committed to git
- [ ] AI API keys stored as backend secrets only
- [ ] No `NEXT_PUBLIC_*` variable contains secrets
- [ ] Error responses sanitized (no stack traces, no internal details)
- [ ] PII redacted from logs (authorization, password, token fields)

## Input Validation

- [ ] All API inputs validated with Zod schemas
- [ ] Request body size limited to 1MB
- [ ] UUID format validated for all ID parameters
- [ ] SQL injection prevented via Prisma parameterized queries
- [ ] Rate limiting applied to chat, reactions, AI endpoints

## Real-Time Security

- [ ] Socket.IO connections authenticated via JWT
- [ ] Socket.IO Redis adapter used for multi-instance broadcasting
- [ ] Match room join validates match existence
- [ ] Chat room join validates match existence
- [ ] Unauthorized Socket.IO connections rejected

## Infrastructure

- [ ] PostgreSQL managed service with automated backups
- [ ] Redis managed service with persistence
- [ ] Health check endpoint (`/api/health/ready`) monitored externally
- [ ] Structured logging with Pino (JSON in production)
- [ ] Secret rotation procedure documented
- [ ] Deployment rollback plan documented

## Secrets Never Committed

- `.env`
- `.env.local`
- `.env.production`
- `.env.development`
- Any file containing real JWT_SECRET, DATABASE_URL, REDIS_URL, AI_API_KEY
