# Krikbuzz Live — Database Migration Guide

## Prisma 7 Production Migration Strategy

### Migration Workflow

1. **Development**: Use `prisma migrate dev` for local schema changes
2. **Staging/Preview**: Use `prisma migrate deploy` against a staging database
3. **Production**: Use `prisma migrate deploy` as a controlled release step

### Production Deployment Steps

```bash
# 1. Generate Prisma Client
bun run db:generate

# 2. Apply migrations to production database
bun run db:migrate

# 3. Start the application
bun run start
```

### What NOT to Do in Production

- ❌ Never run `prisma migrate dev` against production (it can reset the database)
- ❌ Never run `prisma db push` as a substitute for migrations (it bypasses migration history)
- ❌ Never run destructive seed scripts automatically
- ❌ Never delete production data during deployment
- ❌ Never run migrations after directing traffic to a new schema version

### Migration Rollback

Prisma does not support automatic `down` migrations. To rollback:

1. Create a new migration that reverses the changes:
   ```bash
   bunx prisma migrate dev --name rollback_changes
   ```
2. Apply the rollback migration to production:
   ```bash
   bun run db:migrate
   ```
3. If data loss is unacceptable, restore from database backup instead

### Database Indexes

The following indexes are defined in `prisma/schema.prisma`:

| Model | Index | Purpose |
|---|---|---|
| `Match` | `[status, scheduledAt]` | Live/upcoming match queries |
| `Match` | `[createdAt]` | Recent matches |
| `Match` | `[format]` | Format filtering |
| `Match` | `[teamAId]` / `[teamBId]` | Team-specific matches |
| `Match` | `[winnerTeamId]` | Winner lookups |
| `Innings` | `[matchId, status]` | Innings status per match |
| `Innings` | `[battingTeamId]` / `[bowlingTeamId]` | Team innings |
| `Ball` | `[matchId, seq]` | Ball sequence lookup |
| `Ball` | `[matchId, innings, over]` | Over-by-over analysis |
| `Prediction` | `[userId, matchId]` (unique) | One prediction per user per match |
| `Prediction` | `[matchId, status]` | Prediction status per match |
| `ChatMessage` | `[matchId, isDeleted, createdAt]` | Chat history per match |
| `Notification` | `[userId, isRead, createdAt]` | Unread notifications |
| `AIUsage` | `[matchId, createdAt]` | AI usage per match |

### Connection Pooling

Use a connection pooler (PgBouncer, Neon serverless driver) if the backend is deployed on a serverless platform. For persistent hosts (Railway, Render, Fly.io), direct connections via `DATABASE_URL` are sufficient.

The Prisma client uses `@prisma/adapter-pg` for PostgreSQL-specific features.

### Backup

- Enable automated daily backups on your PostgreSQL provider
- Enable point-in-time recovery (PITR) if available
- Test restoration procedures quarterly
- Never store backup credentials in the repository
