import type { MatchFormat, MatchResultType, MatchStatus, NotificationType, Pagination, PlayerRole, PredictionStatus, ReactionType } from "@/lib/types";

export function normalizePagination(
    pagination: Pick<Pagination, "page" | "limit" | "total" | "totalPages"> &
        Partial<Pick<Pagination, "hasNextPage" | "hasPreviousPage">>,
): Pagination {
    return {
        ...pagination,
        hasNextPage: pagination.hasNextPage ?? pagination.page < pagination.totalPages,
        hasPreviousPage: pagination.hasPreviousPage ?? pagination.page > 1,
    };
}

export function formatDate(date: string | null | undefined, fallback = "Date TBA"): string {
    if (!date) return fallback;
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return fallback;
    return parsed.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

export function formatShortDate(date: string | null | undefined, fallback = "TBA"): string {
    if (!date) return fallback;
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return fallback;
    return parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export function formatRelativeTime(date: string | null | undefined): string {
    if (!date) return "";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "";
    const diffSeconds = Math.round((parsed.getTime() - Date.now()) / 1000);
    const abs = Math.abs(diffSeconds);
    const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    if (abs < 60) return formatter.format(diffSeconds, "second");
    if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), "minute");
    if (abs < 86400) return formatter.format(Math.round(diffSeconds / 3600), "hour");
    if (abs < 604800) return formatter.format(Math.round(diffSeconds / 86400), "day");
    return formatShortDate(date);
}

export function oversFromBalls(legalBalls: number): string {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function formatOvers(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return "0.0";
    if (typeof value === "string") return value;
    return oversFromBalls(value);
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
    if (value === null || value === undefined || Number.isNaN(value)) return "—";
    return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

export function formatPercent(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) return "0%";
    return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

export function initials(name: string | null | undefined): string {
    if (!name) return "?";
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}

export function roleLabel(role: PlayerRole | string): string {
    return role
        .toLowerCase()
        .split("_")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

export function matchStatusLabel(status: MatchStatus | string): string {
    if (status === "LIVE") return "Live";
    if (status === "COMPLETED") return "Completed";
    return "Scheduled";
}

export function resultTypeLabel(type: MatchResultType | string | null | undefined): string {
    if (!type) return "Result pending";
    return type
        .toLowerCase()
        .split("_")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

export function matchFormatLabel(format: MatchFormat | string): string {
    if (format === "TEST") return "Test";
    if (format === "ODI") return "ODI";
    return "T20";
}

export function predictionStatusLabel(status: PredictionStatus): string {
    if (status === "CORRECT") return "Correct";
    if (status === "INCORRECT") return "Incorrect";
    return "Pending";
}

export function notificationTypeLabel(type: NotificationType): string {
    return type
        .toLowerCase()
        .split("_")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

export const reactionLabels: Record<ReactionType, string> = {
    SIX: "Six",
    FOUR: "Four",
    WICKET: "Wicket",
    AMAZING: "Amazing",
    SUPPORT_TEAM_A: "Team A",
    SUPPORT_TEAM_B: "Team B",
};

export const reactionIcons: Record<ReactionType, string> = {
    SIX: "6",
    FOUR: "4",
    WICKET: "W",
    AMAZING: "★",
    SUPPORT_TEAM_A: "A",
    SUPPORT_TEAM_B: "B",
};
