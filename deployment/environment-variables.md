# Krikbuzz Live — Environment Variables

## Frontend (Vercel)

All `NEXT_PUBLIC_*` variables are embedded in the browser at build time. **Never** put secrets here.

| Variable | Required | Description | Example |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Production backend API URL | `https://api.krikbuzz-live.com` |
| `NEXT_PUBLIC_SOCKET_URL` | Yes | Production WebSocket URL for Socket.IO | `wss://api.krikbuzz-live.com` |
| `NEXT_PUBLIC_APP_URL` | Yes | Production frontend URL (for redirects, emails) | `https://krikbuzz-live.vercel.app` |

### Vercel Configuration

1. Go to your Vercel project → Settings → Environment Variables
2. Add each variable for **Production** and **Preview** environments
3. Preview variables can point to preview/staging backend URLs
4. Redeploy after adding variables

## Backend (Persistent Host)

All backend variables are server-only. **Never** expose these to the frontend.

| Variable | Required | Description | Example |
|---|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (SSL required) | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `DIRECT_URL` | Yes | Direct DB connection for Prisma migrations (no pooler) | `postgresql://user:pass@host:5432/db` |
| `REDIS_URL` | Yes | Redis connection string (TLS recommended) | `rediss://user:pass@host:6379` |
| `NODE_ENV` | Yes | `production` | `production` |
| `API_PORT` | No | Port to listen on (default: 4000) | `4000` |
| `API_HOST` | No | Host to bind to | `0.0.0.0` |
| `WEB_ORIGIN` | Yes | Primary frontend origin for CORS | `https://krikbuzz-live.vercel.app` |
| `ALLOWED_ORIGINS` | No | Additional CORS origins (comma-separated) | `https://preview.vercel.app,https://staging.example.com` |
| `JWT_SECRET` | Yes | JWT signing secret (min 32 chars) | `32+ random characters` |
| `JWT_ISSUER` | No | JWT issuer (default: `krikbuzz-live`) | `krikbuzz-live` |
| `JWT_AUDIENCE` | No | JWT audience (default: `krikbuzz-users`) | `krikbuzz-users` |
| `JWT_EXPIRES_IN` | No | JWT expiry (default: `15m`) | `15m` |
| `AI_PROVIDER` | No | AI provider name (`groq`, `openai`, etc.) | `groq` |
| `AI_API_KEY` | No | AI provider API key | `sk-...` |
| `AI_MODEL` | No | AI model name | `llama-3.1-70b-versatile` |
| `AI_BASE_URL` | No | AI provider base URL | `https://api.groq.com/openai/v1` |
| `AI_TIMEOUT_MS` | No | AI request timeout in ms | `30000` |
| `AI_MAX_TOKENS` | No | Max completion tokens | `1000` |
| `AI_TEMPERATURE` | No | AI temperature (0-2) | `0.4` |
| `AI_MAX_RETRIES` | No | Max AI retries | `2` |
| `AI_RETRY_DELAY_MS` | No | Delay between retries in ms | `250` |
| `AI_RATE_LIMIT_MAX` | No | AI rate limit max requests | `30` |
| `AI_RATE_LIMIT_WINDOW_MS` | No | AI rate limit window in ms | `60000` |
| `GROQ_API_KEY` | No | Groq API key fallback | `gsk_...` |
| `GROQ_MODEL` | No | Groq model fallback | `llama-3.1-70b-versatile` |
| `OPENAI_API_KEY` | No | OpenAI API key fallback | `sk-...` |

## Secret Rotation

1. Generate new `JWT_SECRET` (32+ random characters)
2. Add new secret to hosting platform env vars
3. Redeploy backend
4. All existing JWTs become invalid; users must re-authenticate
5. Remove old secret after confirming all users have re-authenticated

## Never Commit

- `.env` (anywhere)
- `.env.local`, `.env.production`, etc.
- Any file containing real passwords, API keys, or JWT secrets
- Only `.env.example` files are committed
