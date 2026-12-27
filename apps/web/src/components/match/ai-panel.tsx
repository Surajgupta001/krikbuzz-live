"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
    Bot,
    Clock,
    Lightbulb,
    MessageSquareText,
    Plus,
    RefreshCw,
    Send,
    Sparkles,
    Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ApiError, apiFetch, getErrorMessage } from "@/lib/api";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { useSocket } from "@/components/socket-provider";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { MatchDetails, Role } from "@/lib/types";

type AiTab = "insights" | "summary" | "ask";

interface AiMetadata {
    recordId?: string;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: string;
    sourceVersion?: string;
}

interface MatchInsightsData {
    generated: boolean;
    cached: boolean;
    dataAvailable: boolean;
    aiInterpretation: {
        battingMomentum: string;
        bowlingPerformance: string;
        runRateComparison: string;
        partnershipImpact: string;
        wicketImpact: string;
        teamComparison: string;
        pressureAssessment: string;
        interpretation: string;
        turningPoints: string[];
        playerHighlights: string[];
        dataAvailable: boolean;
    };
    metadata: AiMetadata;
}

interface InningsSummaryData {
    generated: boolean;
    cached: boolean;
    summary: {
        headline: string;
        overview: string;
        turningPoints: string[];
        strongPhases: string[];
        weakPhases: string[];
        topBatter: string;
        topBowler: string;
        importantPartnership: string;
        assessment: string;
        dataAvailable: boolean;
    };
    innings: {
        id: string;
        inningsNumber: number;
        status: string;
        live: boolean;
        format: string;
    };
    metadata: AiMetadata;
}

interface ConversationSummary {
    id: string;
    matchId: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    messageCount?: number;
}

interface ConversationMessage {
    id: string;
    conversationId: string;
    role: "USER" | "ASSISTANT";
    content: string;
    createdAt: string;
}

interface Envelope<T> {
    data: T;
}

const insightFields: Array<{ key: keyof MatchInsightsData["aiInterpretation"]; label: string }> = [
    { key: "battingMomentum", label: "Batting momentum" },
    { key: "bowlingPerformance", label: "Bowling performance" },
    { key: "runRateComparison", label: "Run rate comparison" },
    { key: "partnershipImpact", label: "Partnership impact" },
    { key: "wicketImpact", label: "Wicket impact" },
    { key: "teamComparison", label: "Team comparison" },
    { key: "pressureAssessment", label: "Pressure assessment" },
    { key: "interpretation", label: "Overall interpretation" },
];

function isUnavailableError(error: unknown): boolean {
    return (
        error instanceof ApiError &&
        (error.code === "AI_NOT_CONFIGURED" ||
            error.code === "AI_PROVIDER_UNAVAILABLE" ||
            error.status === 503)
    );
}

function friendlyAiError(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        if (error.code === "AI_NOT_CONFIGURED" || error.code === "AI_PROVIDER_UNAVAILABLE") {
            return "AI is not available right now because no AI provider is configured. Grounded match data is still available below and in the statistics tab.";
        }
        if (error.code === "AI_RATE_LIMITED") {
            return error.message || "AI rate limit reached. Please wait a moment and try again.";
        }
        return error.message || fallback;
    }
    return getErrorMessage(error, fallback);
}

function AiUnavailable({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/10 text-amber-400">
                    <Bot className="h-5 w-5" />
                </span>
                <div>
                    <p className="font-bold">AI unavailable</p>
                    <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">{message}</p>
                </div>
                <Button variant="outline" size="sm" onClick={onRetry}>
                    <RefreshCw className="h-3.5 w-3.5" /> Try again
                </Button>
            </CardContent>
        </Card>
    );
}

export function AiPanel({ match, role }: { match: MatchDetails; role: Role | null }) {
    const { user } = useAuth();
    const { socket } = useSocket();
    const [tab, setTab] = useState<AiTab>("insights");
    const [insights, setInsights] = useState<MatchInsightsData | null>(null);
    const [insightsLoading, setInsightsLoading] = useState(true);
    const [insightsBusy, setInsightsBusy] = useState(false);
    const [insightsError, setInsightsError] = useState<"" | "unavailable" | "error">("");
    const [insightsMessage, setInsightsMessage] = useState("");

    const innings = useMemo(
        () => [...match.innings].sort((a, b) => a.inningsNumber - b.inningsNumber),
        [match.innings],
    );
    const defaultInningsId =
        innings.find((item) => item.status === "IN_PROGRESS")?.id ?? innings[innings.length - 1]?.id ?? "";
    const [selectedInningsId, setSelectedInningsId] = useState(defaultInningsId);
    const [summary, setSummary] = useState<InningsSummaryData | null>(null);
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [summaryBusy, setSummaryBusy] = useState(false);
    const [summaryError, setSummaryError] = useState<"" | "unavailable" | "error">("");
    const [summaryMessage, setSummaryMessage] = useState("");

    const [conversations, setConversations] = useState<ConversationSummary[]>([]);
    const [conversationsLoading, setConversationsLoading] = useState(false);
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ConversationMessage[]>([]);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [messagesError, setMessagesError] = useState("");
    const [question, setQuestion] = useState("");
    const [asking, setAsking] = useState(false);
    const askScrollRef = useRef<HTMLDivElement>(null);
    const conversationsRequested = useRef(false);

    const loadInsights = useCallback(
        async (force = false) => {
            if (force) setInsightsBusy(true);
            else setInsightsLoading(true);
            setInsightsError("");
            setInsightsMessage("");
            try {
                const response = await apiFetch<Envelope<MatchInsightsData>>(
                    force
                        ? `/api/ai/matches/${match.id}/insights/generate`
                        : `/api/ai/matches/${match.id}/insights`,
                    force
                        ? { method: "POST", body: JSON.stringify({ force: true }) }
                        : undefined,
                );
                setInsights(response.data);
            } catch (cause) {
                const message = friendlyAiError(cause, "Unable to load AI match insights");
                setInsightsMessage(message);
                setInsightsError(isUnavailableError(cause) ? "unavailable" : "error");
            } finally {
                setInsightsLoading(false);
                setInsightsBusy(false);
            }
        },
        [match.id],
    );

    useEffect(() => {
        void loadInsights(false);
    }, [loadInsights]);

    const loadSummary = useCallback(
        async (inningsId: string, force = false) => {
            if (!inningsId) return;
            if (force) setSummaryBusy(true);
            else setSummaryLoading(true);
            setSummaryError("");
            setSummaryMessage("");
            try {
                const response = await apiFetch<Envelope<InningsSummaryData>>(
                    force
                        ? `/api/ai/matches/${match.id}/innings/${inningsId}/summary/generate`
                        : `/api/ai/matches/${match.id}/innings/${inningsId}/summary`,
                    force
                        ? { method: "POST", body: JSON.stringify({ force: true }) }
                        : undefined,
                );
                setSummary(response.data);
            } catch (cause) {
                const message = friendlyAiError(cause, "Unable to load AI innings summary");
                setSummaryMessage(message);
                setSummaryError(isUnavailableError(cause) ? "unavailable" : "error");
            } finally {
                setSummaryLoading(false);
                setSummaryBusy(false);
            }
        },
        [match.id],
    );

    useEffect(() => {
        setSelectedInningsId((current) =>
            innings.some((item) => item.id === current) ? current : defaultInningsId,
        );
    }, [innings, defaultInningsId]);

    useEffect(() => {
        if (tab !== "summary" || !selectedInningsId) return;
        setSummary(null);
        void loadSummary(selectedInningsId, false);
    }, [tab, selectedInningsId, loadSummary]);

    const loadConversations = useCallback(async () => {
        if (!user) return;
        setConversationsLoading(true);
        try {
            const response = await apiFetch<{ data?: { conversations?: ConversationSummary[] }; conversations?: ConversationSummary[] }>(
                `/api/ai/matches/${match.id}/conversations?page=1&limit=20`,
            );
            setConversations(response.conversations ?? response.data?.conversations ?? []);
        } catch (cause) {
            toast.error(friendlyAiError(cause, "Unable to load conversations"));
        } finally {
            setConversationsLoading(false);
        }
    }, [match.id, user]);

    useEffect(() => {
        if (tab === "ask" && user && !conversationsRequested.current) {
            conversationsRequested.current = true;
            void loadConversations();
        }
    }, [tab, user, loadConversations]);

    const loadConversationMessages = useCallback(async (conversationId: string) => {
        setMessagesLoading(true);
        setMessagesError("");
        try {
            const response = await apiFetch<Envelope<ConversationMessage[]> & { messages?: ConversationMessage[] }>(
                `/api/ai/conversations/${conversationId}?page=1&limit=100`,
            );
            setMessages(response.messages ?? response.data ?? []);
        } catch (cause) {
            setMessagesError(friendlyAiError(cause, "Unable to load conversation"));
        } finally {
            setMessagesLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!selectedConversationId) {
            setMessages([]);
            return;
        }
        void loadConversationMessages(selectedConversationId);
    }, [selectedConversationId, loadConversationMessages]);

    useEffect(() => {
        const node = askScrollRef.current;
        if (!node) return;
        node.scrollTop = node.scrollHeight;
    }, [messages.length, asking]);

    useEffect(() => {
        if (!socket) return;
        const handleInsights = (payload: { matchId?: string }) => {
            if (payload.matchId && payload.matchId !== match.id) return;
            void loadInsights(false);
        };
        const handleSummary = (payload: { matchId?: string; inningsId?: string }) => {
            if (payload.matchId && payload.matchId !== match.id) return;
            if (payload.inningsId && payload.inningsId !== selectedInningsId) return;
            if (tab === "summary") void loadSummary(selectedInningsId, false);
        };
        const handleFailed = (payload: { matchId?: string; message?: string }) => {
            if (payload.matchId && payload.matchId !== match.id) return;
            toast.error(payload.message || "AI generation failed");
        };
        socket.on("ai:insights:generated", handleInsights);
        socket.on("ai:summary:generated", handleSummary);
        socket.on("ai:insights:failed", handleFailed);
        socket.on("ai:summary:failed", handleFailed);
        return () => {
            socket.off("ai:insights:generated", handleInsights);
            socket.off("ai:summary:generated", handleSummary);
            socket.off("ai:insights:failed", handleFailed);
            socket.off("ai:summary:failed", handleFailed);
        };
    }, [socket, match.id, selectedInningsId, tab, loadInsights, loadSummary]);

    async function askQuestion(event: React.FormEvent) {
        event.preventDefault();
        if (!user) return;
        const trimmed = question.trim();
        if (!trimmed) return;
        if (trimmed.length > 1000) {
            toast.error("Questions must be 1000 characters or fewer.");
            return;
        }
        setAsking(true);
        try {
            const response = await apiFetch<Envelope<{
                conversationId: string;
                userMessage?: ConversationMessage;
                assistantMessage?: ConversationMessage;
                dataAvailable?: boolean;
                factsUsed?: string[];
            }>>(`/api/ai/matches/${match.id}/ask`, {
                method: "POST",
                body: JSON.stringify({
                    question: trimmed,
                    ...(selectedConversationId ? { conversationId: selectedConversationId } : {}),
                }),
            });
            const result = response.data;
            if (result.userMessage && result.assistantMessage) {
                setMessages((current) => {
                    const seen = new Set(current.map((message) => message.id));
                    return [
                        ...current,
                        ...[result.userMessage!, result.assistantMessage!].filter(
                            (message) => !seen.has(message.id),
                        ),
                    ].sort(
                        (a, b) =>
                            new Date(a.createdAt).getTime() -
                            new Date(b.createdAt).getTime(),
                    );
                });
            } else if (result.conversationId) {
                await loadConversationMessages(result.conversationId);
            }
            if (!selectedConversationId && result.conversationId) {
                setSelectedConversationId(result.conversationId);
            }
            setQuestion("");
            await loadConversations();
        } catch (cause) {
            toast.error(friendlyAiError(cause, "Unable to ask about this match"));
        } finally {
            setAsking(false);
        }
    }

    async function deleteConversation(conversationId: string) {
        try {
            await apiFetch(`/api/ai/conversations/${conversationId}`, { method: "DELETE" });
            setConversations((current) => current.filter((conversation) => conversation.id !== conversationId));
            if (selectedConversationId === conversationId) {
                setSelectedConversationId(null);
                setMessages([]);
            }
            toast.success("Conversation deleted");
        } catch (cause) {
            toast.error(friendlyAiError(cause, "Unable to delete conversation"));
        }
    }

    const tabs: Array<{ value: AiTab; label: string; icon: React.ReactNode }> = [
        { value: "insights", label: "Match insights", icon: <Sparkles className="h-3.5 w-3.5" /> },
        { value: "summary", label: "Innings summary", icon: <Lightbulb className="h-3.5 w-3.5" /> },
        { value: "ask", label: "Ask the match", icon: <MessageSquareText className="h-3.5 w-3.5" /> },
    ];

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-500/20 bg-violet-500/5 p-2">
                {tabs.map((item) => (
                    <Button
                        key={item.value}
                        size="sm"
                        variant={tab === item.value ? "default" : "ghost"}
                        onClick={() => setTab(item.value)}
                        className={tab === item.value ? "bg-violet-500 text-white hover:bg-violet-400" : undefined}
                    >
                        {item.icon} {item.label}
                    </Button>
                ))}
                <Badge
                    variant="outline"
                    className="ml-auto hidden border-violet-500/30 text-violet-300 sm:inline-flex"
                >
                    <Bot className="h-3 w-3" /> Grounded AI
                </Badge>
            </div>

            {tab === "insights" && (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-violet-400" /> Match insights
                            </CardTitle>
                            <p className="mt-1 text-xs text-muted-foreground">
                                AI interpretation generated only from verified match, scorecard and analytics data.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            {insights && (
                                <Badge variant="outline">
                                    {formatRelativeTime(insights.metadata.generatedAt)}
                                </Badge>
                            )}
                            {role === "ADMIN" && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={insightsBusy || insightsLoading}
                                    onClick={() => void loadInsights(true)}
                                >
                                    <RefreshCw className={cn("h-3.5 w-3.5", insightsBusy && "animate-spin")} />
                                    {insightsBusy ? "Generating..." : "Regenerate"}
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {insightsLoading ? (
                            <LoadingState label="Loading AI insights" rows={2} />
                        ) : insightsError === "unavailable" ? (
                            <AiUnavailable message={insightsMessage} onRetry={() => void loadInsights(false)} />
                        ) : insightsError === "error" ? (
                            <ErrorState message={insightsMessage} onRetry={() => void loadInsights(false)} />
                        ) : insights ? (
                            <>
                                {!insights.dataAvailable && (
                                    <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-200">
                                        There is not enough completed match data for a detailed AI interpretation yet. Insights will
                                        improve as scoring progresses.
                                    </p>
                                )}
                                <div className="grid gap-3 md:grid-cols-2">
                                    {insightFields.map((field) => {
                                        const value = insights.aiInterpretation[field.key];
                                        if (typeof value !== "string" || !value.trim()) return null;
                                        return (
                                            <div
                                                key={field.key}
                                                className={cn(
                                                    "rounded-xl border border-border bg-muted/20 p-4",
                                                    field.key === "interpretation" && "md:col-span-2",
                                                )}
                                            >
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                                                    {field.label}
                                                </p>
                                                <p className="mt-2 text-sm leading-relaxed">{value}</p>
                                            </div>
                                        );
                                    })}
                                </div>
                                {insights.aiInterpretation.turningPoints.length > 0 && (
                                    <div className="rounded-xl border border-border p-4">
                                        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                            Turning points
                                        </p>
                                        <ul className="mt-2 space-y-1.5 text-sm">
                                            {insights.aiInterpretation.turningPoints.map((point, index) => (
                                                <li key={index} className="flex gap-2">
                                                    <span className="text-violet-400">•</span>
                                                    <span>{point}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {insights.aiInterpretation.playerHighlights.length > 0 && (
                                    <div className="rounded-xl border border-border p-4">
                                        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                            Player highlights
                                        </p>
                                        <ul className="mt-2 space-y-1.5 text-sm">
                                            {insights.aiInterpretation.playerHighlights.map((point, index) => (
                                                <li key={index} className="flex gap-2">
                                                    <span className="text-violet-400">•</span>
                                                    <span>{point}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <p className="text-[11px] text-muted-foreground">
                                    {insights.metadata.provider} · {insights.metadata.model} · Generated{" "}
                                    {formatDate(insights.metadata.generatedAt)}
                                    {insights.cached ? " · Cached" : ""}
                                </p>
                            </>
                        ) : null}
                    </CardContent>
                </Card>
            )}

            {tab === "summary" && (
                <div className="space-y-4">
                    {innings.length === 0 ? (
                        <EmptyState
                            title="No innings to summarize"
                            description="An AI innings summary becomes available once batting starts."
                            icon={<Lightbulb className="h-5 w-5" />}
                        />
                    ) : (
                        <>
                            <div className="flex flex-wrap gap-2">
                                {innings.map((item) => (
                                    <Button
                                        key={item.id}
                                        size="sm"
                                        variant={selectedInningsId === item.id ? "default" : "outline"}
                                        onClick={() => setSelectedInningsId(item.id)}
                                    >
                                        Innings {item.inningsNumber} ·{" "}
                                        {item.battingTeam?.shortName || item.battingTeam?.name}
                                    </Button>
                                ))}
                            </div>

                            <Card>
                                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <CardTitle className="flex items-center gap-2">
                                            <Lightbulb className="h-4 w-4 text-violet-400" /> AI innings summary
                                        </CardTitle>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Headline, phases, key performers and assessment from verified innings facts.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {summary && (
                                            <Badge variant="outline">
                                                {formatRelativeTime(summary.metadata.generatedAt)}
                                            </Badge>
                                        )}
                                        {role === "ADMIN" && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={summaryBusy || summaryLoading}
                                                onClick={() => void loadSummary(selectedInningsId, true)}
                                            >
                                                <RefreshCw
                                                    className={cn("h-3.5 w-3.5", summaryBusy && "animate-spin")}
                                                />
                                                {summaryBusy ? "Generating..." : "Regenerate"}
                                            </Button>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {summaryLoading ? (
                                        <LoadingState label="Loading innings summary" rows={2} />
                                    ) : summaryError === "unavailable" ? (
                                        <AiUnavailable
                                            message={summaryMessage}
                                            onRetry={() => void loadSummary(selectedInningsId, false)}
                                        />
                                    ) : summaryError === "error" ? (
                                        <ErrorState
                                            message={summaryMessage}
                                            onRetry={() => void loadSummary(selectedInningsId, false)}
                                        />
                                    ) : summary ? (
                                        <>
                                            {!summary.summary.dataAvailable && (
                                                <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-200">
                                                    Not enough deliveries yet for a detailed summary. This will refresh as the
                                                    innings progresses.
                                                </p>
                                            )}
                                            <div>
                                                <p className="text-lg font-black">{summary.summary.headline}</p>
                                                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                                    {summary.summary.overview}
                                                </p>
                                            </div>
                                            <div className="grid gap-3 sm:grid-cols-3">
                                                <SummaryFact label="Top batter" value={summary.summary.topBatter} />
                                                <SummaryFact label="Top bowler" value={summary.summary.topBowler} />
                                                <SummaryFact
                                                    label="Key partnership"
                                                    value={summary.summary.importantPartnership}
                                                />
                                            </div>
                                            <div className="grid gap-3 md:grid-cols-2">
                                                <SummaryList
                                                    title="Turning points"
                                                    items={summary.summary.turningPoints}
                                                />
                                                <SummaryList
                                                    title="Strong phases"
                                                    items={summary.summary.strongPhases}
                                                />
                                                <SummaryList
                                                    title="Weak phases"
                                                    items={summary.summary.weakPhases}
                                                />
                                            </div>
                                            <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                                                    Assessment
                                                </p>
                                                <p className="mt-2 text-sm leading-relaxed">
                                                    {summary.summary.assessment}
                                                </p>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground">
                                                {summary.metadata.provider} · {summary.metadata.model} · Generated{" "}
                                                {formatDate(summary.metadata.generatedAt)}
                                                {summary.cached ? " · Cached" : ""}
                                            </p>
                                        </>
                                    ) : null}
                                </CardContent>
                            </Card>
                        </>
                    )}
                </div>
            )}

            {tab === "ask" && (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <MessageSquareText className="h-4 w-4 text-violet-400" /> Ask the match
                            </CardTitle>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Ask questions about this match. Answers are grounded in match data and your conversation is
                                private to your account.
                            </p>
                        </div>
                        {user && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setSelectedConversationId(null);
                                    setMessages([]);
                                    setMessagesError("");
                                }}
                            >
                                <Plus className="h-3.5 w-3.5" /> New chat
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent>
                        {!user ? (
                            <EmptyState
                                title="Sign in to ask about this match"
                                description="AI match Q&A stores your conversations securely against your account."
                                icon={<Bot className="h-5 w-5" />}
                                action={
                                    <div className="flex gap-2">
                                        <Button size="sm" nativeButton={false} render={<Link href="/login" />}>Sign in</Button>
                                        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/signup" />}>Join free</Button>
                                    </div>
                                }
                            />
                        ) : (
                            <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
                                <aside className="space-y-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                        Conversations
                                    </p>
                                    {conversationsLoading ? (
                                        <p className="text-xs text-muted-foreground">Loading...</p>
                                    ) : conversations.length === 0 ? (
                                        <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                                            No conversations yet. Ask your first question.
                                        </p>
                                    ) : (
                                        <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                                            {conversations.map((conversation) => (
                                                <div
                                                    key={conversation.id}
                                                    className={cn(
                                                        "group flex items-center gap-1 rounded-lg border p-1.5",
                                                        selectedConversationId === conversation.id
                                                            ? "border-violet-500/40 bg-violet-500/10"
                                                            : "border-border",
                                                    )}
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedConversationId(conversation.id)}
                                                        className="min-w-0 flex-1 rounded-md px-1.5 py-1 text-left"
                                                    >
                                                        <p className="truncate text-xs font-semibold">
                                                            {conversation.title}
                                                        </p>
                                                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                                                            {formatRelativeTime(conversation.updatedAt)}
                                                        </p>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label="Delete conversation"
                                                        className="rounded p-1 text-muted-foreground opacity-70 hover:text-destructive"
                                                        onClick={() => void deleteConversation(conversation.id)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </aside>

                                <div className="flex min-w-0 flex-col rounded-xl border border-border">
                                    <div
                                        ref={askScrollRef}
                                        className="flex h-[360px] flex-col gap-3 overflow-y-auto p-4"
                                    >
                                        {messagesLoading ? (
                                            <p className="m-auto text-sm text-muted-foreground">Loading conversation...</p>
                                        ) : messagesError ? (
                                            <p className="m-auto max-w-sm text-center text-sm text-destructive">
                                                {messagesError}
                                            </p>
                                        ) : messages.length === 0 ? (
                                            <div className="m-auto max-w-sm text-center">
                                                <Bot className="mx-auto h-8 w-8 text-violet-400/70" />
                                                <p className="mt-2 font-semibold">
                                                    Ask anything about this match
                                                </p>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    Try &ldquo;How is the chase going?&rdquo; or &ldquo;Who has the best economy
                                                    rate?&rdquo;
                                                </p>
                                            </div>
                                        ) : (
                                            messages.map((message) => (
                                                <div
                                                    key={message.id}
                                                    className={cn(
                                                        "flex gap-2",
                                                        message.role === "USER" && "flex-row-reverse",
                                                    )}
                                                >
                                                    <span
                                                        className={cn(
                                                            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                                                            message.role === "ASSISTANT"
                                                                ? "bg-violet-500/15 text-violet-300"
                                                                : "bg-primary/15 text-primary",
                                                        )}
                                                    >
                                                        {message.role === "ASSISTANT" ? (
                                                            <Bot className="h-3.5 w-3.5" />
                                                        ) : (
                                                            user.name.charAt(0).toUpperCase()
                                                        )}
                                                    </span>
                                                    <div
                                                        className={cn(
                                                            "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                                                            message.role === "USER"
                                                                ? "bg-primary text-primary-foreground"
                                                                : "bg-muted",
                                                        )}
                                                    >
                                                        <p className="whitespace-pre-wrap break-words">
                                                            {message.content}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                        {asking && (
                                            <div className="flex gap-2">
                                                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-300">
                                                    <Bot className="h-3.5 w-3.5" />
                                                </span>
                                                <div className="rounded-2xl bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
                                                    Thinking about the match data
                                                    <span className="ml-1 inline-flex gap-0.5">
                                                        <span className="animate-pulse">.</span>
                                                        <span className="animate-pulse [animation-delay:150ms]">.</span>
                                                        <span className="animate-pulse [animation-delay:300ms]">.</span>
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <form
                                        onSubmit={askQuestion}
                                        className="flex gap-2 border-t border-border p-3"
                                    >
                                        <Textarea
                                            value={question}
                                            onChange={(event) => setQuestion(event.target.value)}
                                            placeholder="Ask about score, players, phases, partnerships..."
                                            maxLength={1000}
                                            rows={1}
                                            disabled={asking}
                                            onKeyDown={(event) => {
                                                if (event.key === "Enter" && !event.shiftKey) {
                                                    event.preventDefault();
                                                    event.currentTarget.form?.requestSubmit();
                                                }
                                            }}
                                            className="min-h-9 flex-1 resize-none py-2"
                                            aria-label="Ask the match"
                                        />
                                        <Button
                                            type="submit"
                                            disabled={asking || !question.trim()}
                                            className="h-9 px-3"
                                            aria-label="Send question"
                                        >
                                            <Send className="h-4 w-4" />
                                        </Button>
                                    </form>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" />
                AI responses are generated interpretations of verified match data — not official results.
            </p>
        </div>
    );
}

function SummaryFact({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border border-border bg-muted/20 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
            <p className="mt-1 text-sm font-semibold">{value || "—"}</p>
        </div>
    );
}

function SummaryList({ title, items }: { title: string; items: string[] }) {
    if (items.length === 0) return null;
    return (
        <div className="rounded-xl border border-border p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">{title}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
                {items.map((item, index) => (
                    <li key={index} className="flex gap-2">
                        <span className="text-violet-400">•</span>
                        <span>{item}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

