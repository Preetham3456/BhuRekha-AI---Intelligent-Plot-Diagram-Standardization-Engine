"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "../../src/lib/supabase/browser";
import { useRouter } from "next/navigation";

export default function AuthForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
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
        <input
          required
          minLength={8}
          type="password"
          placeholder="Minimum 8 characters"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button disabled={busy} className="button-primary">
        {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
      </button>
      {message && (
        <p role="status" className={message.isError ? "notice notice-danger text-sm" : "notice notice-ok text-sm"}>
          {message.text}
        </p>
      )}
    </form>
  );
}
