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

type Dir = (typeof DIRS)[number];

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; id: string; version?: number; thumb?: string; renderError?: string | null }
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

const INPUT = "w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 disabled:bg-gray-100 disabled:text-gray-500";
const SEV_STYLE: Record<Severity, string> = {
  error: "border-red-300 bg-red-50 text-red-800",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-gray-200 bg-gray-50 text-gray-600",
};
const STATE_BADGE = {
  verified: "bg-green-100 text-green-800",
  needs_review: "bg-amber-100 text-amber-900",
  unverified: "bg-gray-200 text-gray-700",
} as const;
const STATE_TEXT = { verified: "Verified", needs_review: "Needs review", unverified: "Not verified" } as const;
const DEMO_TERRAIN = TerrainData.parse(terrainFixture);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</span>
      {children}
    </label>
  );
}

export default function CreatePage() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [mode, setMode] = useState<RenderMode>("thumbnail");
  const [demoTerrainEnabled, setDemoTerrainEnabled] = useState(false);
  const [view3d, setView3d] = useState(false);
  const [aiDraft, setAiDraft] = useState<FormState | null>(null); // the AI draft (real or simulated), kept to log corrections
  const [approvedAt, setApprovedAt] = useState<string | null>(null);
  const [source, setSource] = useState<{ url: string; name: string } | null>(null);
  const [save, setSave] = useState<SaveState>({ status: "idle" });
  const [plotId, setPlotId] = useState<string | null>(null); // set after the first save; re-approval adds a version to it

  // ---- real AI extraction ----
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [sourceType, setSourceType] = useState("rough_sketch");
  const [aiStatus, setAiStatus] = useState<AiStatus>({ status: "idle" });
  const [aiInfo, setAiInfo] = useState<AiInfo | null>(null);
  const [detectedParcels, setDetectedParcels] = useState<DetectedParcel[]>([]);
  const [subjectParcel, setSubjectParcel] = useState("");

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
  const canApprove = !locked && block.items.length === 0 && block.errors.length === 0;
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
        { key: "south", label: "Base (south side)" },
        { key: "east", label: "Right side (east)" },
        { key: "west", label: "Left side (west)" },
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
      setSave({
        status: "saved",
        id: data.id,
        version: data.version,
        thumb: data.render?.thumbnailPng,
        renderError: data.renderError,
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
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Create plot diagram</h1>
          <div className="flex gap-4 text-sm text-gray-500 underline">
            <Link href="/plots">Saved plots</Link>
            <Link href="/">Home</Link>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-500">Examples:</span>
          {PRESETS.filter((p) => !p.ai).map((p) => (
            <button key={p.label} onClick={() => loadPreset(p)}
              className="rounded-full border border-gray-300 bg-white px-3 py-1 text-sm hover:bg-gray-100">
              {p.label}
            </button>
          ))}
          {PRESETS.filter((p) => p.ai).map((p) => (
            <button key={p.label} onClick={() => loadPreset(p)}
              title="A simulated AI result with some uncertain values, to practise the review step"
              className="rounded-full border border-amber-400 bg-amber-50 px-3 py-1 text-sm hover:bg-amber-100">
              {p.label} (simulated)
            </button>
          ))}
          <button type="button" onClick={loadTerrainDemo}
            className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900 hover:bg-emerald-100">
            3D terrain demo
          </button>
          <button onClick={clearAll}
            className="rounded-full border border-gray-300 bg-white px-3 py-1 text-sm text-gray-500 hover:bg-gray-100">
            Clear all
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* ---------------- FORM ---------------- */}
          <section className="rounded-xl border border-gray-200 bg-white p-4">
            <fieldset disabled={locked} className="min-w-0 space-y-5">
              {locked && (
                <p className="rounded border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
                  This diagram is approved and locked. Use &quot;Edit again&quot; to change it.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Shape">
                  <select className={INPUT} value={form.shape}
                    onChange={(e) => setForm((f) => setShape(f, e.target.value as FormState["shape"]))}>
                    <option value="four">Four sides</option>
                    <option value="three">Triangle (three sides)</option>
                  </select>
                </Field>
                <Field label="Length unit">
                  <select className={INPUT} value={form.lengthUnit}
                    onChange={(e) => setForm((f) => ({ ...f, lengthUnit: e.target.value as FormState["lengthUnit"] }))}>
                    <option value="ft">Feet</option>
                    <option value="m">Metres</option>
                  </select>
                </Field>
              </div>

              <div>
                <h2 className="mb-1 text-sm font-bold">Sides</h2>
              <p className="mb-2 text-xs text-gray-500">
                  The neighbour box is optional and appears in the detailed view only. Fill it in only if the
                  document or lister states it, for example Plot 41 or Open land.
                </p>
                {adjusted && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span>Shape adjusted by dragging corners. Side lengths below are measured from the drawing.</span>
                    <button onClick={() => setForm((f) => resetShape(f))}
                      className="rounded border border-amber-400 bg-white px-2 py-1 font-semibold hover:bg-amber-100">
                      Reset shape
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                  {lengthFields.map((f) => (
                    <div key={f.key} className="space-y-1.5">
                      <Field label={f.label}>
                        <input className={INPUT} inputMode="decimal" placeholder="e.g. 60"
                          disabled={adjusted}
                          value={shownLength(f.key)}
                          onChange={(e) => change(sideKey(f.key), () => ({ [f.key]: e.target.value }))} />
                      </Field>
                      <input className={INPUT} placeholder="Neighbour (optional)"
                        value={form.adjacent[f.key]} onChange={(e) => setAdj(f.key, e.target.value)} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Area">
                  <input className={INPUT} inputMode="decimal" placeholder="e.g. 600"
                    value={form.area} onChange={(e) => change("area", () => ({ area: e.target.value }))} />
                </Field>
                <Field label="Area unit">
                  <select className={INPUT} value={form.areaUnit}
                    onChange={(e) => change("area", () => ({ areaUnit: e.target.value as FormState["areaUnit"] }))}>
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
                <div className="-mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-500" data-testid="measured-area">
                  <span>
                    {measured.quality === "exact" ? "Calculated from exact dimensions:" : "Estimated from representative geometry:"} <b>{measured.text} {AREA_WORD[form.areaUnit]}</b>.
                  </span>
                  {areaDiffers && (
                    <button type="button"
                      onClick={() => change("area", () => ({ area: measured.text }))}
                      className="rounded border border-gray-300 bg-white px-2 py-0.5 font-semibold text-gray-700 hover:bg-gray-100">
                      Use this area
                    </button>
                  )}
                </div>
              )}

              <div>
                <h2 className="mb-2 text-sm font-bold">Roads</h2>
                <div className="space-y-2">
                  {DIRS.map((d) => {
                    const disabled = three && d === "north";
                    return (
                      <div key={d} className="flex items-center gap-3">
                        <label className="flex w-28 items-center gap-2 text-sm capitalize">
                          <input type="checkbox" disabled={disabled} checked={form.roads[d].on && !disabled}
                            onChange={(e) => setRoad(d, { on: e.target.checked })} />
                          {d} road
                        </label>
                        <input className={INPUT + " max-w-32"} inputMode="decimal" placeholder="width"
                          disabled={disabled || !form.roads[d].on}
                          value={form.roads[d].width} onChange={(e) => setRoad(d, { width: e.target.value })} />
                        <span className="text-sm text-gray-500">{form.lengthUnit}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <section className="rounded-lg border border-blue-200 bg-blue-50/60 p-3" aria-label="Automatic plot analysis" data-testid="plot-analysis">
                <h2 className="text-sm font-bold text-blue-950">Automatic plot analysis</h2>
                <div className="mt-2 grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="font-semibold uppercase tracking-wide text-blue-800">Area</p>
                    {plotAnalysis.area
                      ? <p className="mt-1 font-semibold text-gray-900">{plotAnalysis.area.value} {AREA_WORD[plotAnalysis.area.unit]} <span className="font-normal text-gray-500">({plotAnalysis.area.quality === "exact" ? "exact dimensions" : "estimate"})</span></p>
                      : <p className="mt-1 text-gray-600">Add valid side measurements to calculate.</p>}
                  </div>
                  <div>
                    <p className="font-semibold uppercase tracking-wide text-blue-800">Road frontage</p>
                    {plotAnalysis.frontages.length > 0
                      ? <ul className="mt-1 space-y-0.5 text-gray-800">{plotAnalysis.frontages.map((frontage) => <li key={frontage.side} className="capitalize"><b>{frontage.side}:</b> {frontage.length} {frontage.unit}{frontage.roadWidth === null ? " · road width unknown" : ` · ${frontage.roadWidth} ${frontage.roadUnit} road`}</li>)}</ul>
                      : <p className="mt-1 text-gray-600">Mark road-facing sides to detect frontage.</p>}
                  </div>
                  <div>
                    <p className="font-semibold uppercase tracking-wide text-blue-800">Plot type</p>
                    <p className="mt-1 font-semibold text-gray-900">{plotAnalysis.plotType}</p>
                    <p className="mt-0.5 text-gray-500">Based on roads marked on adjoining sides.</p>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Facing">
                  <select className={INPUT} value={form.facing}
                    onChange={(e) => change("facing", () => ({ facing: e.target.value as FormState["facing"] }))}>
                    <option value="">Not specified</option>
                    <option value="north">North</option>
                    <option value="south">South</option>
                    <option value="east">East</option>
                    <option value="west">West</option>
                  </select>
                </Field>
                <Field label="Zone">
                  <select className={INPUT} value={form.zone}
                    onChange={(e) => change("zone", () => ({ zone: e.target.value as FormState["zone"] }))}>
                    {Object.entries(styleV2.zones).map(([key, z]) => (
                      <option key={key} value={key}>{z.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Plot number">
                  <input className={INPUT} value={form.plotNumber}
                    onChange={(e) => change("plot_number", () => ({ plotNumber: e.target.value }))} />
                </Field>
                <Field label="Survey number">
                  <input className={INPUT} value={form.surveyNumber}
                    onChange={(e) => change("survey_number", () => ({ surveyNumber: e.target.value }))} />
                </Field>
              </div>
              <p className="text-xs text-gray-500">
                Only the zone you choose is used. If it is not known, leave it as ZONE UNVERIFIED. Never guess it.
              </p>

              <div>
                <Field label="North direction on the drawing (degrees)">
                  <div className="flex items-center gap-3">
                    <input type="range" min={0} max={359} className="flex-1"
                      aria-label="North direction slider"
                      value={Number(form.northDeg) || 0}
                      onChange={(e) => setForm((f) => ({ ...f, northDeg: e.target.value }))} />
                    <input className={INPUT + " max-w-24"} inputMode="decimal" aria-label="North direction degrees"
                      value={form.northDeg}
                      onChange={(e) => setForm((f) => ({ ...f, northDeg: e.target.value }))} />
                  </div>
                </Field>
                <p className="mt-1 text-xs text-gray-500">
                  0 means north points up the page. Turn it if the sketch shows north rotated.
                </p>
              </div>
            </fieldset>
          </section>

          {/* ---------------- RIGHT SIDE ---------------- */}
          <section className="space-y-4">
            {/* read a sketch with the AI */}
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <h2 className="mb-1 text-sm font-bold">Read a sketch with AI (optional)</h2>
                <p className="mb-2 text-xs text-gray-500">
                The AI fills the form. Anything unclear is left empty and highlighted for you to check.
                Use fictional or anonymized sketches while testing.{" "}
                <Link href="/privacy" className="font-semibold underline">Read how uploaded documents are handled.</Link>
              </p>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload original image"
                  className="block text-sm"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setAiFile(file);
                    setAiStatus({ status: "idle" });
                    setDetectedParcels([]);
                    setSubjectParcel("");
                    setSource(file ? { url: URL.createObjectURL(file), name: file.name } : null);
                  }} />
                <select value={sourceType} onChange={(e) => {
                  setSourceType(e.target.value);
                  setAiStatus({ status: "idle" });
                  setDetectedParcels([]);
                  setSubjectParcel("");
                }}
                  className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm">
                  <option value="rough_sketch">Rough sketch</option>
                  <option value="sale_deed">Sale deed</option>
                  <option value="survey">Survey</option>
                </select>
                <button onClick={runAi} disabled={!aiFile || aiStatus.status === "reading" || aiStatus.status === "detecting"}
                  className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40">
                  {aiStatus.status === "detecting"
                    ? "Finding parcels..."
                    : aiStatus.status === "reading"
                      ? "Reading..."
                      : "Read with AI"}
                </button>
              </div>
              {aiStatus.status === "selecting" && (
                <div className="mb-2 space-y-2 rounded border border-amber-300 bg-amber-50 p-3 text-xs" data-testid="parcel-picker">
                  <p className="font-semibold text-amber-950">
                    {detectedParcels.length > 0
                      ? "Step 2: Select which parcel from this survey sketch to extract:"
                      : "No distinct parcel labels were detected. Enter a parcel number below or extract the main plot."}
                    {aiStatus.cached ? " (cached)" : ""}
                  </p>
                  {detectedParcels.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {detectedParcels.map((p) => (
                        <button key={p.label} type="button" onClick={() => void runExtract(p.label)}
                          className="rounded-full border border-amber-400 bg-white px-3 py-1 font-semibold text-gray-900 hover:bg-amber-100">
                          {p.label}{p.note ? ` (${p.note})` : ""}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input className={INPUT + " max-w-48"} placeholder="Or type parcel no. (e.g. 124/A)"
                      value={subjectParcel} onChange={(e) => setSubjectParcel(e.target.value)} />
                    <button type="button" disabled={!subjectParcel.trim()} onClick={() => void runExtract(subjectParcel)}
                      className="rounded bg-gray-900 px-2.5 py-1.5 font-semibold text-white hover:bg-gray-700 disabled:opacity-40">
                      Extract parcel
                    </button>
                    <button type="button" onClick={() => void runExtract()}
                      className="rounded border border-gray-300 bg-white px-2.5 py-1.5 text-gray-700 hover:bg-gray-100">
                      Extract main plot
                    </button>
                  </div>
                </div>
              )}
              {aiStatus.status === "done" && (
                <p className="mb-2 text-xs font-semibold text-green-800" data-testid="ai-done">
                  AI draft loaded{subjectParcel ? ` for parcel ${subjectParcel}` : ""}
                  {aiStatus.cached ? " (same image as before, no new AI request)" : ""}. Check every
                  highlighted field below, correct anything wrong, then approve.
                  {detectedParcels.length > 1 && (
                    <>
                      {" "}
                      <button type="button" onClick={() => setAiStatus({ status: "selecting", cached: false })}
                        className="underline">
                        Pick another parcel
                      </button>
                    </>
                  )}
                </p>
              )}
              {aiStatus.status === "error" && (
                <p className="mb-2 text-xs text-red-700" role="alert" data-testid="ai-error">
                  {aiStatus.message} You can still fill in the form by hand.
                </p>
              )}
              {source && (
                <div className="max-h-80 overflow-auto rounded border border-gray-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={source.url} alt={`Original document: ${source.name}`} className="w-full" />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="inline-flex overflow-hidden rounded-lg border border-gray-300">
                    {(["thumbnail", "detailed"] as const).map((m) => (
                      <button key={m} onClick={() => setMode(m)}
                        className={"px-3 py-1.5 text-sm capitalize " +
                          (mode === m ? "bg-gray-900 text-white" : "bg-white text-gray-700 hover:bg-gray-100")}>
                        {m}
                      </button>
                    ))}
                  </div>
                  <span data-testid="state-badge" className={"rounded-full px-2.5 py-1 text-xs font-semibold " + STATE_BADGE[state]}>
                    {STATE_TEXT[state]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {plot.terrain_data ? (
                    <div className="inline-flex overflow-hidden rounded-lg border border-emerald-300" aria-label="Plot view mode">
                      {(["2d", "3d"] as const).map((view) => <button key={view} type="button" onClick={() => setView3d(view === "3d")}
                        className={"px-3 py-1.5 text-sm font-semibold " + ((view === "3d") === view3d ? "bg-emerald-800 text-white" : "bg-white text-emerald-900 hover:bg-emerald-50")}>
                        {view.toUpperCase()}
                      </button>)}
                    </div>
                  ) : (
                    <span className="text-xs text-gray-500">2D view · add terrain data to enable 3D</span>
                  )}
                  <div className="flex flex-wrap items-start gap-2">
                  <button disabled={!locked} onClick={() => downloadSvg(svg, `${baseName}-${mode}.svg`)}
                    title={locked ? "Download SVG" : "Approve the diagram first"}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
                    Download SVG
                  </button>
                  <button disabled={!locked} onClick={() => downloadPng(svg, w, h, `${baseName}-${mode}.png`)}
                    title={locked ? "Download PNG" : "Approve the diagram first"}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
                    Download PNG
                  </button>
                  <DownloadDxfButton plot={plot} disabled={!locked} />
                  </div>
                </div>
              </div>
              <p className="mb-2 text-xs text-gray-500">
                {mode === "thumbnail"
                  ? "Thumbnail: the simple card used on listings. Key dimensions only."
                  : "Detailed: the full diagram for the listing page. Every dimension, corner letters, neighbours and plot details."}
                {!locked && " Drag the orange dots to reshape the plot."}
              </p>
              {view3d && plot.terrain_data
                ? <TerrainViewer plot={plot} />
                : <PlotPreview plot={plot} mode={mode} editable={!locked}
                    onVertices={(v) => setForm((f) => withVertices(f, v))} />}
              {plot.terrain_data?.source === "demo" && !locked && (
                <button type="button" className="mt-2 text-xs text-gray-500 underline" onClick={() => { setDemoTerrainEnabled(false); setView3d(false); }}>Remove demo terrain and return to 2D</button>
              )}
            </div>

            {/* approve bar */}
            <div className={"rounded-xl border p-4 " + (locked ? "border-green-300 bg-green-50" : "border-gray-200 bg-white")}>
              {locked ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-green-800">
                    {save.status === "error" ? "Approved here, but not saved" : "Approved and locked"}
                  </p>
                  <p className="text-xs text-green-800">
                    Approved {new Date(approvedAt!).toLocaleString()}. Downloads are now available.
                  </p>
                  {save.status === "saving" && <p className="text-xs text-gray-600" role="status" aria-live="polite">Saving to database...</p>}
                  {save.status === "saved" && (
                    <p className="text-xs font-semibold text-green-800" data-testid="save-ok">
                      Saved to database (id {save.id.slice(0, 8)}, version {save.version ?? 1}).
                    </p>
                  )}
                  {save.status === "saved" && save.thumb && (
                    <p className="text-xs text-green-800">
                      <a href={save.thumb} target="_blank" rel="noreferrer" className="underline">Open stored thumbnail</a>
                    </p>
                  )}
                  {save.status === "saved" && save.renderError && (
                    <p className="text-xs text-red-700" role="alert">
                      Data was saved, but its diagrams could not be generated. Use Re-render all plots on Saved plots and try again.
                    </p>
                  )}
                  {save.status === "error" && (
                    <div className="space-y-1" role="alert" data-testid="save-error">
                      <p className="text-xs text-red-700">
                        The diagram is approved, but it was not saved to Saved plots. {save.message}{" "}
                        <button onClick={() => void saveRecord(approvedAt!)} className="font-semibold underline">
                          Try again
                        </button>
                      </p>
                      <p className="text-xs text-gray-600">
                        Check that the Supabase project is active and its URL is correct. Download the approved JSON before leaving this page.
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button onClick={exportApproved}
                      className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-gray-700">
                      Download approved data (JSON)
                    </button>
                    {/* plotId is kept on purpose: the next approval becomes a new version of the same plot */}
                    <button onClick={() => { setApprovedAt(null); setSave({ status: "idle" }); }}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-100">
                      Edit again
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <button onClick={approve} disabled={!canApprove}
                      className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500">
                      Approve diagram
                    </button>
                    <span className="text-xs text-gray-500" aria-live="polite">
                      {canApprove ? "Everything checks out. Approving locks the data and unlocks downloads." : "Fix these before approving:"}
                    </span>
                  </div>
                  {!canApprove && (
                    <ul className="list-disc space-y-0.5 pl-5 text-xs text-gray-700" data-testid="blockers">
                      {block.errors.map((e, i) => <li key={"e" + i}>{e.message}</li>)}
                      {block.items.map((it) => (
                        <li key={it.key}>
                          {it.label}: {it.level === "missing" ? "enter a value" : "confirm it or correct it"}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <ReviewPanel items={items} locked={locked}
              onConfirm={(key) => setForm((f) => confirmField(f, key))} />

            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <h2 className="mb-2 text-sm font-bold">Checks</h2>
              {issues.length === 0 ? (
                <p className="text-sm font-semibold text-green-700">No issues found</p>
              ) : (
                <ul className="space-y-2">
                  {issues.map((i, idx) => (
                    <li key={idx} className={"rounded border px-3 py-2 text-sm " + SEV_STYLE[i.severity]}>
                      <span className="mr-2 text-xs font-bold uppercase">{i.severity}</span>
                      {i.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {aiDraft && (
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="mb-1 text-sm font-bold">Changes from the AI draft</h2>
                <p className="mb-2 text-xs text-gray-500">
                  Every correction is recorded. Later these become training and evaluation data.
                </p>
                {corrections.length === 0 ? (
                  <p className="text-sm text-gray-500" data-testid="no-corrections">No changes yet.</p>
                ) : (
                  <ul className="space-y-1 text-sm" data-testid="corrections">
                    {corrections.map((c) => (
                      <li key={c.field}>
                        <span className="font-semibold">{c.label}:</span>{" "}
                        <span className="text-red-700 line-through">{c.aiValue}</span>{" "}
                        <span aria-hidden>&rarr;</span>{" "}
                        <span className="font-semibold text-green-700">{c.correctedValue}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
