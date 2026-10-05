"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { styleV1 } from "../../src/design/styleV1";
import { renderPlot, type RenderMode } from "../../src/lib/render/renderPlot";
import { validatePlot, hasErrors, type Severity } from "../../src/lib/validate";
import {
  DEFAULT_FORM, EMPTY_FORM, PRESETS, DIRS, formToPlot, type FormState,
} from "../../src/lib/form";
import { downloadSvg, downloadPng, safeName } from "../../src/lib/download";

const INPUT = "w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900";
const SEV_STYLE: Record<Severity, string> = {
  error: "border-red-300 bg-red-50 text-red-800",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-gray-200 bg-gray-50 text-gray-600",
};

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

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const setRoad = (d: (typeof DIRS)[number], patch: Partial<FormState["roads"]["north"]>) =>
    setForm((f) => ({ ...f, roads: { ...f.roads, [d]: { ...f.roads[d], ...patch } } }));
  const setAdj = (d: (typeof DIRS)[number], value: string) =>
    setForm((f) => ({ ...f, adjacent: { ...f.adjacent, [d]: value } }));

  const plot = useMemo(() => formToPlot(form), [form]);
  const svg = useMemo(() => renderPlot(plot, { mode }), [plot, mode]);
  const issues = useMemo(() => validatePlot(plot), [plot]);
  const blocked = hasErrors(issues);

  const { w, h } = styleV1.canvas[mode];
  const baseName = `plot-${safeName(form.plotNumber || "draft")}-${mode}`;
  const three = form.shape === "three";

  const lengthFields: { key: "north" | "south" | "east" | "west"; label: string }[] = three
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

  return (
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <style>{`.plotbox svg{width:100%;height:auto;display:block}`}</style>

      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Create plot diagram</h1>
          <Link href="/" className="text-sm text-gray-500 underline">Home</Link>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-500">Examples:</span>
          {PRESETS.map((p) => (
            <button key={p.label} onClick={() => setForm(p.form)}
              className="rounded-full border border-gray-300 bg-white px-3 py-1 text-sm hover:bg-gray-100">
              {p.label}
            </button>
          ))}
          <button onClick={() => setForm(EMPTY_FORM)}
            className="rounded-full border border-gray-300 bg-white px-3 py-1 text-sm text-gray-500 hover:bg-gray-100">
            Clear all
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* ---------------- FORM ---------------- */}
          <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Shape">
                <select className={INPUT} value={form.shape}
                  onChange={(e) => set("shape", e.target.value as FormState["shape"])}>
                  <option value="four">Four sides</option>
                  <option value="three">Triangle (three sides)</option>
                </select>
              </Field>
              <Field label="Length unit">
                <select className={INPUT} value={form.lengthUnit}
                  onChange={(e) => set("lengthUnit", e.target.value as FormState["lengthUnit"])}>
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
              <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                {lengthFields.map((f) => (
                  <div key={f.key} className="space-y-1.5">
                    <Field label={f.label}>
                      <input className={INPUT} inputMode="decimal" placeholder="e.g. 60"
                        value={form[f.key]} onChange={(e) => set(f.key, e.target.value)} />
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
                  value={form.area} onChange={(e) => set("area", e.target.value)} />
              </Field>
              <Field label="Area unit">
                <select className={INPUT} value={form.areaUnit}
                  onChange={(e) => set("areaUnit", e.target.value as FormState["areaUnit"])}>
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

            <div className="grid grid-cols-2 gap-3">
              <Field label="Facing">
                <select className={INPUT} value={form.facing}
                  onChange={(e) => set("facing", e.target.value as FormState["facing"])}>
                  <option value="">Not specified</option>
                  <option value="north">North</option>
                  <option value="south">South</option>
                  <option value="east">East</option>
                  <option value="west">West</option>
                </select>
              </Field>
              <Field label="Zone">
                <select className={INPUT} value={form.zone}
                  onChange={(e) => set("zone", e.target.value as FormState["zone"])}>
                  {Object.entries(styleV1.zones).map(([key, z]) => (
                    <option key={key} value={key}>{z.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Plot number">
                <input className={INPUT} value={form.plotNumber} onChange={(e) => set("plotNumber", e.target.value)} />
              </Field>
              <Field label="Survey number">
                <input className={INPUT} value={form.surveyNumber} onChange={(e) => set("surveyNumber", e.target.value)} />
              </Field>
            </div>
            <p className="text-xs text-gray-500">
              Only the zone you choose is used. If it is not known, leave it as ZONE UNVERIFIED. Never guess it.
            </p>
          </section>

          {/* ---------------- PREVIEW ---------------- */}
          <section className="space-y-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex overflow-hidden rounded-lg border border-gray-300">
                  {(["thumbnail", "detailed"] as const).map((m) => (
                    <button key={m} onClick={() => setMode(m)}
                      className={"px-3 py-1.5 text-sm capitalize " +
                        (mode === m ? "bg-gray-900 text-white" : "bg-white text-gray-700 hover:bg-gray-100")}>
                      {m}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button disabled={blocked} onClick={() => downloadSvg(svg, baseName + ".svg")}
                    title={blocked ? "Fix the errors first" : "Download SVG"}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
                    Download SVG
                  </button>
                  <button disabled={blocked} onClick={() => downloadPng(svg, w, h, baseName + ".png")}
                    title={blocked ? "Fix the errors first" : "Download PNG"}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
                    Download PNG
                  </button>
                </div>
              </div>
              <p className="mb-2 text-xs text-gray-500">
                {mode === "thumbnail"
                  ? "Thumbnail: the simple card used on listings. Key dimensions only."
                  : "Detailed: the full diagram for the listing page. Every dimension, corner letters, neighbours and plot details."}
              </p>
              <div className="plotbox overflow-hidden rounded border border-gray-200"
                dangerouslySetInnerHTML={{ __html: svg }} />
            </div>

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
          </section>
        </div>
      </div>
    </main>
  );
}