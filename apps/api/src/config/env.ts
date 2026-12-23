
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),

    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),

    API_HOST: z.string().default("0.0.0.0"),

    DATABASE_URL: z.string().url(),

    REDIS_URL: z.string().url(),

    WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
    JWT_SECRET: z.string().min(32),
    JWT_ISSUER: z.string().default("krikbuzz-live"),
    JWT_AUDIENCE: z.string().default("krikbuzz-users"),
    JWT_EXPIRES_IN: z.string().default("15m"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error("Invalid environment configuration:");
    console.error(parsed.error.flatten().fieldErrors);
    process.exit(1);
}

export const env = Object.freeze(parsed.data);
