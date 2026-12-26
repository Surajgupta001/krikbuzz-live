# Krikbuzz Live — Health Checks & Monitoring

## Health Endpoints

### `GET /api/health`
Basic service health check. Returns 200 if the Express server is running.

```json
{ "status": "ok" }
```

### `GET /api/health/ready`
Infrastructure readiness check. Returns 200 only when both PostgreSQL and Redis are connected.

```json
{
  "status": "ready",
  "checks": {
    "database": "connected",
    "redis": "connected"
  }
}
```

Returns 503 if either dependency is unavailable.

## Logging

The backend uses Pino for structured logging:

- **Development**: Pretty-printed console output with colors
- **Production**: JSON output to stdout

### Redacted Fields

The following are redacted from logs to prevent secret leakage:
- `req.headers.authorization`
- `password`
- `token`

### Production Log Fields

- `level`: Log level (info, warn, error, fatal)
- `time`: ISO-8601 timestamp
- `pid`: Process ID
- `hostname`: Hostname
- `msg`: Log message
- `req.*`: Request details (method, URL, statusCode, responseTime)
- `socketId`: Socket.IO connection ID (for real-time events)
- `userId`: Authenticated user ID (when available)

## Monitoring Recommendations

### External Monitoring
Configure an external monitoring service (UptimeRobot, Pingdom, Healthchecks.io, etc.) to:

1. Poll `GET /api/health/ready` every 1-5 minutes
2. Alert on 503 or non-200 responses
3. Alert on response time > 2 seconds

### Internal Metrics to Track

| Metric | Source | Alert Threshold |
|---|---|---|
| API response time | Pino request logger | p95 > 2s |
| Error rate | Error handler middleware | > 5% of requests |
| Database connection errors | `/api/health/ready` | Any failure |
| Redis connection errors | Redis error event | Any failure |
| Socket.IO disconnections | Socket disconnect event | Spike in rate |
| AI provider failures | AI service error logs | > 10% of AI requests |
| JWT validation failures | Auth middleware | Spike in rate |

### What NOT to Log

- Passwords or password hashes
- JWT tokens
- Authorization headers
- Personal data (email, name) unless necessary for debugging
- AI API keys
