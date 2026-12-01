"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "../../src/lib/supabase/browser";
import { useRouter } from "next/navigation";
import Link from "next/link";

function isExistingAccountError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const authError = error as { code?: unknown; message?: unknown };
  return authError.code === "user_already_exists" || /already registered|already exists/i.test(String(authError.message ?? ""));
}

export default function AuthForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean; duplicateAccount?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        if (data.user && data.user.identities?.length === 0) {
          setMessage({
            text: "An account with this email already exists. Please sign in instead.",
            isError: true,
            duplicateAccount: true,
          });
          return;
        }
        if (!data.session) {
          setMessage({
            text: "Check your email for the confirmation link. Your plots will be private to your account.",
            isError: false,
          });
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/create");
      router.refresh();
    } catch (error) {
      if (isExistingAccountError(error)) {
        setMessage({
          text: "An account with this email already exists. Please sign in instead.",
          isError: true,
          duplicateAccount: true,
        });
        return;
      }
      setMessage({
        text: error instanceof Error ? error.message : "Could not complete sign in.",
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form space-y-4">
      <label>
        Email
        <input required type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <span className="password-input-wrap">
          <input
            required
            minLength={8}
            type={showPassword ? "text" : "password"}
            placeholder="Minimum 8 characters"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 3 21 21M10.6 10.6a2 2 0 0 0 2.8 2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 8.7 4.1 9.5 6-.3.7-1 1.8-2.1 2.9M6.2 6.2C4.2 7.5 3 9.3 2.5 11c.8 1.9 4.3 6 9.5 6 1.1 0 2.1-.2 3-.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            )}
          </button>
        </span>
      </label>
      <button disabled={busy} className="button-primary">
        {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
      </button>
      {message && (
        <div role="status" className={message.isError ? "notice notice-danger text-sm" : "notice notice-ok text-sm"}>
          <p className="m-0">{message.text}</p>
          {message.duplicateAccount && (
            <Link className="mt-2 inline-block font-semibold text-[var(--forest)] underline underline-offset-2" href={`/login?next=${encodeURIComponent(next)}`}>
              Sign in
            </Link>
          )}
        </div>
      )}
    </form>
  );
}
