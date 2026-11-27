"use client";

import { createSupabaseBrowserClient } from "../../src/lib/supabase/browser";
import { useRouter } from "next/navigation";

export default function SignOutButton() {
  const router = useRouter();
  return <button className="text-sm underline" onClick={async () => { await createSupabaseBrowserClient().auth.signOut(); router.push("/"); router.refresh(); }}>Sign out</button>;
}
