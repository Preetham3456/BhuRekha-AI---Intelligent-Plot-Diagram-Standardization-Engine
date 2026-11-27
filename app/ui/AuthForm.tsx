"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "../../src/lib/supabase/browser";
import { useRouter } from "next/navigation";

export default function AuthForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        if (!data.session) {
          setMessage("Check your email for the confirmation link. Your plots will be private to your account.");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/create");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not complete sign in.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mt-6 space-y-4">
    <label className="block text-sm font-medium">Email<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded border border-gray-300 px-3 py-2" /></label>
    <label className="block text-sm font-medium">Password<input required minLength={8} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded border border-gray-300 px-3 py-2" /></label>
    <button disabled={busy} className="w-full rounded bg-gray-900 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
    {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
  </form>;
}
