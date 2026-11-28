"use client";

import { createSupabaseBrowserClient } from "../../src/lib/supabase/browser";
import { useRouter } from "next/navigation";

export default function SignOutButton() {
  const router = useRouter();
  return <button className="button-secondary min-h-9 px-3 py-1.5 text-xs" onClick={async () => { await createSupabaseBrowserClient().auth.signOut(); router.push("/"); router.refresh(); }}>Sign out</button>;
}
