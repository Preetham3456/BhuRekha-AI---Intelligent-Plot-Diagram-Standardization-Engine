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
    <main className="page-surface">
      <div className="page-container space-y-5">
        <div className="workflow-heading mb-0">
          <div>
            <p className="eyebrow">Internal Lab</p>
            <h1>AI extraction inspector</h1>
            <p>Inspect raw Gemini JSON output directly. Use fictional or anonymized sketches only.</p>
          </div>
        </div>

        <section className="workspace-card">
          <div className="flex flex-wrap items-center gap-3">
            <label className="button-secondary min-h-10 cursor-pointer px-4 text-sm">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setFile(f);
                  setPreview(f ? URL.createObjectURL(f) : null);
                  setOut("");
                }}
              />
              {file ? file.name : "Choose image"}
            </label>

            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="field-input field-compact"
              aria-label="Document type"
            >
              <option value="rough_sketch">Rough sketch</option>
              <option value="sale_deed">Sale deed</option>
              <option value="survey">Survey</option>
            </select>

            {sourceType === "survey" && (
              <>
                <input
                  value={subjectParcel}
                  onChange={(e) => setSubjectParcel(e.target.value)}
                  placeholder="Parcel (e.g. 124/A)"
                  className="field-input"
                  style={{ maxWidth: "12rem" }}
                />
                <button
                  type="button"
                  onClick={() => run("detect")}
                  disabled={!file || busy}
                  className="button-secondary min-h-10 px-4 text-sm"
                >
                  Detect parcels
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => run("extract")}
              disabled={!file || busy}
              className="button-primary min-h-10 px-5 text-sm"
            >
              {busy ? "Running…" : "Read with AI"}
            </button>
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="workspace-card">
            <h2 className="mb-3">Source image</h2>
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Uploaded sketch" className="w-full rounded-lg border border-[var(--line)]" />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--paper-tint)] text-sm text-[var(--muted)]">
                No image chosen yet
              </div>
            )}
          </div>
          <div className="workspace-card flex flex-col">
            <h2 className="mb-3">Raw JSON response</h2>
            <pre className="max-h-[65vh] flex-1 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-4 font-mono text-xs text-[var(--ink-soft)]">
              {out || "The AI result will appear here."}
            </pre>
          </div>
        </div>
      </div>
    </main>
  );
}
