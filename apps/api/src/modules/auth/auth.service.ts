import argon2 from "argon2";

import { prisma } from "../../lib/prisma.js";
import { Role } from "../../generated/prisma/client.js";

import type { SignupInput, LoginInput, ForgotPasswordInput } from "./auth.schema.js";

import { signAccessToken } from "./token.service.js";
import { env } from "../../config/env.js";

export class AuthError extends Error {
    constructor(
        message: string,
        public statusCode: number,
        public code: string
    ) {
        super(message);
        this.name = "AuthError";
    }
}

function publicUser(user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    createdAt: Date;
}) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
    };
}

export async function signup(input: SignupInput) {
    const existing = await prisma.user.findUnique({
        where: { email: input.email },
    });

    if (existing) {
        throw new AuthError(
            "Email is already registered",
            409,
            "EMAIL_ALREADY_EXISTS"
        );
    }

    const passwordHash = await argon2.hash(input.password, {
        type: argon2.argon2id,
    });

    try {
        const user = await prisma.user.create({
            data: {
                name: input.name,
                email: input.email,
                passwordHash,
                role: Role.FAN,
            },
        });

        const token = await signAccessToken(user.id, user.role);

        return {
            token,
            user: publicUser(user),
        };
    } catch (error) {
        // Handles concurrent registrations for the same email.
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            throw new AuthError(
                "Email is already registered",
                409,
                "EMAIL_ALREADY_EXISTS"
            );
        }

        throw error;
    }
}

export async function login(input: LoginInput) {
    const user = await prisma.user.findUnique({
        where: { email: input.email },
    });

    if (!user) {
        throw new AuthError(
            "Invalid email or password",
            401,
            "INVALID_CREDENTIALS"
        );
    }

    const validPassword = await argon2.verify(
        user.passwordHash,
        input.password
    );

    if (!validPassword) {
        throw new AuthError(
            "Invalid email or password",
            401,
            "INVALID_CREDENTIALS"
        );
    }

    const token = await signAccessToken(user.id, user.role);

    return {
        token,
        user: publicUser(user),
    };
}

export async function forgotPassword(input: ForgotPasswordInput) {
    const user = await prisma.user.findUnique({
        where: { email: input.email },
    });

    // Idempotent: always succeed to prevent email enumeration.
    if (user) {
        const resetToken = await signAccessToken(user.id, user.role);

        if (env.NODE_ENV === "development") {
            // eslint-disable-next-line no-console
            console.log(
                `[auth:forgot-password] reset token for ${user.email}: ${resetToken}`
            );
        }
    }

    return {
        message: "If an account exists for this email, a reset link has been sent.",
    };
}