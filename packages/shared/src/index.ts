
export type UserRole = "FAN" | "ADMIN";

export type MatchStatus =
    | "SCHEDULED"
    | "LIVE"
    | "COMPLETED";

export interface HealthResponse {
    status: "ok";
}
