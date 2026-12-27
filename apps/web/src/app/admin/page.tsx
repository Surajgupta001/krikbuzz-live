"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    Activity,
    ArrowRight,
    BellRing,
    Bot,
    MessageCircle,
    Send,
    ShieldCheck,
    Users,
} from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatDate, notificationTypeLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import {
    AuthRequired,
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeading,
} from "@/components/common";
import { AdminMatchManager } from "@/components/admin-match-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Match, NotificationType } from "@/lib/types";

const notificationTypes: NotificationType[] = [
    "GENERAL",
    "MATCH_STARTED",
    "INNINGS_STARTED",
    "WICKET_FALLEN",
    "MATCH_RESULT",
    "MATCH_COMPLETED",
    "PREDICTION_RESULT",
    "PLAYER_OF_MATCH",
];

interface NotificationFormState {
    type: NotificationType;
    title: string;
    message: string;
    userId: string;
    matchId: string;
    dedupeKey: string;
}

const emptyNotificationForm: NotificationFormState = {
    type: "GENERAL",
    title: "",
    message: "",
    userId: "",
    matchId: "NONE",
    dedupeKey: "",
};

function AdminContent() {
    const { user, loading: authLoading } = useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [matchesLoading, setMatchesLoading] = useState(true);
    const [form, setForm] = useState<NotificationFormState>(emptyNotificationForm);
    const [sending, setSending] = useState(false);
    const [formError, setFormError] = useState("");
    const [composerError, setComposerError] = useState("");

    const loadMatches = useCallback(async () => {
        setMatchesLoading(true);
        setComposerError("");
        try {
            const response = await apiFetch<{ data: Match[] }>("/api/matches?page=1&limit=50");
            setMatches(response.data);
        } catch (cause) {
            setComposerError(getErrorMessage(cause, "Unable to load matches for the composer"));
        } finally {
            setMatchesLoading(false);
        }
    }, []);

    useEffect(() => {
        if (user?.role === "ADMIN") void loadMatches();
    }, [user?.role, loadMatches]);

    async function sendNotification(event: React.FormEvent) {
        event.preventDefault();
        setSending(true);
        setFormError("");
        try {
            const payload = {
                type: form.type,
                title: form.title.trim(),
                message: form.message.trim(),
                ...(form.userId.trim() ? { userId: form.userId.trim() } : {}),
                ...(form.matchId !== "NONE" ? { matchId: form.matchId } : {}),
                ...(form.dedupeKey.trim() ? { dedupeKey: form.dedupeKey.trim() } : {}),
            };
            const response = await apiFetch<{ count: number }>("/api/notifications", {
                method: "POST",
                body: JSON.stringify(payload),
            });
            toast.success(
                `Notification sent to ${response.count} ${response.count === 1 ? "user" : "users"}`,
            );
            setForm((current) => ({
                ...emptyNotificationForm,
                type: current.type,
                matchId: current.matchId,
            }));
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to send the notification");
            setFormError(message);
            toast.error(message);
        } finally {
            setSending(false);
        }
    }

    if (authLoading) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                <LoadingState label="Loading admin console" rows={4} />
            </main>
        );
    }

    if (!user) {
        return (
            <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
                <PageHeading
                    eyebrow="Operations"
                    title="Admin console"
                    description="Manage fixtures, scoring, squads and fan communication."
                />
                <AuthRequired description="Sign in with an administrator account to access the admin console." />
            </main>
        );
    }

    if (user.role !== "ADMIN") {
        return (
            <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
                <PageHeading eyebrow="Operations" title="Admin console" />
                <EmptyState
                    title="Administrator access required"
                    description="Your account does not have permission to use scoring, squad management, moderation or broadcast tools."
                    icon={<ShieldCheck className="h-5 w-5" />}
                    action={
                        <Button variant="outline" nativeButton={false} render={<Link href="/dashboard" />}>
                            Back to dashboard
                        </Button>
                    }
                />
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Operations"
                title="Admin console"
                description="Create and edit fixtures, send platform notifications, and jump to squad management or a match center for scoring, results, chat moderation and AI controls."
            >
                <Badge variant="outline" className="h-7 border-amber-500/30 px-3 text-amber-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> Administrator
                </Badge>
            </PageHeading>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                    {
                        href: "/matches",
                        title: "Match controls",
                        description: "Create fixtures and open matches for live scoring, results and awards.",
                        icon: Activity,
                    },
                    {
                        href: "/teams",
                        title: "Team management",
                        description: "Create, edit and remove teams, then review squads and statistics.",
                        icon: ShieldCheck,
                    },
                    {
                        href: "/players",
                        title: "Player management",
                        description: "Add players, edit profiles and assign them to teams.",
                        icon: Users,
                    },
                    {
                        href: "/matches",
                        title: "Moderation & AI",
                        description: "Open any match -> Fan chat for reports, or AI insights to generate content.",
                        icon: MessageCircle,
                    },
                ].map((item) => (
                    <Link key={item.title} href={item.href} className="group block">
                        <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40">
                            <CardContent className="space-y-2 p-5">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <item.icon className="h-4 w-4" />
                                </span>
                                <p className="flex items-center justify-between font-bold">
                                    {item.title}
                                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary" />
                                </p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    {item.description}
                                </p>
                            </CardContent>
                        </Card>
                    </Link>
                ))}
            </section>

            <AdminMatchManager />

            <Card>
                <CardHeader className="border-b border-border">
                    <CardTitle className="flex items-center gap-2">
                        <BellRing className="h-4 w-4 text-primary" /> Send notification
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Broadcast to all fans by leaving the user ID blank, or target one user by UUID. Optional match link lets recipients jump straight to a match.
                    </p>
                </CardHeader>
                <CardContent className="space-y-4 p-5">
                    {composerError && (
                        <ErrorState message={composerError} onRetry={() => void loadMatches()} />
                    )}
                    <form onSubmit={sendNotification} className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label>Type</Label>
                            <Select
                                value={form.type}
                                onValueChange={(value) => setForm({ ...form, type: (value as NotificationType) ?? "GENERAL" })}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {notificationTypes.map((type) => (
                                        <SelectItem key={type} value={type}>
                                            {notificationTypeLabel(type)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Target user ID</Label>
                            <Input
                                value={form.userId}
                                onChange={(event) => setForm({ ...form, userId: event.target.value })}
                                placeholder="Optional UUID — blank notifies all fans"
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="notification-title">Title</Label>
                            <Input
                                id="notification-title"
                                value={form.title}
                                onChange={(event) => setForm({ ...form, title: event.target.value })}
                                required
                                minLength={1}
                                maxLength={120}
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="notification-message">Message</Label>
                            <Textarea
                                id="notification-message"
                                value={form.message}
                                onChange={(event) => setForm({ ...form, message: event.target.value })}
                                required
                                maxLength={500}
                                rows={3}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Linked match</Label>
                            <Select
                                value={form.matchId}
                                onValueChange={(value) => setForm({ ...form, matchId: value ?? "NONE" })}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="NONE">No match link</SelectItem>
                                    {matches.map((match) => (
                                        <SelectItem key={match.id} value={match.id}>
                                            {match.title} · {formatDate(match.scheduledAt)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {matchesLoading && (
                                <p className="text-xs text-muted-foreground">Loading matches...</p>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="notification-dedupe">Dedupe key</Label>
                            <Input
                                id="notification-dedupe"
                                value={form.dedupeKey}
                                onChange={(event) => setForm({ ...form, dedupeKey: event.target.value })}
                                maxLength={160}
                                placeholder="Optional — prevents duplicate sends"
                            />
                        </div>
                        {formError && (
                            <p role="alert" className="text-sm text-destructive md:col-span-2">
                                {formError}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                            <Button type="submit" disabled={sending || !form.title.trim() || !form.message.trim()}>
                                <Send className="h-3.5 w-3.5" /> {sending ? "Sending..." : "Send notification"}
                            </Button>
                            <p className="text-xs text-muted-foreground">
                                Broadcast delivery creates one notification per fan account.
                            </p>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <Card className="border-dashed">
                <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Bot className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="font-bold">AI content and chat moderation</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Open a match and use the AI insights tab for commentary, summaries and insights, or the Fan chat tab for the open report queue. If no AI provider key is configured, generation actions show an unavailable state.
                            </p>
                        </div>
                    </div>
                    <Button variant="outline" nativeButton={false} render={<Link href="/matches" />}>
                        Open matches <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                </CardContent>
            </Card>
        </main>
    );
}

export default function AdminPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={4} /></div>}>
            <AdminContent />
        </Suspense>
    );
}

