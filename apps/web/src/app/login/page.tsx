"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { getErrorMessage } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
    const router = useRouter();
    const { user, loading: authLoading, login } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!authLoading && user) router.replace("/dashboard");
    }, [authLoading, user, router]);

    async function handleLogin(event: React.FormEvent) {
        event.preventDefault();
        setLoading(true);
        setError("");
        try {
            const signedIn = await login(email.trim(), password);
            toast.success(`Welcome back, ${signedIn.name.split(" ")[0]}`);
            router.replace("/dashboard");
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to sign in"));
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="pitch-glow flex min-h-screen items-center justify-center px-4 py-10 animate-in fade-in zoom-in duration-500">
            <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
                <section className="hidden lg:block">
                    <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black tracking-tight">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
                            K
                        </span>
                        <span>
                            <span className="text-primary">KRIK</span>BUZZ LIVE
                        </span>
                    </Link>
                    <h1 className="mt-8 text-5xl font-black leading-[1.08] tracking-tight">
                        Every ball.
                        <span className="block text-primary">Every moment. Live.</span>
                    </h1>
                    <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
                        Sign in to follow live matches, track statistics, make predictions, join the fan chat and ask
                        the match assistant grounded questions.
                    </p>
                    <ul className="mt-8 space-y-3 text-sm text-muted-foreground">
                        {[
                            { icon: Sparkles, text: "AI match insights and ball-by-ball commentary" },
                            { icon: ShieldCheck, text: "Official scorecards, squads and leaderboards" },
                            { icon: LockKeyhole, text: "Secure cookie-based sessions" },
                        ].map((item) => (
                            <li key={item.text} className="flex items-center gap-3">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <item.icon className="h-4 w-4" />
                                </span>
                                {item.text}
                            </li>
                        ))}
                    </ul>
                </section>

                <Card className="mx-auto w-full max-w-md auth-glass">
                    <CardHeader className="space-y-2">
                        <Link href="/" className="inline-flex items-center gap-2 text-xl font-black tracking-tight lg:hidden">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                                K
                            </span>
                            <span>
                                <span className="text-primary">KRIK</span>BUZZ
                            </span>
                        </Link>
                        <CardTitle className="text-2xl font-black">Welcome back</CardTitle>
                        <CardDescription className="text-muted-foreground">Sign in to your Krikbuzz Live account.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleLogin} className="space-y-5" noValidate>
                            <div className="space-y-2">
                                <Label htmlFor="email">Email address</Label>
                                <div className="relative">
                                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={(event) => setEmail(event.target.value)}
                                        required
                                        autoComplete="email"
                                        className="h-11 pl-10 glass-input focus-ring"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">Password</Label>
                                <div className="relative">
                                    <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        id="password"
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(event) => setPassword(event.target.value)}
                                        required
                                        autoComplete="current-password"
                                        className="h-11 pl-10 pr-10 glass-input focus-ring"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((value) => !value)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <p
                                    role="alert"
                                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                                >
                                    {error}
                                </p>
                            )}

                            <Button
                                type="submit"
                                disabled={loading}
                                className="h-11 w-full font-bold focus-ring"
                            >
                                {loading ? "Signing in..." : "Sign in"}
                                {!loading && <ArrowRight className="h-4 w-4" />}
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-muted-foreground">
                            Forgot your password?{" "}
                            <Link href="/forgot-password" className="font-semibold text-primary hover:underline transition-colors">
                                Reset password
                            </Link>
                        </p>
                        <p className="mt-6 text-center text-sm text-muted-foreground">
                            New to Krikbuzz?{" "}
                            <Link href="/signup" className="font-semibold text-primary hover:underline transition-colors">
                                Create a free account
                            </Link>
                        </p>
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
