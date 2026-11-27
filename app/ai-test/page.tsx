"use client";

import { useState } from "react";

export default function AiTestPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState("rough_sketch");
  const [subjectParcel, setSubjectParcel] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<string>("");

  const run = async (action: "extract" | "detect") => {
    if (!file) return;
    setBusy(true);
    setOut(action === "detect" ? "Scanning for parcels..." : "Reading the sketch...");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("sourceType", sourceType);
      fd.append("action", action);
      if (subjectParcel.trim()) fd.append("subjectParcel", subjectParcel.trim());
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      setOut(JSON.stringify(data, null, 2));
    } catch (e) {
      setOut("Error: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <h1 className="text-2xl font-bold">AI extraction test (temporary)</h1>
        <p className="text-sm text-gray-600">
          Use made-up sketches only. Free-tier prompts may be used by Google to improve its products.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input type="file" accept="image/png,image/jpeg,image/webp" className="text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setPreview(f ? URL.createObjectURL(f) : null);
              setOut("");
            }} />
          <select value={sourceType} onChange={(e) => setSourceType(e.target.value)}
            className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm">
            <option value="rough_sketch">Rough sketch</option>
            <option value="sale_deed">Sale deed</option>
            <option value="survey">Survey</option>
          </select>
          {sourceType === "survey" && (
            <>
              <input value={subjectParcel} onChange={(e) => setSubjectParcel(e.target.value)}
                placeholder="Parcel (optional, e.g. 124/A)"
                className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm" />
              <button onClick={() => run("detect")} disabled={!file || busy}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 disabled:opacity-40">
                Detect parcels
              </button>
            </>
          )}
          <button onClick={() => run("extract")} disabled={!file || busy}
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            Read with AI
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Uploaded sketch" className="w-full" />
            ) : (
              <p className="text-sm text-gray-400">No image chosen yet</p>
            )}
          </div>
          <pre className="max-h-[70vh] overflow-auto rounded-xl border border-gray-200 bg-white p-3 text-xs">
            {out || "The AI result will appear here."}
          </pre>
        </div>
      </div>
    </main>
  );
}