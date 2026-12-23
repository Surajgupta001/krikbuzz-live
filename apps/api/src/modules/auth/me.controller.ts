import type { Request, Response, NextFunction } from "express";

import { prisma } from "../../lib/prisma.js";

export async function meController(_req: Request, res: Response, next: NextFunction) {
    try {
        const auth = res.locals.auth as {
            userId: string;
            role: string;
        };

        const user = await prisma.user.findUnique({
            where: { id: auth.userId },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true,
            },
        });

        if (!user) {
            res.status(401).json({
                error: {
                    code: "USER_NOT_FOUND",
                    message: "User account no longer exists",
                },
            });
            return;
        }

        res.json({ user });
    } catch (error) {
        next(error);
    }
}