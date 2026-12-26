import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "./token.service.js";
import { Role } from "../../generated/prisma/client.js";

const COOKIE_NAME = "krikbuzz_access";

export async function authenticate(req: Request, res: Response, next: NextFunction) {
    try {
        const authorization = req.headers.authorization;

        const bearerToken = authorization?.startsWith("Bearer ")
            ? authorization.slice(7)
            : undefined;

        const token = bearerToken || req.cookies?.[COOKIE_NAME];

        if (!token) {
            res.status(401).json({
                error: {
                    code: "UNAUTHORIZED",
                    message: "Authentication required",
                },
            });
            return;
        }

        const payload = await verifyAccessToken(token);

        if (!payload.sub || (payload.role !== Role.FAN && payload.role !== Role.ADMIN)) {
            throw new Error("Invalid token claims");
        }

        res.locals.auth = {
            userId: payload.sub,
            role: payload.role,
        };

        next();
    } catch {
        res.status(401).json({
            error: {
                code: "INVALID_TOKEN",
                message: "Invalid or expired authentication token",
            },
        });
    }
}

export async function optionalAuthenticate(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const authorization = req.headers.authorization;
        const bearerToken = authorization?.startsWith("Bearer ")
            ? authorization.slice(7)
            : undefined;
        const token = bearerToken || req.cookies?.[COOKIE_NAME];

        if (!token) {
            next();
            return;
        }

        const payload = await verifyAccessToken(token);
        if (
            payload.sub &&
            (payload.role === Role.FAN || payload.role === Role.ADMIN)
        ) {
            res.locals.auth = {
                userId: payload.sub,
                role: payload.role,
            };
        }
    } catch {
        res.locals.auth = undefined;
    }

    next();
}

export function authorize(...allowedRoles: Role[]) {
    return (_req: Request, res: Response, next: NextFunction) => {
        const auth = res.locals.auth as | { userId: string; role: Role } | undefined;

        if (!auth) {
            res.status(401).json({
                error: {
                    code: "UNAUTHORIZED",
                    message: "Authentication required",
                },
            });
            return;
        }

        if (!allowedRoles.includes(auth.role)) {
            res.status(403).json({
                error: {
                    code: "FORBIDDEN",
                    message: "Insufficient permissions",
                },
            });
            return;
        }

        next();
    };
}