import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

const redis = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
});

redis.on("error", (error) => {
    logger.error({ error }, "Rate limit Redis connection error");
});

export interface RateLimitResult {
    allowed: boolean;
    limit: number;
    remaining: number;
    retryAfterSeconds: number;
}

export async function consumeRateLimit(
    key: string,
    limit: number,
    windowMs: number,
): Promise<RateLimitResult> {
    const now = Date.now();
    const windowKey = `ratelimit:${key}`;
    const ttlSeconds = Math.ceil(windowMs / 1000);

    try {
        const current = await redis.incr(windowKey);

        if (current === 1) {
            await redis.expire(windowKey, ttlSeconds);
        }

        const ttl = await redis.ttl(windowKey);

        if (current > limit) {
            return {
                allowed: false,
                limit,
                remaining: 0,
                retryAfterSeconds: Math.max(1, ttl > 0 ? ttl : 1),
            };
        }

        return {
            allowed: true,
            limit,
            remaining: limit - current,
            retryAfterSeconds: 0,
        };
    } catch (error) {
        logger.error({ error, key }, "Rate limit check failed, allowing request");
        return {
            allowed: true,
            limit,
            remaining: limit,
            retryAfterSeconds: 0,
        };
    }
}

export async function resetRateLimit(prefix?: string): Promise<void> {
    try {
        if (!prefix) {
            const keys = await redis.keys("ratelimit:*");
            if (keys.length > 0) {
                await redis.del(...keys);
            }
            return;
        }

        const keys = await redis.keys(`ratelimit:${prefix}*`);
        if (keys.length > 0) {
            await redis.del(...keys);
        }
    } catch (error) {
        logger.error({ error, prefix }, "Rate limit reset failed");
    }
}
