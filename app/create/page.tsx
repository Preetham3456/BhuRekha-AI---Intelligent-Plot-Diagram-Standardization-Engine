"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { styleV2 } from "../../src/design/styleV2";
import { renderPlot, type RenderMode } from "../../src/lib/render/renderPlot";
import { validatePlot, type Severity } from "../../src/lib/validate";
import {
  DEFAULT_FORM, EMPTY_FORM, PRESETS, DIRS, formToPlot, editField, confirmField, setShape, parseNum,
  withVertices, resetShape, sideKey, roadKey, type FormState, type Preset,
} from "../../src/lib/form";
import { reviewItems, blockers, verificationState, diffForms, buildApprovedRecord, measuredArea } from "../../src/lib/review";
import { AREA_WORD } from "../../src/lib/units";
import { downloadSvg, downloadPng, downloadJson, safeName } from "../../src/lib/download";
import { RawExtraction } from "../../src/lib/ai/rawExtraction";
import { rawToForm } from "../../src/lib/ai/toForm";
import PlotPreview from "./PlotPreview";
import ReviewPanel from "./ReviewPanel";
import DownloadDxfButton from "../ui/DownloadDxfButton";
import TerrainViewer from "./TerrainViewer";
import terrainFixture from "../../fixtures/demo-terrain.json";
import { TerrainData } from "../../src/lib/schema";
import { analyzePlot } from "../../src/lib/plotAnalysis";
import { deleteSurveyHandoff, photoUploadBlob, readSurveyHandoff, type SurveyHandoffPhoto } from "../../src/lib/surveyHandoff";

type Dir = (typeof DIRS)[number];
type MobileTab = "input" | "diagram" | "review";

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; id: string; version?: number; thumb?: string; renderError?: string | null; photoError?: string | null; photosSaved?: number }
  | { status: "error"; message: string };

type AiStatus =
  | { status: "idle" }
  | { status: "detecting" }
  | { status: "selecting"; cached: boolean }
  | { status: "reading" }
  | { status: "done"; cached: boolean }
  | { status: "error"; message: string };

type DetectedParcel = { label: string; note?: string | null };

// What the real AI returned, kept so it can be stored untouched when the plot is approved.
type AiInfo = { raw: unknown; model: string; promptVersion: string; sourceType: string };

const INPUT = "field-input";
const SEV_STYLE: Record<Severity, string> = {
  error: "notice notice-danger",
  warning: "notice notice-warn",
  info: "notice",
};
const STATE_BADGE = {
  verified: "badge badge-ok",
  needs_review: "badge badge-warn",
  unverified: "badge badge-muted",
} as const;
const STATE_TEXT = { verified: "Verified", needs_review: "Needs review", unverified: "Not verified" } as const;
const DEMO_TERRAIN = TerrainData.parse(terrainFixture);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="field-label mb-1.5 block uppercase">{label}</span>
      {children}
    </label>
  );
}

export default function CreatePage() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [mode, setMode] = useState<RenderMode>("thumbnail");
  const [mobileTab, setMobileTab] = useState<MobileTab>("input");
  const [demoTerrainEnabled, setDemoTerrainEnabled] = useState(false);
  const [view3d, setView3d] = useState(false);
  const [aiDraft, setAiDraft] = useState<FormState | null>(null);
  const [approvedAt, setApprovedAt] = useState<string | null>(null);
  const [source, setSource] = useState<{ url: string; name: string } | null>(null);
  const [save, setSave] = useState<SaveState>({ status: "idle" });
  const [plotId, setPlotId] = useState<string | null>(null);

  // ---- real AI extraction ----
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [sourceType, setSourceType] = useState("rough_sketch");
  const [aiStatus, setAiStatus] = useState<AiStatus>({ status: "idle" });
  const [aiInfo, setAiInfo] = useState<AiInfo | null>(null);
  const [detectedParcels, setDetectedParcels] = useState<DetectedParcel[]>([]);
  const [subjectParcel, setSubjectParcel] = useState("");
  const [gpsBanner, setGpsBanner] = useState(false);
  const [surveyPhotos, setSurveyPhotos] = useState<SurveyHandoffPhoto[]>([]);
  const [surveyHandoffId, setSurveyHandoffId] = useState<string | null>(null);
  const [surveyHandoffError, setSurveyHandoffError] = useState<string | null>(null);
  const [gpsNorthDirectionLoaded, setGpsNorthDirectionLoaded] = useState<string | null>(null);

  // ---- GPS prefill: consume measured sides passed from the field survey ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("source") !== "gps") return;
    const prefill = {
      north: params.get("north") ?? "",
      south: params.get("south") ?? "",
      east: params.get("east") ?? "",
      west: params.get("west") ?? "",
      unit: params.get("unit") === "ft" ? "ft" as const : "m" as const,
    };
    for (const side of ["north", "south", "east", "west"] as const) {
      if (!/^\d+(?:\.\d+)?$/.test(prefill[side])) prefill[side] = "";
    }
    const hasSides = [prefill.north, prefill.south, prefill.east, prefill.west].some(Boolean);
    const rawNorthDirection = params.get("northDirection");
    const northDirection = rawNorthDirection !== null && /^\d+(?:\.\d+)?$/.test(rawNorthDirection) && Number(rawNorthDirection) >= 0 && Number(rawNorthDirection) < 360
      ? String(Math.round(Number(rawNorthDirection) * 10) / 10)
      : null;
    const rawHandoffId = params.get("surveyHandoff");
    const handoffId = rawHandoffId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawHandoffId)
      ? rawHandoffId
      : null;
    if (!hasSides && northDirection === null && handoffId === null) return;

    window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
    const frame = window.requestAnimationFrame(() => {
      if (hasSides || northDirection !== null) {
        setForm((f) => ({
          ...f,
          north: prefill.north || f.north,
          south: prefill.south || f.south,
          east: prefill.east || f.east,
          west: prefill.west || f.west,
          northDeg: northDirection ?? f.northDeg,
          lengthUnit: prefill.unit,
        }));
      }
      if (northDirection !== null) setGpsNorthDirectionLoaded(northDirection);
      if (handoffId) setSurveyHandoffId(handoffId);
      setGpsBanner(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!surveyHandoffId) return;
    let cancelled = false;
    void readSurveyHandoff(surveyHandoffId).then((photos) => {
      if (cancelled) return;
      setSurveyPhotos(photos);
      if (photos.length === 0) setSurveyHandoffError("No survey photos were found on this device. Return to the survey page and send them again.");
    }).catch((error) => {
      if (cancelled) return;
      setSurveyHandoffError(error instanceof Error ? error.message : "Could not load the survey photos from this device.");
    });
    return () => { cancelled = true; };
  }, [surveyHandoffId]);

  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);

  const locked = approvedAt !== null;

  // ---- editing helpers: any edit also counts as "the lister looked at this field" ----
  const change = (key: string, fn: (f: FormState) => Partial<FormState>) =>
    setForm((f) => editField(f, key, fn(f)));
  const setRoad = (d: Dir, patch: Partial<FormState["roads"]["north"]>) =>
    change(roadKey(d), (f) => ({ roads: { ...f.roads, [d]: { ...f.roads[d], ...patch } } }));
  const setAdj = (d: Dir, value: string) =>
    setForm((f) => ({ ...f, adjacent: { ...f.adjacent, [d]: value } }));

  const startFresh = () => {
    setApprovedAt(null);
    setPlotId(null);
    setSave({ status: "idle" });
    setAiInfo(null);
    setAiStatus({ status: "idle" });
    setDetectedParcels([]);
    setSubjectParcel("");
    setDemoTerrainEnabled(false);
    setView3d(false);
  };

  const loadPreset = (p: Preset) => {
    setForm(p.form);
    setAiDraft(p.ai ? p.form : null);
    startFresh();
  };

  const loadTerrainDemo = () => {
    const rectangle = PRESETS.find((preset) => preset.label === "Rectangle");
    if (!rectangle) return;
    setForm(rectangle.form);
    setAiDraft(null);
    startFresh();
    setDemoTerrainEnabled(true);
    setView3d(true);
  };

  const clearAll = () => {
    setForm(EMPTY_FORM);
    setAiDraft(null);
    startFresh();
  };

  const runExtract = async (chosenParcel?: string) => {
    if (!aiFile) return;
    const parcel = (chosenParcel ?? "").trim();
    if (parcel) setSubjectParcel(parcel);
    setAiStatus({ status: "reading" });
    try {
      const fd = new FormData();
      fd.append("file", aiFile);
      fd.append("sourceType", sourceType);
      fd.append("action", "extract");
      if (parcel) fd.append("subjectParcel", parcel);
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAiStatus({ status: "error", message: data.message ?? "The AI request failed" });
        return;
      }
      const parsed = RawExtraction.safeParse(data.raw);
      if (!parsed.success) throw new Error("The AI result was not in the expected format");

      const draft = rawToForm(parsed.data);
      setForm(draft);
      setAiDraft(draft);
      setApprovedAt(null);
      setPlotId(null);
      setSave({ status: "idle" });
      setAiInfo({ raw: data.raw, model: data.model, promptVersion: data.promptVersion, sourceType });
      setAiStatus({ status: "done", cached: !!data.cached });
    } catch (e) {
      setAiStatus({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  const runDetect = async () => {
    if (!aiFile) return;
    setAiStatus({ status: "detecting" });
    try {
      const fd = new FormData();
      fd.append("file", aiFile);
      fd.append("sourceType", sourceType);
      fd.append("action", "detect");
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAiStatus({ status: "error", message: data.message ?? "Could not scan parcels" });
        return;
      }
      setDetectedParcels(Array.isArray(data.parcels) ? data.parcels : []);
      setAiStatus({ status: "selecting", cached: !!data.cached });
    } catch (e) {
      setAiStatus({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  const runAi = async () => {
    if (!aiFile) return;
    if (sourceType === "survey") {
      await runDetect();
    } else {
      await runExtract();
    }
  };

  // ---- everything below is calculated from the form ----
  const items = useMemo(() => reviewItems(form), [form]);
  const state = verificationState(items, locked);
  const plot = useMemo(() => {
    let base = formToPlot(form, state);
    if (!form.area.trim()) {
      const calculated = analyzePlot(base).area;
      if (calculated) base = { ...base, area: { ...base.area, value: calculated.value, confidence: null, calculated: true } };
    }
    return demoTerrainEnabled ? { ...base, terrain_data: DEMO_TERRAIN } : base;
  }, [form, state, demoTerrainEnabled]);
  const issues = useMemo(() => validatePlot(plot), [plot]);
  const block = blockers(items, issues);
  const blockerCount = block.items.length + block.errors.length;
  const surveyHandoffPending = Boolean(surveyHandoffId && surveyPhotos.length === 0 && !surveyHandoffError);
  const canApprove = !locked && blockerCount === 0 && !surveyHandoffPending;
  const corrections = useMemo(() => (aiDraft ? diffForms(aiDraft, form) : []), [aiDraft, form]);
  const svg = useMemo(() => renderPlot(plot, { mode }), [plot, mode]);
  const measured = useMemo(() => measuredArea(form), [form]);
  const plotAnalysis = useMemo(() => analyzePlot(plot), [plot]);
  const typedArea = parseNum(form.area);
  const areaDiffers = measured !== null && (typedArea === null || Math.abs(typedArea - measured.value) / measured.value > 0.01);

  const { w, h } = styleV2.canvas[mode];
  const baseName = `plot-${safeName(form.plotNumber || "draft")}`;
  const three = form.shape === "three";
  const adjusted = form.vertices !== null;

  const lengthFields: { key: Dir; label: string }[] = three
    ? [
        { key: "south", label: "Base (south)" },
        { key: "east", label: "Right (east)" },
        { key: "west", label: "Left (west)" },
      ]
    : [
        { key: "north", label: "North side" },
        { key: "south", label: "South side" },
        { key: "east", label: "East side" },
        { key: "west", label: "West side" },
      ];

  // after dragging, the boxes show the lengths measured from the drawing
  const shownLength = (d: Dir) => {
    if (!adjusted) return form[d];
    const b = plot.boundaries.find((x) => x.direction === d);
    return b && b.length !== null ? String(b.length) : "";
  };

  const uploadSurveyPhotos = async (id: string) => {
    if (!surveyPhotos.length) return { error: surveyHandoffError, uploaded: 0 };
    for (let index = 0; index < surveyPhotos.length; index += 1) {
      const photo = surveyPhotos[index];
      try {
        const blob = await photoUploadBlob(photo.dataUrl);
        const body = new FormData();
        body.set("photo", blob, `${photo.id}.jpg`);
        body.set("photoId", photo.id);
        body.set("label", photo.label);
        const response = await fetch(`/api/plots/${id}/photos`, { method: "POST", body });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.message ?? "Photo upload failed.");
      } catch (error) {
        return {
          error: `Photo ${index + 1} of ${surveyPhotos.length} could not be saved: ${error instanceof Error ? error.message : "Upload failed."}`,
          uploaded: index,
        };
      }
    }
    return { error: null, uploaded: surveyPhotos.length };
  };

  const finishSurveyPhotoUpload = async () => {
    if (surveyHandoffId) {
      try { await deleteSurveyHandoff(surveyHandoffId); } catch { /* Photos are already safely stored with the plot. */ }
    }
    setSurveyPhotos([]);
    setSurveyHandoffId(null);
    setSurveyHandoffError(null);
  };

  const retrySurveyPhotoUpload = async (id: string) => {
    const result = await uploadSurveyPhotos(id);
    if (result.error) {
      setSave((current) => current.status === "saved" ? { ...current, photoError: result.error } : current);
      return;
    }
    if (result.uploaded > 0) await finishSurveyPhotoUpload();
    setSave((current) => current.status === "saved" ? { ...current, photoError: null, photosSaved: result.uploaded } : current);
  };

  const saveRecord = async (at: string) => {
    setSave({ status: "saving" });
    try {
      const rec = buildApprovedRecord(form, aiDraft, at, demoTerrainEnabled ? DEMO_TERRAIN : undefined);
      const res = await fetch("/api/plots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plot: aiInfo
            ? { ...rec.plot, source_type: aiInfo.sourceType as typeof rec.plot.source_type }
            : rec.plot,
          plotId: plotId ?? undefined,
          corrections: rec.corrections,
          source: rec.source,
          rawExtraction: aiInfo?.raw ?? aiDraft ?? undefined,
          model: aiInfo?.model ?? (aiDraft ? "simulated-preset" : undefined),
          promptVersion: aiInfo?.promptVersion ?? (aiDraft ? "none" : undefined),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message ?? "Save failed");
      setPlotId(data.id);
      const photoResult = surveyPhotos.length > 0 || surveyHandoffError
        ? await uploadSurveyPhotos(data.id)
        : { error: null, uploaded: 0 };
      if (!photoResult.error && photoResult.uploaded > 0) await finishSurveyPhotoUpload();
      setSave({
        status: "saved",
        id: data.id,
        version: data.version,
        thumb: data.render?.thumbnailPng,
        renderError: data.renderError,
        photoError: photoResult.error,
        photosSaved: photoResult.uploaded,
      });
    } catch (e) {
      setSave({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  const approve = () => {
    const at = new Date().toISOString();
    setApprovedAt(at);
    void saveRecord(at);
  };

  const exportApproved = () => {
    if (!approvedAt) return;
    downloadJson(buildApprovedRecord(form, aiDraft, approvedAt, demoTerrainEnabled ? DEMO_TERRAIN : undefined), `${baseName}-approved.json`);
  };

  return (
    <main className="page-surface workflow-page">
      <div className="page-container">
        {/* GPS prefill banner — shown only when arriving from the boundary survey */}
        {gpsBanner && (
          <div className="notice notice-ok mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--forest)]" aria-hidden="true">GPS</span>
              <span className="text-sm font-semibold">
                Survey measurements{gpsNorthDirectionLoaded !== null ? ` and north direction (${gpsNorthDirectionLoaded}°)` : ""} loaded. Review the values below before approving.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/hardware/gps-survey" className="text-sm font-semibold underline underline-offset-2">
                Back to Survey
              </Link>
              <button
                type="button"
                onClick={() => setGpsBanner(false)}
                className="border-0 bg-transparent p-0 text-sm font-semibold opacity-60 hover:opacity-100"
              >
                ✕
              </button>
            </div>
          </div>
        )}
        {surveyHandoffPending && (
          <p className="notice mb-5 text-sm" role="status">Loading your labeled survey photos from this device…</p>
        )}
        {surveyPhotos.length > 0 && (
          <div className="notice notice-ok mb-5 flex flex-wrap items-center justify-between gap-2">
            <p className="m-0 text-sm font-semibold">{surveyPhotos.length} labeled survey photo{surveyPhotos.length === 1 ? "" : "s"} ready to save with this plot.</p>
            <p className="m-0 text-xs">Photos upload to your private plot library when you approve and save.</p>
          </div>
        )}
        {surveyHandoffError && (
          <p className="notice notice-warn mb-5 text-sm" role="alert">{surveyHandoffError}</p>
        )}

        {/* Studio Header */}
        <div className="workflow-heading">
          <div>
            <p className="eyebrow">Plot Diagram Studio</p>
            <h1>Create a plot diagram</h1>
            <p>Upload a sketch or enter measurements, verify every figure, then approve to unlock exports.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span data-testid="state-badge" className={STATE_BADGE[state]}>
              {STATE_TEXT[state]}
            </span>
            {plotId && (
              <Link href={`/plots/${plotId}`} className="button-secondary min-h-9 px-3 text-sm">
                View saved plot ↗
              </Link>
            )}
          </div>
        </div>

        {/* Presets Bar */}
        <div className="workflow-tools">
          <span className="workflow-tools-label">Quick start</span>
          {PRESETS.filter((p) => !p.ai).map((p) => (
            <button key={p.label} type="button" onClick={() => loadPreset(p)} className="chip">
              {p.label}
            </button>
          ))}
          {PRESETS.filter((p) => p.ai).map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => loadPreset(p)}
              title="A simulated AI result with some uncertain values, to practise the review step"
              className="chip chip-warn"
            >
              {p.label} (AI sim)
            </button>
          ))}
          <button type="button" onClick={loadTerrainDemo} className="chip">
            3D terrain demo
          </button>
          <button type="button" onClick={clearAll} className="chip chip-quiet ml-auto">
            Reset form
          </button>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="mobile-studio-tabs mb-4 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--paper)] p-1 shadow-sm">
          {(
            [
              { id: "input", label: "1. Input & AI" },
              { id: "diagram", label: "2. Diagram" },
              { id: "review", label: blockerCount > 0 ? `3. Review (${blockerCount})` : "3. Review" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={mobileTab === tab.id}
              onClick={() => setMobileTab(tab.id)}
              className={
                "flex-1 rounded-lg border-0 py-2 text-sm font-semibold transition-colors " +
                (mobileTab === tab.id
                  ? "bg-[var(--forest)] text-[#f7f4ee]"
                  : "bg-transparent text-[var(--muted)] hover:bg-[var(--paper-tint)]")
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="workflow-grid grid gap-6 md:grid-cols-12">
          {/* ---------------- LEFT COLUMN: AI READER + FORM ---------------- */}
          <div className={`min-w-0 space-y-5 md:col-span-6 ${mobileTab === "input" ? "block" : "hidden md:block"}`}>
            {/* AI Sketch Reader */}
            <section className="workspace-card">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2>1. Read a sketch with AI</h2>
                <Link href="/privacy" className="text-sm font-medium text-[var(--forest)] underline underline-offset-2">
                  Privacy &amp; handling
                </Link>
              </div>
              <p className="mt-1 mb-3.5 text-sm text-[var(--muted)]">
                Upload a rough sketch, sale deed, or survey sheet. Uncertain numbers stay flagged for your review.
              </p>

              <label className="upload-dropzone mb-3">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload original image"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setAiFile(file);
                    setAiStatus({ status: "idle" });
                    setDetectedParcels([]);
                    setSubjectParcel("");
                    setSource(file ? { url: URL.createObjectURL(file), name: file.name } : null);
                  }}
                />
                <svg viewBox="0 0 24 24" fill="none" className="size-6 text-[var(--forest)]" aria-hidden="true">
                  <path d="M12 15V4m0 0-4 4m4-4 4 4M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {aiFile ? (
                  <>
                    <span className="text-sm font-semibold text-[var(--ink)]">{aiFile.name}</span>
                    <span className="text-sm text-[var(--muted)]">
                      {(aiFile.size / 1024).toFixed(0)} KB · Click to replace image
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-sm font-semibold text-[var(--ink)]">Choose or drop a plot image</span>
                    <span className="text-sm text-[var(--muted)]">Supports JPG, PNG, or WebP</span>
                  </>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Document type"
                  value={sourceType}
                  onChange={(e) => {
                    setSourceType(e.target.value);
                    setAiStatus({ status: "idle" });
                    setDetectedParcels([]);
                    setSubjectParcel("");
                  }}
                  className="field-input flex-1 sm:max-w-[11rem]"
                >
                  <option value="rough_sketch">Rough sketch</option>
                  <option value="sale_deed">Sale deed</option>
                  <option value="survey">Survey sheet</option>
                </select>
                <button
                  type="button"
                  onClick={runAi}
                  disabled={!aiFile || aiStatus.status === "reading" || aiStatus.status === "detecting"}
                  className="button-primary flex-1 sm:flex-none"
                >
                  {aiStatus.status === "detecting"
                    ? "Scanning parcels…"
                    : aiStatus.status === "reading"
                      ? "Reading sketch…"
                      : "Read with AI"}
                </button>
              </div>

              {aiStatus.status === "selecting" && (
                <div className="notice notice-warn mt-3 space-y-2.5" data-testid="parcel-picker">
                  <p className="font-semibold text-[var(--ink)]">
                    {detectedParcels.length > 0
                      ? "Step 2: Select which parcel from this survey sketch to extract:"
                      : "No distinct parcel labels detected. Enter a parcel number or extract the main plot."}
                    {aiStatus.cached ? " (cached)" : ""}
                  </p>
                  {detectedParcels.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {detectedParcels.map((p) => (
                        <button key={p.label} type="button" onClick={() => void runExtract(p.label)} className="chip">
                          {p.label}{p.note ? ` (${p.note})` : ""}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      className="field-input flex-1 sm:max-w-[14rem]"
                      placeholder="Parcel no. (e.g. 124/A)"
                      value={subjectParcel}
                      onChange={(e) => setSubjectParcel(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={!subjectParcel.trim()}
                      onClick={() => void runExtract(subjectParcel)}
                      className="button-primary min-h-10 px-3.5 text-sm"
                    >
                      Extract parcel
                    </button>
                    <button
                      type="button"
                      onClick={() => void runExtract()}
                      className="button-secondary min-h-10 px-3.5 text-sm"
                    >
                      Main plot
                    </button>
                  </div>
                </div>
              )}

              {aiStatus.status === "done" && (
                <p className="notice notice-ok mt-3" data-testid="ai-done">
                  AI draft loaded{subjectParcel ? ` for parcel ${subjectParcel}` : ""}
                  {aiStatus.cached ? " (cached result)" : ""}. Check highlighted fields below before approving.
                  {detectedParcels.length > 1 && (
                    <>
                      {" "}
                      <button
                        type="button"
                        onClick={() => setAiStatus({ status: "selecting", cached: false })}
                        className="border-0 bg-transparent p-0 font-semibold underline"
                      >
                        Pick another parcel
                      </button>
                    </>
                  )}
                </p>
              )}

              {aiStatus.status === "error" && (
                <p className="notice notice-danger mt-3" role="alert" data-testid="ai-error">
                  {aiStatus.message} You can still enter the measurements manually below.
                </p>
              )}

              {source && (
                <div className="source-frame mt-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={source.url} alt={`Original document: ${source.name}`} className="w-full" />
                </div>
              )}
            </section>

            {/* Manual / Draft Form */}
            <section className="workspace-card">
              <h2 className="mb-4">2. Plot measurements &amp; details</h2>
              <fieldset disabled={locked} className="min-w-0 space-y-6">
                {locked && (
                  <p className="notice notice-ok">
                    This diagram is approved and locked. Click &quot;Edit again&quot; to make changes.
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Shape">
                    <select
                      className={INPUT}
                      value={form.shape}
                      onChange={(e) => setForm((f) => setShape(f, e.target.value as FormState["shape"]))}
                    >
                      <option value="four">Four sides</option>
                      <option value="three">Triangle (three sides)</option>
                    </select>
                  </Field>
                  <Field label="Length unit">
                    <select
                      className={INPUT}
                      value={form.lengthUnit}
                      onChange={(e) => setForm((f) => ({ ...f, lengthUnit: e.target.value as FormState["lengthUnit"] }))}
                    >
                      <option value="ft">Feet (ft)</option>
                      <option value="m">Metres (m)</option>
                    </select>
                  </Field>
                </div>

                <div>
                  <h3 className="form-section-heading">Boundary sides</h3>
                  <p className="mb-3 text-sm leading-relaxed text-[var(--muted)]">
                    Neighbour labels are optional and appear in the detailed sheet only (e.g. Plot 41 or Open land).
                  </p>
                  {adjusted && (
                    <div className="notice notice-warn mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span>Corners dragged. Side lengths below reflect the drawing.</span>
                      <button
                        type="button"
                        onClick={() => setForm((f) => resetShape(f))}
                        className="button-secondary min-h-8 px-3 text-sm"
                      >
                        Reset shape
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {lengthFields.map((f) => (
                      <div key={f.key} className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3 space-y-2">
                        <Field label={`${f.label} (${form.lengthUnit})`}>
                          <input
                            className={INPUT + " tabular-nums"}
                            inputMode="decimal"
                            placeholder="e.g. 60"
                            disabled={adjusted}
                            value={shownLength(f.key)}
                            onChange={(e) => change(sideKey(f.key), () => ({ [f.key]: e.target.value }))}
                          />
                        </Field>
                        <input
                          className={INPUT}
                          aria-label={`${f.label} neighbour`}
                          placeholder="Neighbour (optional)"
                          value={form.adjacent[f.key]}
                          onChange={(e) => setAdj(f.key, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Stated area">
                      <input
                        className={INPUT + " tabular-nums"}
                        inputMode="decimal"
                        placeholder="e.g. 600"
                        value={form.area}
                        onChange={(e) => change("area", () => ({ area: e.target.value }))}
                      />
                    </Field>
                    <Field label="Area unit">
                      <select
                        className={INPUT}
                        value={form.areaUnit}
                        onChange={(e) => change("area", () => ({ areaUnit: e.target.value as FormState["areaUnit"] }))}
                      >
                        <option value="sq_yd">Sq yd</option>
                        <option value="gaj">Gaj</option>
                        <option value="sq_ft">Sq ft</option>
                        <option value="sq_m">Sq m</option>
                        <option value="acre">Acre</option>
                        <option value="guntha">Guntha</option>
                        <option value="cent">Cent</option>
                      </select>
                    </Field>
                  </div>

                  {measured && (
                    <div
                      className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] px-3 py-2 text-sm text-[var(--muted)]"
                      data-testid="measured-area"
                    >
                      <span>
                        {measured.quality === "exact" ? "Calculated from sides:" : "Estimated from shape:"}{" "}
                        <b className="tabular-nums text-[var(--ink)]">{measured.text} {AREA_WORD[form.areaUnit]}</b>
                      </span>
                      {areaDiffers && (
                        <button
                          type="button"
                          onClick={() => change("area", () => ({ area: measured.text }))}
                          className="button-secondary min-h-7 px-2.5 text-sm"
                        >
                          Use this area
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="form-section-heading">Adjoining roads</h3>
                  <div className="space-y-2">
                    {DIRS.map((d) => {
                      const disabled = three && d === "north";
                      const active = form.roads[d].on && !disabled;
                      return (
                        <div
                          key={d}
                          className={
                            "flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition-colors " +
                            (active
                              ? "border-[var(--forest)]/30 bg-[var(--forest-soft)]/50"
                              : "border-[var(--line)] bg-[var(--paper-tint)]")
                          }
                        >
                          <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium capitalize">
                            <input
                              type="checkbox"
                              disabled={disabled}
                              checked={active}
                              onChange={(e) => setRoad(d, { on: e.target.checked })}
                            />
                            {d} road
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              className="field-input field-compact tabular-nums"
                              inputMode="decimal"
                              placeholder="width"
                              disabled={disabled || !form.roads[d].on}
                              value={form.roads[d].width}
                              onChange={(e) => setRoad(d, { width: e.target.value })}
                            />
                            <span className="w-6 text-sm font-semibold text-[var(--muted)]">{form.lengthUnit}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <section className="analysis-card" aria-label="Automatic plot analysis" data-testid="plot-analysis">
                  <h2>Automatic plot analysis</h2>
                  <div className="mt-2.5 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <p className="analysis-kicker">Area</p>
                      {plotAnalysis.area ? (
                        <p className="mt-1 font-semibold tabular-nums">
                          {plotAnalysis.area.value} {AREA_WORD[plotAnalysis.area.unit]}{" "}
                          <span className="block text-sm font-normal text-[var(--muted)]">
                            {plotAnalysis.area.quality === "exact" ? "exact dimensions" : "estimate"}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-1 text-sm text-[var(--muted)]">Add valid sides to calculate.</p>
                      )}
                    </div>
                    <div>
                      <p className="analysis-kicker">Road frontage</p>
                      {plotAnalysis.frontages.length > 0 ? (
                        <ul className="mt-1 space-y-0.5 text-sm">
                          {plotAnalysis.frontages.map((frontage) => (
                            <li key={frontage.side} className="capitalize">
                              <b>{frontage.side}:</b> {frontage.length} {frontage.unit}
                              {frontage.roadWidth === null ? " · width unknown" : ` · ${frontage.roadWidth} ${frontage.roadUnit}`}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-sm text-[var(--muted)]">Mark road sides above.</p>
                      )}
                    </div>
                    <div>
                      <p className="analysis-kicker">Plot type</p>
                      <p className="mt-1 font-semibold">{plotAnalysis.plotType}</p>
                      <p className="mt-0.5 text-sm text-[var(--muted)]">From adjoining roads</p>
                    </div>
                  </div>
                </section>

                <div>
                  <h3 className="form-section-heading">Identification &amp; orientation</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Facing">
                      <select
                        className={INPUT}
                        value={form.facing}
                        onChange={(e) => change("facing", () => ({ facing: e.target.value as FormState["facing"] }))}
                      >
                        <option value="">Not specified</option>
                        <option value="north">North</option>
                        <option value="south">South</option>
                        <option value="east">East</option>
                        <option value="west">West</option>
                      </select>
                    </Field>
                    <Field label="Zone">
                      <select
                        className={INPUT}
                        value={form.zone}
                        onChange={(e) => change("zone", () => ({ zone: e.target.value as FormState["zone"] }))}
                      >
                        {Object.entries(styleV2.zones).map(([key, z]) => (
                          <option key={key} value={key}>{z.name}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Plot number">
                      <input
                        className={INPUT}
                        placeholder="e.g. 42"
                        value={form.plotNumber}
                        onChange={(e) => change("plot_number", () => ({ plotNumber: e.target.value }))}
                      />
                    </Field>
                    <Field label="Survey number">
                      <input
                        className={INPUT}
                        placeholder="e.g. 186/A"
                        value={form.surveyNumber}
                        onChange={(e) => change("survey_number", () => ({ surveyNumber: e.target.value }))}
                      />
                    </Field>
                  </div>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    Leave as ZONE UNVERIFIED unless the document or lister explicitly specifies the zone.
                  </p>
                </div>

                <div>
                  <Field label="North direction (degrees)">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="range"
                        min={0}
                        max={359}
                        className="min-w-[140px] flex-1"
                        aria-label="North direction slider"
                        value={Number(form.northDeg) || 0}
                        onChange={(e) => setForm((f) => ({ ...f, northDeg: e.target.value }))}
                      />
                      <input
                        className="field-input field-compact tabular-nums"
                        inputMode="decimal"
                        aria-label="North direction degrees"
                        value={form.northDeg}
                        onChange={(e) => setForm((f) => ({ ...f, northDeg: e.target.value }))}
                      />
                      <div className="flex gap-1">
                        {["0", "90", "180", "270"].map((deg) => (
                          <button
                            key={deg}
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, northDeg: deg }))}
                            className={
                              "min-h-8 rounded-md px-2 text-sm tabular-nums " +
                              (form.northDeg === deg ? "bg-[var(--forest)] text-white border-[var(--forest)]" : "")
                            }
                          >
                            {deg}°
                          </button>
                        ))}
                      </div>
                    </div>
                  </Field>
                  <p className="mt-1.5 text-sm text-[var(--muted)]">
                    0° means north points straight up the page.
                  </p>
                </div>
              </fieldset>
            </section>
          </div>

          {/* ---------------- RIGHT COLUMN: DIAGRAM + APPROVAL + REVIEW ---------------- */}
          <div className="min-w-0 space-y-5 md:col-span-6">
            {/* Live Diagram Preview */}
            <section className={`workspace-card ${mobileTab === "diagram" ? "block" : "hidden md:block"}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="segment">
                    {(["thumbnail", "detailed"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMode(m)}
                        aria-pressed={mode === m}
                        className="segment-button capitalize"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {plot.terrain_data && (
                    <div className="segment" aria-label="Plot view mode">
                      {(["2d", "3d"] as const).map((view) => (
                        <button
                          key={view}
                          type="button"
                          aria-pressed={(view === "3d") === view3d}
                          onClick={() => setView3d(view === "3d")}
                          className="segment-button font-semibold"
                        >
                          {view.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!locked}
                    onClick={() => downloadSvg(svg, `${baseName}-${mode}.svg`)}
                    title={locked ? "Download SVG" : "Approve the diagram first"}
                    className="button-secondary min-h-9 px-3 py-1.5 text-sm sm:text-sm"
                  >
                    SVG
                  </button>
                  <button
                    type="button"
                    disabled={!locked}
                    onClick={() => downloadPng(svg, w, h, `${baseName}-${mode}.png`)}
                    title={locked ? "Download PNG" : "Approve the diagram first"}
                    className="button-secondary min-h-9 px-3 py-1.5 text-sm sm:text-sm"
                  >
                    PNG
                  </button>
                  <DownloadDxfButton plot={plot} disabled={!locked} compact />
                </div>
              </div>

              <p className="mb-3 text-sm text-[var(--muted)]">
                {mode === "thumbnail"
                  ? "Thumbnail: clean card for property listings."
                  : "Detailed: full architectural sheet with corners, dimensions, and neighbours."}
                {!locked && " Drag the amber corner handles to reshape."}
              </p>

              {view3d && plot.terrain_data ? (
                <TerrainViewer plot={plot} />
              ) : (
                <PlotPreview
                  plot={plot}
                  mode={mode}
                  editable={!locked}
                  onVertices={(v) => setForm((f) => withVertices(f, v))}
                />
              )}

              {!plot.terrain_data && (
                <p className="mt-2.5 text-sm text-[var(--muted)]">
                  2D view active · Use &quot;3D terrain demo&quot; above to inspect elevation preview.
                </p>
              )}
              {plot.terrain_data?.source === "demo" && !locked && (
                <button
                  type="button"
                  className="mt-2 border-0 bg-transparent p-0 text-sm text-[var(--muted)] underline"
                  onClick={() => {
                    setDemoTerrainEnabled(false);
                    setView3d(false);
                  }}
                >
                  Remove demo terrain and return to 2D
                </button>
              )}
            </section>

            {/* Approve & Save Card */}
            <section
              className={
                "workspace-card " +
                (locked ? "border-[#b7d6c2] bg-[#f2f8f4]" : "") +
                ` ${mobileTab === "diagram" || mobileTab === "review" ? "block" : "hidden md:block"}`
              }
            >
              {locked ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-bold text-[var(--forest)]">
                      {save.status === "error" ? "Approved locally, save failed" : "Approved & locked"}
                    </p>
                    <span className="badge badge-ok">Exports unlocked</span>
                  </div>
                  <p className="text-sm text-[var(--muted)]">
                    Approved {new Date(approvedAt!).toLocaleString()}.
                  </p>
                  {save.status === "saving" && (
                    <p className="text-sm text-[var(--muted)]" role="status" aria-live="polite">
                      Saving to your library…
                    </p>
                  )}
                  {save.status === "saved" && (
                    <p className="text-sm font-semibold text-[var(--forest)]" data-testid="save-ok">
                      Saved to library (ID {save.id.slice(0, 8)} · v{save.version ?? 1}).
                    </p>
                  )}
                  {save.status === "saved" && save.thumb && (
                    <p className="text-sm">
                      <a href={save.thumb} target="_blank" rel="noreferrer" className="text-link">
                        Open stored thumbnail ↗
                      </a>
                    </p>
                  )}
                  {save.status === "saved" && save.renderError && (
                    <p className="notice notice-danger text-sm" role="alert">
                      Saved, but diagram assets could not be generated. Use Refresh on Saved plots.
                    </p>
                  )}
                  {save.status === "saved" && save.photoError && (
                    <div className="notice notice-warn space-y-1 text-sm" role="alert">
                      <p>{save.photoError}</p>
                      <button type="button" onClick={() => void retrySurveyPhotoUpload(save.id)} className="font-bold underline">
                        Retry photo upload
                      </button>
                    </div>
                  )}
                  {save.status === "saved" && (save.photosSaved ?? 0) > 0 && !save.photoError && (
                    <p className="text-sm font-semibold text-[var(--forest)]">{save.photosSaved} site photo{save.photosSaved === 1 ? "" : "s"} saved with this plot.</p>
                  )}
                  {save.status === "error" && (
                    <div className="notice notice-danger space-y-1 text-sm" role="alert" data-testid="save-error">
                      <p>
                        Approved, but could not save to library: {save.message}{" "}
                        <button
                          type="button"
                          onClick={() => void saveRecord(approvedAt!)}
                          className="border-0 bg-transparent p-0 font-bold underline"
                        >
                          Retry save
                        </button>
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={exportApproved} className="button-primary min-h-10 px-4 text-sm">
                      Download JSON record
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setApprovedAt(null);
                        setSave({ status: "idle" });
                      }}
                      className="button-secondary min-h-10 px-4 text-sm"
                    >
                      Edit again
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button type="button" onClick={approve} disabled={!canApprove} className="button-primary">
                      Approve diagram
                    </button>
                    <span className="text-sm font-medium text-[var(--muted)]" aria-live="polite">
                      {canApprove
                        ? "Ready to lock and unlock SVG, PNG & DXF exports."
                        : surveyHandoffPending
                          ? "Loading survey photos before approval…"
                          : `${blockerCount} item${blockerCount > 1 ? "s" : ""} remaining before approval`}
                    </span>
                  </div>
                  {!canApprove && (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--ink-soft)]" data-testid="blockers">
                      {block.errors.map((e, i) => (
                        <li key={"e" + i}>{e.message}</li>
                      ))}
                      {block.items.map((it) => (
                        <li key={it.key}>
                          <b>{it.label}:</b> {it.level === "missing" ? "enter a value" : "confirm or edit"}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            {/* Review Checklist, Checks, and AI Diff */}
            <div className={`space-y-5 ${mobileTab === "review" ? "block" : "hidden md:block"}`}>
              <ReviewPanel
                items={items}
                locked={locked}
                onConfirm={(key) => setForm((f) => confirmField(f, key))}
              />

              <div className="workspace-card">
                <h2>Geometry &amp; sanity checks</h2>
                {issues.length === 0 ? (
                  <p className="mt-1 text-sm font-semibold text-[var(--forest)]">All geometry checks pass</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {issues.map((i, idx) => (
                      <li key={idx} className={SEV_STYLE[i.severity]}>
                        <span className="mr-2 text-sm font-bold uppercase">{i.severity}</span>
                        {i.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {aiDraft && (
                <div className="workspace-card">
                  <h2>Changes from AI draft</h2>
                  <p className="mb-3 text-sm text-[var(--muted)]">
                    Corrections are logged alongside the approved record for quality tracking.
                  </p>
                  {corrections.length === 0 ? (
                    <p className="text-sm text-[var(--muted)]" data-testid="no-corrections">
                      No changes yet.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-sm" data-testid="corrections">
                      {corrections.map((c) => (
                        <li key={c.field} className="rounded-lg bg-[var(--paper-tint)] px-3 py-1.5">
                          <span className="font-semibold">{c.label}:</span>{" "}
                          <span className="text-[var(--danger)] line-through">{c.aiValue}</span>{" "}
                          <span aria-hidden="true">→</span>{" "}
                          <span className="font-semibold text-[var(--forest)]">{c.correctedValue}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
