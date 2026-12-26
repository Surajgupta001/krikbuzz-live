
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";

import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { healthRouter } from "./routes/health.routes.js";

import cookieParser from "cookie-parser";

import { authRouter } from "./modules/auth/auth.routes.js";
import { matchRouter } from "./modules/matches/match.routes.js";
import { ZodError } from "zod";
import { AuthError } from "./modules/auth/auth.service.js";
import teamRoutes from "./modules/teams/team.routes.js";
import playerRoutes from "./modules/players/player.routes.js";
import { inningsRouter } from "./modules/innings/innings.routes.js";
import { scoringRouter } from "./modules/scoring/scoring.routes.js";
import { statisticsRouter } from "./modules/statistics/statistics.routes.js";
import { StatisticsError } from "./modules/statistics/statistics.errors.js";
import { predictionsRouter } from "./modules/predictions/predictions.routes.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { engagementRouter } from "./modules/engagement/engagement.routes.js";
import { aiRouter } from "./modules/ai/ai.routes.js";

export const app = express();

app.disable("x-powered-by");

app.use(helmet());

const corsOrigin = (() => {
    const origins = new Set<string>();
    if (env.WEB_ORIGIN) origins.add(env.WEB_ORIGIN);
    const additionalOrigins = env.ALLOWED_ORIGINS
        ? env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
        : [];
    for (const origin of additionalOrigins) origins.add(origin);
    return Array.from(origins);
})();

app.use(
    cors({
        origin: corsOrigin,
        credentials: true,
    })
);

app.use(express.json({ limit: "1mb" }));

app.use(pinoHttp({ logger }));

app.use(cookieParser());

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/matches", matchRouter);
app.use("/api/teams", teamRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/innings", inningsRouter);
app.use("/api/scoring", scoringRouter);
app.use("/api/statistics", statisticsRouter);
app.use("/api/predictions", predictionsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/engagement", engagementRouter);
app.use("/api/ai", aiRouter);

app.use((_req, res) => {
    res.status(404).json({
        error: {
            code: "NOT_FOUND",
            message: "Route not found"
        }
    });
});

app.use(
    (
        error: unknown,
        _req: express.Request,
        res: express.Response,
        _next: express.NextFunction
    ) => {
        if (error instanceof ZodError) {
            res.status(422).json({
                error: {
                    code: "VALIDATION_ERROR",
                    message: "Request validation failed",
                    details: error.issues.map((issue) => ({
                        field: issue.path.join("."),
                        message: issue.message,
                    })),
                },
            });
            return;
        }

        if (error instanceof AuthError) {
            res.status(error.statusCode).json({
                error: {
                    code: error.code,
                    message: error.message,
                },
            });
            return;
        }

        if (error instanceof StatisticsError) {
            res.status(error.statusCode).json({
                error: {
                    code: error.code,
                    message: error.message,
                },
            });
            return;
        }

        if (
            typeof error === "object" &&
            error !== null &&
            "statusCode" in error &&
            "code" in error &&
            typeof (error as { statusCode?: unknown }).statusCode === "number" &&
            typeof (error as { code?: unknown }).code === "string"
        ) {
            const normalized = error as {
                statusCode: number;
                code: string;
                message?: string;
            };
            res.status(normalized.statusCode).json({
                error: {
                    code: normalized.code,
                    message:
                        typeof normalized.message === "string"
                            ? normalized.message
                            : "Request failed",
                },
            });
            return;
        }

        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2025"
        ) {            res.status(404).json({
                error: {
                    code: "RESOURCE_NOT_FOUND",
                    message: "Requested resource was not found",
                },
            });
            return;
        }

        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            res.status(409).json({
                error: {
                    code: "CONFLICT",
                    message: "A record with these unique values already exists",
                },
            });
            return;
        }

        const statusCode =
            typeof error === "object" &&
            error !== null &&
            "statusCode" in error
                ? (error as { statusCode?: unknown }).statusCode
                : undefined;

        if (typeof statusCode === "number") {
            res.status(statusCode).json({
                error: {
                    code:
                        statusCode === 404
                            ? "NOT_FOUND"
                            : statusCode === 409
                              ? "CONFLICT"
                              : "ERROR",
                    message:
                        error instanceof Error
                            ? error.message
                            : "Request failed",
                },
            });
            return;
        }

        logger.error({ error }, "Unhandled request error");

        res.status(500).json({
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Something went wrong",
            },
        });
    }
);