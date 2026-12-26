import { z } from "zod";

export const signupSchema = z.object({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().email().max(254).transform(
        (value) => value.toLowerCase()
    ),
    password: z.string().min(10).max(128),
}).strict();

export const loginSchema = z.object({
    email: z.string().trim().email().max(254).transform(
        (value) => value.toLowerCase()
    ),
    password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({
    email: z.string().trim().email().max(254).transform(
        (value) => value.toLowerCase()
    ),
}).strict();

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;