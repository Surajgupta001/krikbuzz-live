
import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";

export const healthRouter = Router();

// Required evaluator contract
healthRouter.get("/", (_req, res) => {
    res.status(200).json({
        status: "ok"
    });
});

// Infrastructure readiness
healthRouter.get("/ready", async (_req, res) => {
    const checks = {
        database: "unavailable",
        redis: "unavailable"
    };

    try {
        await prisma.$queryRaw`SELECT 1`;
        checks.database = "connected";
    } catch {
        // Keep service status unavailable.
    }

    try {
        await redis.ping();
        checks.redis = "connected";
    } catch {
        // Keep service status unavailable.
    }

    const ready =
        checks.database === "connected" &&
        checks.redis === "connected";

    res.status(ready ? 200 : 503).json({
        status: ready ? "ready" : "not_ready",
        checks
    });
});
