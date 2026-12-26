"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    Activity,
    Bell,
    CheckCheck,
    CheckCircle2,
    CircleAlert,
    RefreshCw,
    Target,
    Trash2,
    Trophy,
} from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatRelativeTime, notificationTypeLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { useSocket } from "@/components/socket-provider";
import {
    AuthRequired,
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeading,
    PaginationControls,
} from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { NotificationItem, NotificationType, Pagination } from "@/lib/types";

interface NotificationListResponse {
    data: NotificationItem[];
    pagination: Pagination;
}

const notificationTypes: NotificationType[] = [
    "MATCH_STARTED",
    "INNINGS_STARTED",
    "WICKET_FALLEN",
    "MATCH_RESULT",
    "MATCH_COMPLETED",
    "PREDICTION_RESULT",
    "PLAYER_OF_MATCH",
    "GENERAL",
];

function typeIcon(type: NotificationType) {
    switch (type) {
        case "MATCH_STARTED":
        case "INNINGS_STARTED":
            return Activity;
        case "WICKET_FALLEN":
            return Target;
        case "MATCH_RESULT":
        case "MATCH_COMPLETED":
        case "PLAYER_OF_MATCH":
            return Trophy;
        case "PREDICTION_RESULT":
            return CheckCircle2;
        default:
            return CircleAlert;
    }
}

function NotificationsContent() {
    const { user, loading: authLoading } = useAuth();
    const { socket } = useSocket();
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [page, setPage] = useState(1);
    const [unreadOnly, setUnreadOnly] = useState<"ALL" | "UNREAD">("ALL");
    const [typeFilter, setTypeFilter] = useState<"ALL" | NotificationType>("ALL");
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [markingAll, setMarkingAll] = useState(false);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({ page: String(page), limit: "15" });
            if (unreadOnly === "UNREAD") params.set("unreadOnly", "true");
            if (typeFilter !== "ALL") params.set("type", typeFilter);
            const response = await apiFetch<NotificationListResponse>(
                `/api/notifications?${params.toString()}`,
            );
            setNotifications(response.data);
            setPagination(response.pagination);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load notifications"));
            setNotifications([]);
            setPagination(null);
        } finally {
            setLoading(false);
        }
    }, [user, page, unreadOnly, typeFilter]);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (!socket || !user) return;
        const reload = () => {
            void load();
        };
        socket.on("notification:new", reload);
        socket.on("notification:unread-count", reload);
        return () => {
            socket.off("notification:new", reload);
            socket.off("notification:unread-count", reload);
        };
    }, [socket, user, load]);

    async function markRead(notification: NotificationItem) {
        if (notification.isRead) return;
        setBusyId(notification.id);
        try {
            await apiFetch(`/api/notifications/${notification.id}/read`, { method: "PATCH" });
            await load();
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to mark the notification as read"));
        } finally {
            setBusyId(null);
        }
    }

    async function markAllRead() {
        setMarkingAll(true);
        try {
            await apiFetch("/api/notifications/read-all", { method: "PATCH" });
            toast.success("All notifications marked as read");
            await load();
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to mark all notifications as read"));
        } finally {
            setMarkingAll(false);
        }
    }

    async function deleteNotification(notification: NotificationItem) {
        setBusyId(notification.id);
        try {
            await apiFetch(`/api/notifications/${notification.id}`, { method: "DELETE" });
            toast.success("Notification deleted");
            await load();
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to delete the notification"));
        } finally {
            setBusyId(null);
        }
    }

    if (authLoading) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                <LoadingState label="Loading notifications" rows={4} />
            </main>
        );
    }

    if (!user) {
        return (
            <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
                <PageHeading eyebrow="Inbox" title="Notifications" />
                <AuthRequired description="Sign in to receive match-start, wicket, result and prediction notifications." />
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Inbox"
                title="Notifications"
                description="Match starts, wickets, results, player awards and prediction outcomes appear here in real time."
            >
                <Button
                    variant="outline"
                    onClick={() => void markAllRead()}
                    disabled={markingAll || notifications.length === 0 || notifications.every((item) => item.isRead)}
                >
                    <CheckCheck className="h-4 w-4" /> {markingAll ? "Marking..." : "Mark all read"}
                </Button>
                <Button variant="outline" onClick={() => void load()} disabled={loading}>
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
                </Button>
            </PageHeading>

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
                    <Select
                        value={unreadOnly}
                        onValueChange={(value) => {
                            setUnreadOnly((value as "ALL" | "UNREAD") ?? "ALL");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Filter read status">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All notifications</SelectItem>
                            <SelectItem value="UNREAD">Unread only</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select
                        value={typeFilter}
                        onValueChange={(value) => {
                            setTypeFilter((value as "ALL" | NotificationType) ?? "ALL");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Filter notification type">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All types</SelectItem>
                            {notificationTypes.map((type) => (
                                <SelectItem key={type} value={type}>
                                    {notificationTypeLabel(type)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <p className="self-center text-xs text-muted-foreground">
                        Read filters and types are applied by the API.
                    </p>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState message={error} onRetry={() => void load()} />
            ) : loading ? (
                <LoadingState label="Loading notifications" rows={4} />
            ) : notifications.length === 0 ? (
                <EmptyState
                    title="No notifications here"
                    description={
                        unreadOnly === "UNREAD" || typeFilter !== "ALL"
                            ? "Try clearing the filters to see all notifications."
                            : "You are all caught up. New match and prediction updates will appear here."
                    }
                    icon={<Bell className="h-5 w-5" />}
                    action={
                        unreadOnly !== "ALL" || typeFilter !== "ALL" ? (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setUnreadOnly("ALL");
                                    setTypeFilter("ALL");
                                    setPage(1);
                                }}
                            >
                                Clear filters
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <section className="space-y-3">
                    {notifications.map((notification) => {
                        const Icon = typeIcon(notification.type);
                        return (
                            <Card
                                key={notification.id}
                                className={cn(
                                    "transition-colors",
                                    !notification.isRead && "border-primary/30 bg-primary/5",
                                )}
                            >
                                <CardContent className="flex items-start gap-3 p-4">
                                    <span
                                        className={cn(
                                            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                                            notification.isRead
                                                ? "bg-muted text-muted-foreground"
                                                : "bg-primary/15 text-primary",
                                        )}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-bold">{notification.title}</p>
                                            <Badge variant="outline" className="text-[10px]">
                                                {notificationTypeLabel(notification.type)}
                                            </Badge>
                                            {!notification.isRead && (
                                                <Badge className="text-[10px]">New</Badge>
                                            )}
                                        </div>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            {notification.message}
                                        </p>
                                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                            <span>{formatRelativeTime(notification.createdAt)}</span>
                                            {notification.matchId && (
                                                <>
                                                    <span>·</span>
                                                    <Link
                                                        href={`/matches/${notification.matchId}`}
                                                        className="font-semibold text-primary hover:underline"
                                                    >
                                                        Open match
                                                    </Link>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                        {!notification.isRead && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => void markRead(notification)}
                                                disabled={busyId === notification.id}
                                                aria-label={`Mark ${notification.title} as read`}
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" /> Read
                                            </Button>
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => void deleteNotification(notification)}
                                            disabled={busyId === notification.id}
                                            aria-label={`Delete ${notification.title}`}
                                            className="text-muted-foreground hover:text-destructive"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                    {pagination && (
                        <PaginationControls
                            pagination={pagination}
                            onPageChange={(nextPage) => {
                                setPage(nextPage);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                        />
                    )}
                </section>
            )}
        </main>
    );
}

export default function NotificationsPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-10"><LoadingState rows={4} /></div>}>
            <NotificationsContent />
        </Suspense>
    );
}
