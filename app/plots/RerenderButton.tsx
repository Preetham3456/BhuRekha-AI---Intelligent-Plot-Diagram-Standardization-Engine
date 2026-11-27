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
      setMsg(`Re-rendered ${data.done} of ${data.total} plots.` + (data.failed.length ? ` ${data.failed.length} failed.` : ""));
      router.refresh();
    } catch (e) {
      setMsg("Error: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <button onClick={run} disabled={busy}
        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100 disabled:opacity-50">
        Refresh my saved diagrams
      </button>
      <span className="text-xs text-gray-500">Rebuild stored thumbnails and detailed sheets with the latest area and frontage analysis.</span>
      <span className="text-xs text-gray-600">{msg}</span>
    </div>
  );
}
