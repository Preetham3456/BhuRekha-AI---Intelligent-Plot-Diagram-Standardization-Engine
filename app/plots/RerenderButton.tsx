"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RerenderButton() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setMsg("Re-rendering...");
    try {
      const res = await fetch("/api/rerender", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message ?? "Failed");
      setMsg(
        `Re-rendered ${data.done} of ${data.total} plots.` +
          (data.failed.length ? ` ${data.failed.length} failed.` : "")
      );
      router.refresh();
    } catch (e) {
      setMsg("Error: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="button-secondary min-h-9 px-3 py-1.5 text-xs"
      >
        {busy ? "Refreshing…" : "Refresh saved diagrams"}
      </button>
      <span className="hidden text-xs text-[var(--muted)] sm:inline">
        Rebuild thumbnails and sheets with latest analysis
      </span>
      {msg && <span className="text-xs font-medium text-[var(--forest)]">{msg}</span>}
    </div>
  );
}
