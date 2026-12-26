"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { toast } from "sonner";

import { getErrorMessage } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SignupPage() {
    const router = useRouter();
    const { user, loading: authLoading, signup } = useAuth();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!authLoading && user) router.replace("/dashboard");
    }, [authLoading, user, router]);

    const passwordTooShort = password.length > 0 && password.length < 10;
    const mismatch = confirmPassword.length > 0 && password !== confirmPassword;

    async function handleSignup(event: React.FormEvent) {
        event.preventDefault();
        if (passwordTooShort) {
            setError("Password must be at least 10 characters long.");
            return;
        }
        if (mismatch) {
            setError("Passwords do not match.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const created = await signup({ name: name.trim(), email: email.trim(), password });
            toast.success(`Welcome to Krikbuzz, ${created.name.split(" ")[0]}!`);
            router.replace("/dashboard");
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to create account"));
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="pitch-glow flex min-h-screen items-center justify-center px-4 py-10">
            <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
                <section className="hidden lg:block">
                    <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black tracking-tight">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                            K
                        </span>
                        <span>
                            <span className="text-primary">KRIK</span>BUZZ LIVE
                        </span>
                    </Link>
                    <h1 className="mt-8 text-5xl font-black leading-[1.08] tracking-tight">
                        Join the
                        <span className="block text-primary">cricket community.</span>
                    </h1>
                    <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
                        Create a free fan account to predict match winners, chat with fans in real time, track your
                        engagement record and unlock the Ask the Match assistant.
                    </p>
                    <div className="mt-8 grid grid-cols-3 gap-3">
                        {[
                            { value: "Live", label: "Scores & commentary" },
                            { value: "Stats", label: "Leaderboards" },
                            { value: "AI", label: "Grounded insights" },
                        ].map((item) => (
                            <div key={item.label} className="rounded-xl border border-border bg-card/60 p-4">
                                <p className="text-xl font-black text-primary">{item.value}</p>
                                <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <Card className="mx-auto w-full max-w-md border-border/80 bg-card/95 shadow-2xl shadow-black/20 backdrop-blur">
                    <CardHeader className="space-y-2">
                        <Link href="/" className="text-xl font-black lg:hidden">
                            <span className="text-primary">KRIK</span>BUZZ
                        </Link>
                        <CardTitle className="text-2xl font-black">Create your account</CardTitle>
                        <CardDescription>It takes less than a minute. No credit card needed.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSignup} className="space-y-4" noValidate>
                            <div className="space-y-2">
                                <Label htmlFor="name">Full name</Label>
                                <div className="relative">
                                    <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        id="name"
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                        required
                                        minLength={2}
                                        maxLength={60}
                                        autoComplete="name"
                                        placeholder="Your display name"
                                        className="h-10 pl-9"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <div className="relative">
                                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        id="email"
                                        type="email"
                                        value={email}
                                        onChange={(event) => setEmail(event.target.value)}
                                        required
                                        autoComplete="email"
                                        placeholder="you@example.com"
                                        className="h-10 pl-9"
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
                                        minLength={10}
                                        maxLength={128}
                                        autoComplete="new-password"
                                        aria-invalid={passwordTooShort}
                                        className="h-10 pl-9 pr-10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((value) => !value)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                                <p className={passwordTooShort ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                                    10–128 characters. Use a passphrase you do not reuse elsewhere.
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="confirm-password">Confirm password</Label>
                                <Input
                                    id="confirm-password"
                                    type={showPassword ? "text" : "password"}
                                    value={confirmPassword}
                                    onChange={(event) => setConfirmPassword(event.target.value)}
                                    required
                                    autoComplete="new-password"
                                    aria-invalid={mismatch}
                                    className="h-10"
                                />
                                {mismatch && <p className="text-xs text-destructive">Passwords do not match.</p>}
                            </div>

                            {error && (
                                <p
                                    role="alert"
                                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                                >
                                    {error}
                                </p>
                            )}

                            <Button type="submit" disabled={loading} className="h-10 w-full font-bold">
                                {loading ? "Creating account..." : "Create account"}
                                {!loading && <ArrowRight className="h-4 w-4" />}
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-muted-foreground">
                            Already have an account?{" "}
                            <Link href="/login" className="font-semibold text-primary hover:underline">
                                Sign in
                            </Link>
                        </p>
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
