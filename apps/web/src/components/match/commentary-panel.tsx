"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { useSocket } from "@/components/socket-provider";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Pagination } from "@/lib/types";

interface CommentaryItem {
    ballId: string;
    matchId: string;
    inningsId: string | null;
    inningsNumber: number | null;
    seq: number;
    over: number;
    ballInOver: number;
    delivery: string;
    striker: string | null;
    nonStriker: string | null;
    bowler: string | null;
    batterRuns: number;
    extras: number;
    totalRuns: number;
    extraType: string | null;
    isLegal: boolean;
    isWicket: boolean;
    wicketType: string | null;
    dismissedPlayer: string | null;
    fielder: string | null;
    originalCommentary: string | null;
    commentary: string | null;
    source: "AI" | "SCORING";
    provider: string | null;
    model: string | null;
    generatedAt: string | null;
}

interface CommentaryResponse {
    data: {
        matchId: string;
        matchTitle: string;
        matchStatus: string;
        commentary: CommentaryItem[];
        pagination: Pagination;
    };
}

export function CommentaryPanel({ matchId, role }: { matchId: string; role: "ADMIN" | "FAN" | null }) {
    const { socket } = useSocket();
    const [items, setItems] = useState<CommentaryItem[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState("");
    const [generatingId, setGeneratingId] = useState<string | null>(null);

    const load = useCallback(async (page = 1, append = false) => {
        if (append) setLoadingMore(true);
        else setLoading(true);
        setError("");
        try {
            const response = await apiFetch<CommentaryResponse>(
                `/api/ai/matches/${matchId}/commentary?page=${page}&limit=50`,
            );
            const incoming = response.data.commentary;
            setItems((current) => {
                if (!append) return incoming;
                const seen = new Set(current.map((item) => item.ballId));
                return [...current, ...incoming.filter((item) => !seen.has(item.ballId))];
            });
            setPagination(response.data.pagination);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load commentary"));
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [matchId]);

    useEffect(() => {
        void load(1, false);
    }, [load]);

    useEffect(() => {
        if (!socket) return;
        const refresh = (payload: { matchId?: string }) => {
            if (payload.matchId && payload.matchId !== matchId) return;
            void load(1, false);
        };
        const failed = (payload: { matchId?: string; message?: string }) => {
            if (payload.matchId && payload.matchId !== matchId) return;
            toast.error(payload.message || "AI commentary generation failed");
            void load(1, false);
        };
        socket.on("ai:commentary:generated", refresh);
        socket.on("ai:commentary:failed", failed);
        return () => {
            socket.off("ai:commentary:generated", refresh);
            socket.off("ai:commentary:failed", failed);
        };
    }, [socket, matchId, load]);

    async function generate(entry: CommentaryItem) {
        setGeneratingId(entry.ballId);
        try {
            await apiFetch(`/api/ai/matches/${matchId}/commentary/${entry.ballId}/generate`, {
                method: "POST",
                body: JSON.stringify({ force: entry.source === "AI" }),
            });
            toast.success(entry.source === "AI" ? "Commentary regenerated" : "AI commentary generated");
            await load(1, false);
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to generate AI commentary"));
        } finally {
            setGeneratingId(null);
        }
    }

    if (loading) return <LoadingState label="Loading commentary" rows={3} />;
    if (error) return <ErrorState message={error} onRetry={() => void load(1, false)} />;

    const sorted = [...items].sort((a, b) => {
        if (a.inningsNumber !== b.inningsNumber) {
            return (b.inningsNumber ?? 0) - (a.inningsNumber ?? 0);
        }
        return b.seq - a.seq;
    });

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-lg font-black">Ball-by-ball commentary</h2>
                    <p className="text-xs text-muted-foreground">
                        AI-enhanced delivery descriptions with the original scoring commentary preserved.
                    </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void load(1, false)}>
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </Button>
            </div>

            {items.length === 0 ? (
                <EmptyState
                    title="No deliveries yet"
                    description="Ball-by-ball commentary will appear once scoring begins for this match."
                    icon={<Sparkles className="h-5 w-5" />}
                />
            ) : (
                <div className="space-y-2.5">
                    {sorted.map((entry) => (
                        <Card key={entry.ballId} className={entry.isWicket ? "border-destructive/30" : undefined}>
                            <CardContent className="p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-start gap-3">
                                        <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-muted/60 px-1.5 py-1.5">
                                            <span className="text-sm font-black tabular-nums">{entry.delivery}</span>
                                            <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                                                {entry.inningsNumber ? `Inn ${entry.inningsNumber}` : "Ball"}
                                            </span>
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span
                                                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-black ${
                                                        entry.isWicket
                                                            ? "bg-destructive text-white"
                                                            : entry.batterRuns >= 4
                                                              ? "bg-primary text-primary-foreground"
                                                              : "bg-muted text-foreground"
                                                    }`}
                                                >
                                                    {entry.isWicket ? "W" : entry.totalRuns}
                                                </span>
                                                {entry.extraType && entry.extraType !== "NONE" && (
                                                    <Badge variant="outline" className="text-[10px]">
                                                        {entry.extraType.replace("_", " ")}
                                                    </Badge>
                                                )}
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        entry.source === "AI"
                                                            ? "border-violet-500/30 bg-violet-500/10 text-violet-300"
                                                            : "border-border text-muted-foreground"
                                                    }
                                                >
                                                    {entry.source === "AI" ? "AI" : "Scoring"}
                                                </Badge>
                                            </div>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {entry.striker || "Batter"} facing {entry.bowler || "Bowler"}
                                                {entry.nonStriker ? ` · ${entry.nonStriker} at the other end` : ""}
                                            </p>
                                            <p className="mt-2 text-sm leading-relaxed">
                                                {entry.commentary ||
                                                    entry.originalCommentary ||
                                                    "No description was recorded for this delivery."}
                                            </p>
                                            {entry.source === "AI" && (
                                                <p className="mt-1.5 text-[10px] text-muted-foreground">
                                                    Generated by {entry.provider || "AI"} · {entry.model || "model"}
                                                    {entry.generatedAt ? ` · ${formatRelativeTime(entry.generatedAt)}` : ""}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    {role === "ADMIN" && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={generatingId === entry.ballId}
                                            onClick={() => void generate(entry)}
                                        >
                                            <Bot className="h-3.5 w-3.5" />
                                            {generatingId === entry.ballId
                                                ? "Generating..."
                                                : entry.source === "AI"
                                                  ? "Regenerate"
                                                  : "Generate AI"}
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {pagination?.hasNextPage && (
                <div className="flex justify-center">
                    <Button
                        variant="outline"
                        disabled={loadingMore}
                        onClick={() => void load(pagination.page + 1, true)}
                    >
                        {loadingMore ? "Loading..." : "Load older deliveries"}
                    </Button>
                </div>
            )}
        </div>
    );
}
