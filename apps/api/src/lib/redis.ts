
import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

export const redis = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true
});

redis.on("error", (error) => {
    logger.error({ error }, "Redis connection error");
});

redis.on("connect", () => {
    logger.info("Redis connected");
});
