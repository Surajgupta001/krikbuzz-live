import type { Request, Response, NextFunction } from "express";

import { signupSchema, loginSchema, forgotPasswordSchema } from "./auth.schema.js";

import { signup, login, forgotPassword } from "./auth.service.js";

import { env } from "../../config/env.js";

const COOKIE_NAME = "krikbuzz_access";

function setAuthCookie(res: Response, token: string) {
    res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 15 * 60 * 1000,
    });
}

export async function signupController(req: Request, res: Response, next: NextFunction) {
    try {
        const input = signupSchema.parse(req.body);
        const result = await signup(input);

        setAuthCookie(res, result.token);

        res.status(201).json(result);
    } catch (error) {
        next(error);
    }
}

export async function loginController(req: Request, res: Response, next: NextFunction ) {
    try {
        const input = loginSchema.parse(req.body);
        const result = await login(input);

        setAuthCookie(res, result.token);

        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

export async function logoutController(_req: Request, res: Response) {
    res.clearCookie(COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
    });

    res.status(200).json({
        message: "Logged out successfully",
    });
}

export async function forgotPasswordController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const input = forgotPasswordSchema.parse(req.body);
        const result = await forgotPassword(input);

        res.status(200).json({
            success: true,
            message: result.message,
        });
    } catch (error) {
        next(error);
    }
}