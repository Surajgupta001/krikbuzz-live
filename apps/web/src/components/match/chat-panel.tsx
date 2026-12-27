"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Flag, MessageCircle, RefreshCw, Send, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { useSocket } from "@/components/socket-provider";
import { ErrorState, LoadingState } from "@/components/common";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ChatMessage, ChatReport, Role } from "@/lib/types";

interface ChatPanelProps {
    matchId: string;
    user: { id: string; role: Role } | null;
}

export function ChatPanel({ matchId, user }: ChatPanelProps) {
    const { socket, status: socketStatus } = useSocket();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [reportingId, setReportingId] = useState<string | null>(null);
    const [reportReason, setReportReason] = useState("");
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [reportsOpen, setReportsOpen] = useState(false);
    const [reports, setReports] = useState<ChatReport[]>([]);
    const [reportsLoading, setReportsLoading] = useState(false);
    const [reportsError, setReportsError] = useState("");
    const scrollRef = useRef<HTMLDivElement>(null);

    const loadMessages = useCallback(async () => {
        setError("");
        try {
            const response = await apiFetch<{ data: ChatMessage[] }>(
                `/api/chat/${matchId}?limit=100&order=asc`,
            );
            setMessages(response.data);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load chat"));
        } finally {
            setLoading(false);
        }
    }, [matchId]);

    useEffect(() => {
        setLoading(true);
        void loadMessages();
    }, [loadMessages]);

    useEffect(() => {
        if (!socket) return;

        const join = () => {
            socket.emit("chat:join", matchId);
        };

        const handleNew = (payload: { matchId?: string; message?: ChatMessage }) => {
            if (payload.matchId && payload.matchId !== matchId) return;
            const incoming = payload.message;
            if (!incoming) return;
            setMessages((current) => {
                if (current.some((message) => message.id === incoming.id)) return current;
                return [...current, incoming].sort(
                    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
                );
            });
        };

        const handleDeleted = (payload: { matchId?: string; messageId?: string }) => {
            if (payload.matchId && payload.matchId !== matchId) return;
            if (!payload.messageId) return;
            setMessages((current) => current.filter((message) => message.id !== payload.messageId));
        };

        socket.on("connect", join);
        socket.on("chat:new", handleNew);
        socket.on("chat:deleted", handleDeleted);
        if (socket.connected) join();

        return () => {
            socket.off("connect", join);
            socket.off("chat:new", handleNew);
            socket.off("chat:deleted", handleDeleted);
            socket.emit("chat:leave", matchId);
        };
    }, [socket, matchId]);

    useEffect(() => {
        const node = scrollRef.current;
        if (!node) return;
        node.scrollTop = node.scrollHeight;
    }, [messages.length]);

    async function sendMessage(event: React.FormEvent) {
        event.preventDefault();
        if (!user) {
            toast.error("Sign in to join the match chat.");
            return;
        }
        const trimmed = text.trim();
        if (!trimmed) return;
        if (trimmed.length > 500) {
            toast.error("Messages must be 500 characters or fewer.");
            return;
        }
        setSending(true);
        try {
            const response = await apiFetch<{ data: ChatMessage }>(`/api/chat/${matchId}`, {
                method: "POST",
                body: JSON.stringify({ text: trimmed }),
            });
            const sent = response.data;
            setMessages((current) => {
                if (current.some((message) => message.id === sent.id)) return current;
                return [...current, sent];
            });
            setText("");
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to send message"));
        } finally {
            setSending(false);
        }
    }

    async function deleteMessage(messageId: string) {
        setConfirmDeleteId(null);
        try {
            await apiFetch(`/api/chat/${messageId}`, { method: "DELETE" });
            setMessages((current) => current.filter((message) => message.id !== messageId));
            toast.success("Message deleted");
            if (reportsOpen) void loadReports();
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to delete message"));
        }
    }

    async function reportMessage(messageId: string) {
        const reason = reportReason.trim();
        if (reason.length < 2) {
            toast.error("Please provide a short reason.");
            return;
        }
        try {
            await apiFetch(`/api/chat/${messageId}/report`, {
                method: "POST",
                body: JSON.stringify({ reason }),
            });
            setReportingId(null);
            setReportReason("");
            toast.success("Message reported to moderators");
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to report message"));
        }
    }

    const loadReports = useCallback(async () => {
        if (!user || user.role !== "ADMIN") return;
        setReportsLoading(true);
        setReportsError("");
        try {
            const response = await apiFetch<{ data: ChatReport[] }>(
                `/api/chat/${matchId}/reports?status=OPEN&limit=50`,
            );
            setReports(response.data);
        } catch (cause) {
            setReportsError(getErrorMessage(cause, "Unable to load reports"));
        } finally {
            setReportsLoading(false);
        }
    }, [matchId, user]);

    useEffect(() => {
        if (reportsOpen) void loadReports();
    }, [reportsOpen, loadReports]);

    async function reviewReport(reportId: string, nextStatus: "RESOLVED" | "DISMISSED") {
        try {
            await apiFetch(`/api/chat/reports/${reportId}`, {
                method: "PATCH",
                body: JSON.stringify({ status: nextStatus }),
            });
            setReports((current) => current.filter((report) => report.id !== reportId));
            toast.success(nextStatus === "DISMISSED" ? "Report dismissed" : "Report resolved");
            if (nextStatus === "RESOLVED") void loadMessages();
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to update report"));
        }
    }

    if (loading) return <LoadingState label="Loading match chat" rows={2} />;
    if (error) return <ErrorState message={error} onRetry={() => void loadMessages()} />;

    return (
        <div className="space-y-5">
            <Card className="overflow-hidden">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border">
                    <CardTitle className="flex items-center gap-2">
                        <MessageCircle className="h-4 w-4 text-primary" /> Match chat
                    </CardTitle>
                    <div className="flex items-center gap-2">
                        <Badge
                            variant="outline"
                            className={
                                socketStatus === "connected"
                                    ? "border-primary/30 bg-primary/10 text-primary"
                                    : "border-amber-500/30 bg-amber-500/10 text-amber-400"
                            }
                        >
                            <span
                                className={cn(
                                    "h-1.5 w-1.5 rounded-full",
                                    socketStatus === "connected" ? "bg-primary" : "bg-amber-400",
                                )}
                            />
                            {socketStatus === "connected" ? "Realtime" : "Reconnecting"}
                        </Badge>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Refresh chat"
                            onClick={() => void loadMessages()}
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    <div ref={scrollRef} className="h-[420px] space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
                        {messages.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                                <MessageCircle className="h-8 w-8 text-primary/60" />
                                <p className="font-semibold">No messages yet</p>
                                <p className="max-w-xs text-sm text-muted-foreground">
                                    Be the first fan to start the conversation for this match.
                                </p>
                            </div>
                        ) : (
                            messages.map((message) => {
                                const own = user?.id === message.userId;
                                const canDelete = own || user?.role === "ADMIN";
                                return (
                                    <div
                                        key={message.id}
                                        className={cn("flex gap-2.5", own && "flex-row-reverse")}
                                    >
                                        <Avatar size="sm" className="mt-0.5 shrink-0">
                                            <AvatarFallback className="bg-primary/15 text-xs font-bold text-primary">
                                                {message.user.name.charAt(0).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className={cn("max-w-[85%] space-y-1 sm:max-w-[75%]", own && "items-end text-right")}>
                                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                                <span className="font-semibold text-foreground">
                                                    {message.user.name}
                                                </span>
                                                {message.user.role === "ADMIN" && (
                                                    <Badge variant="secondary" className="h-4 px-1.5 text-[9px]">
                                                        Admin
                                                    </Badge>
                                                )}
                                                <span>{formatRelativeTime(message.createdAt)}</span>
                                            </div>
                                            <div
                                                className={cn(
                                                    "rounded-2xl px-3.5 py-2.5 text-left text-sm leading-relaxed break-words",
                                                    own
                                                        ? "rounded-tr-sm bg-primary text-primary-foreground"
                                                        : "rounded-tl-sm bg-muted text-foreground",
                                                )}
                                            >
                                                {message.text}
                                            </div>
                                            <div className={cn("flex flex-wrap items-center gap-2 text-[11px]", own && "justify-end")}>
                                                {canDelete && (
                                                    confirmDeleteId === message.id ? (
                                                        <span className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                className="font-semibold text-destructive hover:underline"
                                                                onClick={() => void deleteMessage(message.id)}
                                                            >
                                                                Confirm delete
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="text-muted-foreground hover:underline"
                                                                onClick={() => setConfirmDeleteId(null)}
                                                            >
                                                                Cancel
                                                            </button>
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            aria-label="Delete message"
                                                            className="text-muted-foreground hover:text-destructive"
                                                            onClick={() => setConfirmDeleteId(message.id)}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    )
                                                )}
                                                {!own && user && (
                                                    <button
                                                        type="button"
                                                        aria-label="Report message"
                                                        className="text-muted-foreground hover:text-amber-400"
                                                        onClick={() => {
                                                            setReportingId(reportingId === message.id ? null : message.id);
                                                            setReportReason("");
                                                        }}
                                                    >
                                                        <Flag className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                            {reportingId === message.id && (
                                                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-2 text-left sm:flex-row">
                                                    <Input
                                                        value={reportReason}
                                                        onChange={(event) => setReportReason(event.target.value)}
                                                        placeholder="Reason for reporting..."
                                                        maxLength={500}
                                                        className="h-8 text-xs"
                                                    />
                                                    <div className="flex gap-1.5">
                                                        <Button
                                                            size="sm"
                                                            variant="destructive"
                                                            onClick={() => void reportMessage(message.id)}
                                                        >
                                                            Report
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => setReportingId(null)}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="border-t border-border bg-muted/20 p-3 sm:p-4">
                        {user ? (
                            <form onSubmit={sendMessage} className="flex gap-2">
                                <Textarea
                                    value={text}
                                    onChange={(event) => setText(event.target.value)}
                                    placeholder="Share your thoughts on the match..."
                                    maxLength={500}
                                    rows={1}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" && !event.shiftKey) {
                                            event.preventDefault();
                                            event.currentTarget.form?.requestSubmit();
                                        }
                                    }}
                                    className="min-h-9 flex-1 resize-none py-2"
                                    aria-label="Chat message"
                                />
                                <Button
                                    type="submit"
                                    disabled={sending || !text.trim()}
                                    aria-label="Send message"
                                    className="h-9 px-3"
                                >
                                    <Send className="h-4 w-4" />
                                </Button>
                            </form>
                        ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span className="text-muted-foreground">Sign in to join the conversation.</span>
                                <div className="flex gap-2">
                                    <Button size="sm" nativeButton={false} render={<Link href="/login" />}>Sign in</Button>
                                    <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/signup" />}>Join free</Button>
                                </div>
                            </div>
                        )}
                        <p className="mt-2 text-[11px] text-muted-foreground">
                            Be respectful. Messages are public and abusive content can be reported to moderators.
                        </p>
                    </div>
                </CardContent>
            </Card>

            {user?.role === "ADMIN" && (
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-3">
                        <CardTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-amber-400" /> Moderation queue
                            {reports.length > 0 && <Badge variant="destructive">{reports.length} open</Badge>}
                        </CardTitle>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setReportsOpen((open) => !open)}
                        >
                            {reportsOpen ? "Hide queue" : "Open queue"}
                        </Button>
                    </CardHeader>
                    {reportsOpen && (
                        <CardContent className="space-y-3">
                            {reportsLoading ? (
                                <LoadingState rows={1} />
                            ) : reportsError ? (
                                <ErrorState message={reportsError} onRetry={() => void loadReports()} />
                            ) : reports.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No open reports for this match.</p>
                            ) : (
                                reports.map((report) => (
                                    <div key={report.id} className="rounded-xl border border-border p-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-xs font-semibold">
                                                Reported by {report.reporter?.name ?? "a fan"}
                                            </p>
                                            <span className="text-[10px] text-muted-foreground">
                                                {formatRelativeTime(report.createdAt)}
                                            </span>
                                        </div>
                                        <p className="mt-2 rounded-lg bg-muted/50 p-2 text-sm">
                                            &ldquo;{report.message.text}&rdquo;
                                        </p>
                                        <p className="mt-2 text-xs text-muted-foreground">
                                            Reason: <span className="text-foreground">{report.reason}</span>
                                        </p>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => void reviewReport(report.id, "DISMISSED")}
                                            >
                                                Dismiss
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={() => void reviewReport(report.id, "RESOLVED")}
                                            >
                                                Resolve
                                            </Button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    )}
                </Card>
            )}
        </div>
    );
}

