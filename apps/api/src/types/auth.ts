import type { Role } from "../generated/prisma/client.js";

export interface AuthContext {
    userId: string;
    role: Role;
}