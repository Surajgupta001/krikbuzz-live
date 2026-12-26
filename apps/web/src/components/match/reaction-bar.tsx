"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { reactionIcons, reactionLabels } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { useSocket } from "@/components/socket-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ReactionCounts, ReactionType } from "@/lib/types";

const reactionOrder: ReactionType[] = [
    "SIX",
    "FOUR",
    "WICKET",
    "AMAZING",
    "SUPPORT_TEAM_A",
    "SUPPORT_TEAM_B",
];

const emptyCounts: ReactionCounts = {
    total: 0,
    byType: {
        SIX: 0,
        FOUR: 0,
        WICKET: 0,
        AMAZING: 0,
        SUPPORT_TEAM_A: 0,
        SUPPORT_TEAM_B: 0,
    },
    supportTeamA: 0,
    supportTeamB: 0,
};

interface ReactionCountsResponse {
    data: {
        counts: ReactionCounts;
        total: number;
        totalReactions: number;
    };
    counts?: ReactionCounts;
}

export function ReactionBar({ matchId }: { matchId: string }) {
    const { user } = useAuth();
    const { socket, status } = useSocket();
    const [counts, setCounts] = useState<ReactionCounts>(emptyCounts);
    const [sending, setSending] = useState<ReactionType | null>(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const response = await apiFetch<ReactionCountsResponse>(
                `/api/engagement/matches/${matchId}/reactions`,
            );
            setCounts(response.data.counts ?? emptyCounts);
        } catch {
            setCounts(emptyCounts);
        } finally {
            setLoading(false);
        }
    }, [matchId]);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (!socket) return;
        const handleReaction = (payload: { matchId?: string; counts?: ReactionCounts }) => {
            if (payload.matchId && payload.matchId !== matchId) return;
            const nextCounts = payload.counts;
            if (nextCounts) setCounts(nextCounts);
        };
        socket.on("reaction:new", handleReaction);
        return () => {
            socket.off("reaction:new", handleReaction);
        };
    }, [socket, matchId]);

    async function sendReaction(reaction: ReactionType) {
        if (!user) {
            toast.error("Sign in to react to the match.");
            return;
        }
        setSending(reaction);
        try {
            if (socket && status === "connected") {
                setCounts((current) => ({
                    ...current,
                    total: current.total + 1,
                    byType: { ...current.byType, [reaction]: current.byType[reaction] + 1 },
                    supportTeamA:
                        reaction === "SUPPORT_TEAM_A"
                            ? current.supportTeamA + 1
                            : current.supportTeamA,
                    supportTeamB:
                        reaction === "SUPPORT_TEAM_B"
                            ? current.supportTeamB + 1
                            : current.supportTeamB,
                }));
            }
            const response = await apiFetch<ReactionCountsResponse>(
                `/api/engagement/matches/${matchId}/reactions`,
                {
                    method: "POST",
                    body: JSON.stringify({ reaction }),
                },
            );
            setCounts(response.data.counts);
            toast.success(`${reactionLabels[reaction]} reaction sent`);
        } catch (error) {
            toast.error(getErrorMessage(error, "Unable to send reaction"));
            void load();
        } finally {
            setSending(null);
        }
    }

    return (
        <Card>
            <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold">Fan reactions</p>
                        <p className="text-xs text-muted-foreground">
                            {loading ? "Loading live reactions..." : `${counts.total} reaction${counts.total === 1 ? "" : "s"}`}
                        </p>
                    </div>
                    <Badge variant="secondary">Live</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                    {reactionOrder.map((reaction) => (
                        <Button
                            key={reaction}
                            variant="outline"
                            size="sm"
                            disabled={sending !== null}
                            onClick={() => void sendReaction(reaction)}
                            className={cn(
                                "gap-2",
                                sending === reaction && "opacity-60",
                                reaction.startsWith("SUPPORT") &&
                                    "border-amber-500/25 hover:border-amber-500/50",
                            )}
                        >
                            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/10 text-[10px] font-black text-primary">
                                {reactionIcons[reaction]}
                            </span>
                            {reactionLabels[reaction]}
                            <span className="text-xs tabular-nums text-muted-foreground">
                                {counts.byType[reaction] ?? 0}
                            </span>
                        </Button>
                    ))}
                </div>
                {!user && (
                    <p className="mt-3 text-xs text-muted-foreground">
                        Sign in to add your reaction to the crowd.
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
