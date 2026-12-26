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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navItems = [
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
        <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
                <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-black tracking-tight">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-black text-primary-foreground shadow-sm">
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
                                "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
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
                                "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                isActive("/admin")
                                    ? "bg-amber-500/10 text-amber-400"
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
                            "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider md:inline-flex",
                            status === "connected"
                                ? "border-primary/25 bg-primary/10 text-primary"
                                : "border-amber-500/25 bg-amber-500/10 text-amber-400",
                        )}
                        title="Realtime connection status"
                    >
                        <span
                            className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                status === "connected" ? "bg-primary" : "bg-amber-400",
                            )}
                        />
                        {status === "connected" ? "Live" : "Offline"}
                    </span>

                    {mounted && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Toggle theme"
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
                            className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                            <Bell className="h-4 w-4" />
                            {unreadCount > 0 && (
                                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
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
                                className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-muted"
                            >
                                <Avatar size="sm">
                                    <AvatarFallback className="bg-primary text-primary-foreground">
                                        {user.name.charAt(0).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                <span className="hidden max-w-28 truncate text-sm font-medium sm:block">
                                    {user.name.split(" ")[0]}
                                </span>
                                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                            </button>

                            {menuOpen && (
                                <div
                                    role="menu"
                                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl"
                                >
                                    <div className="border-b border-border px-2.5 py-2">
                                        <p className="truncate text-sm font-semibold">{user.name}</p>
                                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                                        <span className="mt-1.5 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                                            {user.role}
                                        </span>
                                    </div>
                                    <Link
                                        href="/dashboard"
                                        role="menuitem"
                                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-muted"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        <LayoutDashboard className="h-4 w-4" /> Dashboard
                                    </Link>
                                    <Link
                                        href="/profile"
                                        role="menuitem"
                                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-muted"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        <UserRound className="h-4 w-4" /> Profile & activity
                                    </Link>
                                    <Link
                                        href="/predictions"
                                        role="menuitem"
                                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-muted"
                                        onClick={() => setMenuOpen(false)}
                                    >
                                        <Target className="h-4 w-4" /> My predictions
                                    </Link>
                                    {user.role === "ADMIN" && (
                                        <Link
                                            href="/admin"
                                            role="menuitem"
                                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-muted"
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            <ShieldCheck className="h-4 w-4" /> Admin console
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => void handleLogout()}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
                                    >
                                        <LogOut className="h-4 w-4" /> Sign out
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : !loading ? (
                        <div className="hidden items-center gap-2 sm:flex">
                            <Button variant="ghost" size="sm" render={<Link href="/login" />}>
                                Sign in
                            </Button>
                            <Button size="sm" className="font-semibold" render={<Link href="/signup" />}>
                                Join free
                            </Button>
                        </div>
                    ) : (
                        <div className="h-8 w-20 animate-pulse rounded-lg bg-muted" />
                    )}

                    <Button
                        variant="ghost"
                        size="icon"
                        className="lg:hidden"
                        aria-label="Open navigation"
                        aria-expanded={mobileOpen}
                        onClick={() => setMobileOpen((open) => !open)}
                    >
                        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                </div>
            </div>

            {mobileOpen && (
                <div className="border-t border-border bg-background px-4 pb-4 pt-2 lg:hidden">
                    <nav className="space-y-1" aria-label="Mobile">
                        <Link
                            href="/"
                            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <Trophy className="h-4 w-4" /> Home
                        </Link>
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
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
                                    "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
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
                                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                                <LayoutDashboard className="h-4 w-4" /> Dashboard
                            </Link>
                        )}
                    </nav>
                    {!user && !loading && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <Button variant="outline" render={<Link href="/login" />}>
                                Sign in
                            </Button>
                            <Button className="font-semibold" render={<Link href="/signup" />}>
                                Join free
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </header>
    );
}
