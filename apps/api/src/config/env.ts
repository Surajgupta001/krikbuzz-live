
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

    ALLOWED_ORIGINS: z.string().optional(),
    JWT_SECRET: z.string().min(32),
    JWT_ISSUER: z.string().default("krikbuzz-live"),
    JWT_AUDIENCE: z.string().default("krikbuzz-users"),
    JWT_EXPIRES_IN: z.string().default("15m"),

    AI_PROVIDER: z.string().trim().optional(),
    AI_API_KEY: z.string().trim().optional(),
    AI_MODEL: z.string().trim().optional(),
    AI_BASE_URL: z.string().trim().optional(),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).optional(),
    AI_MAX_TOKENS: z.coerce.number().int().min(1).max(32000).optional(),
    AI_TEMPERATURE: z.coerce.number().min(0).max(2).optional(),
    AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).optional(),
    AI_RETRY_DELAY_MS: z.coerce.number().int().min(0).max(10000).optional(),
    AI_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10000).optional(),
    AI_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).optional(),

    GROQ_API_KEY: z.string().trim().optional(),
    GROQ_MODEL: z.string().trim().optional(),
    OPENAI_API_KEY: z.string().trim().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error("Invalid environment configuration:");
    console.error(parsed.error.flatten().fieldErrors);
    process.exit(1);
}

export const env = Object.freeze(parsed.data);
