"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
    Activity,
    BarChart3,
    Bell,
    ChevronDown,
    LayoutDashboard,
    LogOut,
    Menu,
    Moon,
    ShieldCheck,
    Sun,
    Target,
    Trophy,
    UserRound,
    Users,
    X,
} from "lucide-react";
import { toast } from "sonner";

import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { useSocket } from "@/components/socket-provider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navItems = [
    { href: "/live", label: "Live", icon: Activity },
    { href: "/matches", label: "Matches", icon: Activity },
    { href: "/teams", label: "Teams", icon: ShieldCheck },
    { href: "/players", label: "Players", icon: Users },
    { href: "/statistics", label: "Statistics", icon: BarChart3 },
    { href: "/predictions", label: "Predictions", icon: Target },
];

export function SiteHeader() {
    const pathname = usePathname();
    const router = useRouter();
    const { user, loading, logout } = useAuth();
    const { socket, status } = useSocket();
    const { resolvedTheme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const menuRef = useRef<HTMLDivElement>(null);

    const isAuthPage = pathname === "/login" || pathname === "/signup";

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        setMobileOpen(false);
        setMenuOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (!menuOpen) return;
        function handlePointer(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setMenuOpen(false);
            }
        }
        function handleKey(event: KeyboardEvent) {
            if (event.key === "Escape") setMenuOpen(false);
        }
        document.addEventListener("mousedown", handlePointer);
        document.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("mousedown", handlePointer);
            document.removeEventListener("keydown", handleKey);
        };
    }, [menuOpen]);

    const loadUnread = useCallback(async () => {
        if (!user) {
            setUnreadCount(0);
            return;
        }
        try {
            const response = await apiFetch<{ data: { unreadCount: number } }>(
                "/api/notifications/unread-count",
            );
            setUnreadCount(response.data.unreadCount);
        } catch {
            // Notification count is non-critical.
        }
    }, [user]);

    useEffect(() => {
        void loadUnread();
    }, [loadUnread]);

    useEffect(() => {
        if (!socket || !user) return;

        const handleUnread = (payload: { unreadCount: number }) => {
            setUnreadCount(payload.unreadCount);
        };
        const handleNew = (payload: {
            notification: { title: string; message: string };
            unreadCount: number;
        }) => {
            setUnreadCount(payload.unreadCount);
            toast(payload.notification.title, {
                description: payload.notification.message,
                action: payload.notification.message ? undefined : undefined,
            });
        };

        socket.on("notification:unread-count", handleUnread);
        socket.on("notification:new", handleNew);
        return () => {
            socket.off("notification:unread-count", handleUnread);
            socket.off("notification:new", handleNew);
        };
    }, [socket, user]);

    async function handleLogout() {
        setMenuOpen(false);
        await logout();
        toast.success("Signed out successfully");
        router.push("/");
    }

    if (isAuthPage) return null;

    const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

    return (
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl supports-backdrop-filter:bg-background/60">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
                <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-black tracking-tight">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-black text-primary-foreground shadow-lg shadow-primary/20">
                        K
                    </span>
                    <span>
                        <span className="text-primary">KRIK</span>BUZZ
                        <span className="ml-1 hidden text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground sm:inline">
                            Live
                        </span>
                    </span>
                </Link>

                <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
                    {navItems.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200",
                                isActive(item.href)
                                    ? "bg-primary/10 text-primary shadow-sm shadow-primary/5"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                            )}
                        >
                            <item.icon className="h-4 w-4" />
                            {item.label}
                        </Link>
                    ))}
                    {user?.role === "ADMIN" && (
                        <Link
                            href="/admin"
                            className={cn(
                                "flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200",
                                isActive("/admin")
                                    ? "bg-amber-500/10 text-amber-400 shadow-sm shadow-amber-500/10"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                            )}
                        >
                            <ShieldCheck className="h-4 w-4" />
                            Admin
                        </Link>
                    )}
                </nav>

                <div className="flex items-center gap-1.5 sm:gap-2">
                    <span
                        className={cn(
                            "hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider md:inline-flex",
                            status === "connected"
                                ? "border-primary/25 bg-primary/10 text-primary shadow-sm shadow-primary/5"
                                : "border-amber-500/25 bg-amber-500/10 text-amber-400",
                        )}
                        title="Realtime connection status"
                    >
                        <span
                            className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                status === "connected" ? "bg-primary animate-pulse" : "bg-amber-400",
                            )}
                        />
                        {status === "connected" ? "Live" : "Offline"}
                    </span>

                    {mounted && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Toggle theme"
                            className="focus-ring"
                            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                        >
                            {resolvedTheme === "dark" ? (
                                <Sun className="h-4 w-4" />
                            ) : (
                                <Moon className="h-4 w-4" />
                            )}
                        </Button>
                    )}

                    {!loading && user && (
                        <Link
                            href="/notifications"
                            aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-all duration-200 hover:bg-muted hover:text-foreground focus-ring"
                        >
                            <Bell className="h-4 w-4" />
                            {unreadCount > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground ring-2 ring-background">
                                    {unreadCount > 99 ? "99+" : unreadCount}
                                </span>
                            )}
                        </Link>
                    )}

                    {!loading && user ? (
                        <div className="relative" ref={menuRef}>
                            <button
                                type="button"
                                onClick={() => setMenuOpen((open) => !open)}
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                className="flex items-center gap-2 rounded-xl p-1 pr-2 transition-all duration-200 hover:bg-muted focus-ring"
                            >
                                <Avatar size="sm">
                                    <AvatarFallback className="bg-primary text-primary-foreground">
                                        {user.name.charAt(0).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                <span className="hidden max-w-28 truncate text-sm font-medium sm:block">
                                    {user.name.split(" ")[0]}
                                </span>
                                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200" />
                            </button>

                            {menuOpen && (
                                <div
                                    role="menu"
                                    className="auth-glass absolute right-0 mt-3 w-60 overflow-hidden rounded-2xl border border-border/60 bg-popover/90 backdrop-blur-lg text-popover-foreground shadow-2xl animate-in fade-in slide-in-from-top-4 duration-200"
                                >
                                    <div className="border-b border-border/60 px-3 py-2.5">
                                        <p className="truncate text-sm font-semibold">{user.name}</p>
                                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                                        <span className="mt-2 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                                            {user.role}
                                        </span>
                                    </div>
                                    <Link
                                        href="/dashboard"
                                        role="menuitem"
                                        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-ring"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        <LayoutDashboard className="h-4 w-4" /> Dashboard
                                    </Link>
                                    <Link
                                        href="/profile"
                                        role="menuitem"
                                        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-ring"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        <UserRound className="h-4 w-4" /> Profile & activity
                                    </Link>
                                    <Link
                                        href="/predictions"
                                        role="menuitem"
                                        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-ring"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        <Target className="h-4 w-4" /> My predictions
                                    </Link>
                                    {user.role === "ADMIN" && (
                                        <Link
                                            href="/admin"
                                            role="menuitem"
                                            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-ring"
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            <ShieldCheck className="h-4 w-4" /> Admin console
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => void handleLogout()}
                                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 focus-ring"
                                    >
                                        <LogOut className="h-4 w-4" /> Sign out
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : !loading ? (
                        <div className="hidden items-center gap-2 sm:flex">
                            <Button variant="ghost" size="sm" className="focus-ring" nativeButton={false} render={<Link href="/login" />}>
                                Sign in
                            </Button>
                            <Button size="sm" className="focus-ring font-semibold" nativeButton={false} render={<Link href="/signup" />}>
                                Join free
                            </Button>
                        </div>
                    ) : (
                        <div className="h-9 w-20 animate-pulse rounded-xl bg-muted" />
                    )}

                    <Button
                        variant="ghost"
                        size="icon"
                        className="lg:hidden focus-ring"
                        aria-label="Open navigation"
                        aria-expanded={mobileOpen}
                        onClick={() => setMobileOpen((open) => !open)}
                    >
                        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                </div>
            </div>

            {mobileOpen && (
                <div className="border-t border-border/60 bg-background/80 backdrop-blur-lg px-4 pb-6 pt-3 lg:hidden animate-in fade-in slide-in-from-top-4 duration-200">
                    <nav className="space-y-1" aria-label="Mobile">
                        <Link
                            href="/"
                            className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground focus-ring"
                        >
                            <Trophy className="h-4 w-4" /> Home
                        </Link>
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                                    isActive(item.href)
                                        ? "bg-primary/10 text-primary"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                                )}
                            >
                                <item.icon className="h-4 w-4" />
                                {item.label}
                            </Link>
                        ))}
                        {user?.role === "ADMIN" && (
                            <Link
                                href="/admin"
                                className={cn(
                                    "flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                                    isActive("/admin")
                                        ? "bg-amber-500/10 text-amber-400"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                                )}
                            >
                                <ShieldCheck className="h-4 w-4" /> Admin
                            </Link>
                        )}
                        {user && (
                            <Link
                                href="/dashboard"
                                className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-ring"
                            >
                                <LayoutDashboard className="h-4 w-4" /> Dashboard
                            </Link>
                        )}
                    </nav>
                    {!user && !loading && (
                        <div className="mt-4 grid grid-cols-2 gap-2">
                            <Button variant="outline" className="focus-ring" nativeButton={false} render={<Link href="/login" />}>
                                Sign in
                            </Button>
                            <Button className="focus-ring font-semibold" nativeButton={false} render={<Link href="/signup" />}>
                                Join free
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </header>
    );
}

