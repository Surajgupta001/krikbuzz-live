export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export interface ApiErrorDetail {
    field: string;
    message: string;
}

interface ApiErrorBody {
    error?: {
        code?: string;
        message?: string;
        details?: ApiErrorDetail[];
    };
    message?: string;
}

export class ApiError extends Error {
    status: number;
    code: string;
    details: ApiErrorDetail[];

    constructor(message: string, status: number, code = "REQUEST_FAILED", details: ApiErrorDetail[] = []) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

interface ApiOptions extends RequestInit {
    token?: string;
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
    const { token, headers, ...rest } = options;

    let response: Response;
    try {
        response = await fetch(`${API_URL}${path}`, {
            ...rest,
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...headers,
            },
        });
    } catch {
        throw new ApiError(
            "Unable to reach the KrikBuzz API. Check your connection and try again.",
            0,
            "NETWORK_ERROR",
        );
    }

    const contentType = response.headers.get("content-type") ?? "";
    const text = await response.text();
    let data: unknown = null;
    if (text) {
        if (contentType.includes("json")) {
            try {
                data = JSON.parse(text);
            } catch {
                data = null;
            }
        } else {
            data = text;
        }
    }

    if (!response.ok) {
        const body = (data ?? {}) as ApiErrorBody;
        const message = body.error?.message || body.message || `Request failed (${response.status})`;
        throw new ApiError(
            message,
            response.status,
            body.error?.code ?? "REQUEST_FAILED",
            body.error?.details ?? [],
        );
    }

    return data as T;
}

export function getErrorMessage(error: unknown, fallback = "Something went wrong"): string {
    if (error instanceof Error && error.message) return error.message;
    if (typeof error === "string" && error) return error;
    return fallback;
}

export function buildQuery(params: Record<string, string | number | boolean | null | undefined>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "") continue;
        search.set(key, String(value));
    }
    const query = search.toString();
    return query ? `?${query}` : "";
}
