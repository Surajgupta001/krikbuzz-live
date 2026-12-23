import { SignJWT, jwtVerify, type JWTPayload } from "jose";

import { env } from "../../config/env.js";
import type { Role } from "../../generated/prisma/client.js";

const secret = new TextEncoder().encode(env.JWT_SECRET);

export async function signAccessToken(userId: string, role: Role): Promise<string> {
    return new SignJWT({ role })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuer(env.JWT_ISSUER)
        .setAudience(env.JWT_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(env.JWT_EXPIRES_IN)
        .sign(secret);
}

export async function verifyAccessToken(token: string) {
    const { payload } = await jwtVerify(token, secret, {
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        algorithms: ["HS256"],
    });

    return payload;
}