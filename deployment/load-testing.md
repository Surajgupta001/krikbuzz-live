# Krikbuzz Live — Load & Performance Testing

## Testing Methodology

Load tests should be run against a **staging environment** that mirrors production (same instance sizes, same database tier, same Redis tier). Do NOT run aggressive load tests against production without explicit authorization.

## Test Scenarios

### 1. Concurrent Live Match Viewers
**Scenario**: 500+ users viewing the same live match simultaneously
- Users connect via Socket.IO and join the match room
- Server emits score updates every 6 seconds (one ball)
- Measure: Socket connection stability, message broadcast latency, memory usage

### 2. Multiple Simultaneous Live Matches
**Scenario**: 10 concurrent live matches, 100 viewers each
- Each match has its own Socket.IO room
- Score updates broadcast independently per match
- Measure: Cross-room isolation, broadcast efficiency, Redis adapter overhead

### 3. Concurrent API Requests
**Scenario**: 200 concurrent HTTP requests to `/api/matches`, `/api/teams`, `/api/players`
- Mix of authenticated and unauthenticated requests
- Measure: API response time (p50, p95, p99), error rate, database query time

### 4. High-Frequency Scoring Updates
**Scenario**: Rapid ball-by-ball scoring (1 ball every 2 seconds for 10 minutes)
- Admin records balls via scoring API
- Socket.IO broadcasts to all match room viewers
- Measure: Write throughput, broadcast latency, database write performance

### 5. Chat Message Bursts
**Scenario**: 100 users sending chat messages simultaneously in one match room
- Measure: Chat throughput, message persistence, broadcast latency

### 6. Prediction Locking
**Scenario**: 500 users placing predictions before match start
- All predictions submitted within 30 seconds
- Measure: Unique constraint handling, database write contention, API response time

### 7. Statistics & Leaderboard Requests
**Scenario**: 100 concurrent requests to statistics endpoints
- Batting, bowling, fielding leaderboards
- Measure: Query time, database index effectiveness, response caching

## Performance Targets

| Metric | Target | Measurement |
|---|---|---|
| API response time (p95) | < 200ms | `/api/matches`, `/api/teams`, `/api/players` |
| API response time (p99) | < 500ms | Complex queries (statistics, predictions) |
| Socket.IO connection time | < 1000ms | WebSocket handshake + auth |
| Socket broadcast latency | < 100ms | Score update → all room viewers |
| Error rate | < 1% | All endpoints under load |
| Database query time (p95) | < 50ms | Indexed queries |
| Database query time (p99) | < 200ms | Complex aggregations |
| Memory usage | < 70% | Backend instance under load |
| CPU usage | < 80% | Backend instance under load |

## Tools

- **autocannon** or **k6** for HTTP load testing
- **websocket-bench** or custom Socket.IO test client for WebSocket testing
- **clinic.js** for Node.js profiling
- **PgHero** or database query EXPLAIN ANALYZE for slow query identification

## Test Execution

```bash
# Example: k6 HTTP load test
k6 run scripts/load-test.http.js

# Example: Socket.IO connection test
node scripts/load-test.socket.js --connections 500 --matches 1
```

## What NOT to Do

- ❌ Do not run load tests against production without authorization
- ❌ Do not use real user data in load tests
- ❌ Do not run destructive operations (delete matches, purge data) during load tests
- ❌ Do not exceed your hosting provider's rate limits during testing
