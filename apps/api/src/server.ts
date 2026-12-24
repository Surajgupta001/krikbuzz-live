import { createServer } from "node:http";

import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";

import { initializeSocket, closeSocket } from "./realtime/socket.js";

async function bootstrap() {
    try {
        await prisma.$connect();
        logger.info("PostgreSQL connected");

        await redis.connect();
        logger.info("Redis connection established");

        const server = createServer(app);

        initializeSocket(server);

        server.listen(env.API_PORT, env.API_HOST, () => {
            logger.info(
                `Krikbuzz API running at http://localhost:${env.API_PORT}`,
            );

            logger.info(
                `Krikbuzz Socket.IO running on port ${env.API_PORT}`,
            );
        });

        let shuttingDown = false;

        const shutdown = async (signal: string) => {
            if (shuttingDown) return;
            shuttingDown = true;

            logger.info({ signal }, "Shutting down API");

            server.close(async () => {
                try {
                    await Promise.all([
                        closeSocket(),
                        prisma.$disconnect(),
                        redis.quit(),
                    ]);

                    logger.info("All connections closed");
                    process.exit(0);
                } catch (error) {
                    logger.error({ error }, "Shutdown error");
                    process.exit(1);
                }
            });
        };

        process.on("SIGINT", () => void shutdown("SIGINT"));
        process.on("SIGTERM", () => void shutdown("SIGTERM"));
    } catch (error) {
        logger.fatal({ error }, "API bootstrap failed");

        await Promise.allSettled([
            closeSocket(),
            prisma.$disconnect(),
            redis.quit(),
        ]);

        process.exit(1);
    }
}

void bootstrap();