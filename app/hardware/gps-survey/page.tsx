"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GpsTracker, { type WaypointReading } from "./GpsTracker";
import CompassWidget from "./CompassWidget";
import CameraCapture from "./CameraCapture";
import { PHOTO_CORNER_LABELS } from "@/src/lib/compass";
import { saveSurveyHandoff } from "@/src/lib/surveyHandoff";

type CapturedPhoto = { id: string; dataUrl: string; name: string; sizeKb: number; timestamp: number; corner?: string };

type SideResult = {
  north: number;
  south: number;
  east: number;
  west: number;
};

type ApiResult = {
  ok: boolean;
  unit: string;
  sides: SideResult;
  details: {
    from: string;
    to: string;
    metres: number;
    value: number;
    unit: string;
    bearing: number;
    cardinal: string;
  }[];
  meta: {
    waypointCount: number;
    avgAccuracyMetres: number | null;
    perimeterMetres: number;
    centroid: { lat: number; lng: number };
  };
  queryString: string;
  message?: string;
};

type CalcState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; result: ApiResult }
  | { status: "error"; message: string };

export default function GpsSurveyPage() {
  const router = useRouter();
  const [waypoints, setWaypoints] = useState<WaypointReading[]>([]);
  const [unit, setUnit] = useState<"m" | "ft">("m");
  const [calc, setCalc] = useState<CalcState>({ status: "idle" });
  const [activeTab, setActiveTab] = useState<"gps" | "compass" | "camera">("gps");
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [photoCornerLabel, setPhotoCornerLabel] = useState<string>(PHOTO_CORNER_LABELS[0]);
  const [northDirectionDeg, setNorthDirectionDeg] = useState<number | null>(null);
  const [openingStudio, setOpeningStudio] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const addWaypoint = (wp: WaypointReading) => {
    setWaypoints((prev) => {
      if (prev.length >= 4) return prev; // max 4 corners
      return [...prev, wp];
    });
    setCalc({ status: "idle" }); // reset if more points are added
  };

  const removeLastWaypoint = () => {
    setWaypoints((prev) => prev.slice(0, -1));
    setCalc({ status: "idle" });
  };

  const clearAll = () => {
    setWaypoints([]);
    setCalc({ status: "idle" });
  };

  const loadDemoWalk = () => {
    const base = Date.now();
    // Realistic ~18m x 12m (approx 60ft x 40ft) residential plot
    setWaypoints([
      { lat: 13.01865, lng: 77.72190, accuracy: 4, altitude: 920, timestamp: base, label: "Start / NW corner" },
      { lat: 13.01865, lng: 77.72207, accuracy: 4, altitude: 920, timestamp: base + 1, label: "NE corner" },
      { lat: 13.01854, lng: 77.72207, accuracy: 5, altitude: 920, timestamp: base + 2, label: "SE corner" },
      { lat: 13.01854, lng: 77.72190, accuracy: 4, altitude: 920, timestamp: base + 3, label: "SW corner" },
    ]);
    setCalc({ status: "idle" });
  };

  const computeSides = async () => {
    if (waypoints.length < 2) return;
    setCalc({ status: "loading" });
    try {
      const res = await fetch("/api/hardware/gps-to-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          waypoints: waypoints.map((wp) => ({
            lat: wp.lat,
            lng: wp.lng,
            accuracy: wp.accuracy,
            label: wp.label,
          })),
          unit,
        }),
      });
      const data: ApiResult = await res.json();
      if (!res.ok || !data.ok) {
        setCalc({ status: "error", message: data.message ?? "Calculation failed." });
        return;
      }
      setCalc({ status: "done", result: data });
    } catch (e) {
      setCalc({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  const openStudio = async (queryString: string) => {
    setOpeningStudio(true);
    setHandoffError(null);
    try {
      const params = new URLSearchParams(queryString);
      if (northDirectionDeg !== null) params.set("northDirection", String(northDirectionDeg));
      if (photos.length > 0) {
        const handoffId = await saveSurveyHandoff(photos.map((photo) => ({
          id: photo.id,
          dataUrl: photo.dataUrl,
          name: photo.name,
          label: photo.corner ?? "Site photo",
        })));
        params.set("surveyHandoff", handoffId);
      }
      router.push(`/create?${params.toString()}`);
    } catch (error) {
      setOpeningStudio(false);
      setHandoffError(error instanceof Error ? error.message : "Could not prepare survey details for Plot Studio.");
    }
  };

  const tabs = [
    { id: "gps" as const, label: "GPS Tracker" },
    { id: "compass" as const, label: "Compass" },
    { id: "camera" as const, label: "Site Photos" },
  ];

  return (
    <main className="page-surface hardware-page">
      <div className="page-container">

        {/* Header */}
        <div className="mb-8">
          <p className="eyebrow mb-2">Survey &amp; Field Tools · Field Survey</p>
          <h1 className="page-heading">GPS Boundary Survey</h1>
          <p className="page-intro">
            Walk your plot boundary on-site. Mark each corner with your phone&apos;s GPS,
            capture photos, record compass bearings — then auto-fill the diagram studio.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            <Link href="/hardware" className="text-link text-sm">
              ← Survey &amp; Field Tools
            </Link>
            <span className="text-[var(--muted)] text-sm">·</span>
            <Link href="/create" className="text-link text-sm">
              Plot Studio ↗
            </Link>
          </div>
        </div>

        {/* How it works */}
        <div className="notice mb-6 text-sm space-y-1">
          <p className="font-semibold text-[var(--ink)]">How to use</p>
          <ol className="list-decimal list-inside space-y-1 text-[var(--ink-soft)]">
            <li>Tap <strong>Start GPS</strong> and allow location access.</li>
            <li>Walk to each corner of the plot — wait for accuracy under 15 m.</li>
            <li>Tap <strong>Mark Corner</strong> at each of the 4 corners.</li>
            <li>Optionally capture photos and compass bearings for each side.</li>
            <li>Tap <strong>Calculate Sides</strong> → then <strong>Open in Studio</strong>.</li>
          </ol>
        </div>

        {/* Unit selector */}
        <div className="flex items-center gap-3 mb-5">
          <span className="text-sm font-semibold text-[var(--ink)]">Length unit:</span>
          <div className="segment">
            {(["m", "ft"] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => {
                  setUnit(u);
                  setCalc({ status: "idle" });
                }}
                className="segment-button"
              >
                {u === "m" ? "Metres" : "Feet"}
              </button>
            ))}
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-2 mb-5 flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={[
                "chip",
                activeTab === tab.id
                  ? "bg-[var(--forest)] text-[#f7f4ee] border-[var(--forest)]"
                  : "",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab panels */}
        <div className="space-y-5">
          {activeTab === "gps" && (
            <section className="workspace-card">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2>1. Mark plot corners</h2>
                <button
                  type="button"
                  onClick={loadDemoWalk}
                  className="chip chip-warn"
                >
                  Load Demo Walk (4 corners)
                </button>
              </div>
              <GpsTracker onWaypointAdded={addWaypoint} waypoints={waypoints} />

              {waypoints.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={removeLastWaypoint}
                    className="button-secondary text-sm min-h-9 px-4"
                  >
                    ↩ Undo last corner
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="button-secondary text-sm min-h-9 px-4"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </section>
          )}

          {activeTab === "compass" && (
            <section className="workspace-card">
              <h2 className="mb-4">2. Compass & boundary bearing</h2>
              <CompassWidget onCaptureNorthDirection={setNorthDirectionDeg} />
              <p className="mt-3 text-sm text-[var(--muted)]">
                Align your phone&apos;s top edge with the top edge you want in the Plot Studio diagram, then choose
                <strong> Use this alignment in Plot Studio</strong>. The north arrow angle will be calculated and sent with your measurements.
              </p>
              {northDirectionDeg !== null && (
                <p className="mt-2 text-sm font-semibold text-[var(--forest)]" role="status">
                  North direction captured: {northDirectionDeg}° · will be sent to Plot Studio.
                </p>
              )}
            </section>
          )}

          {activeTab === "camera" && (
            <section className="workspace-card">
              <h2 className="mb-4">3. Site photos</h2>
              <CameraCapture photos={photos} setPhotos={setPhotos} currentCornerLabel={photoCornerLabel} setCurrentCornerLabel={setPhotoCornerLabel} />
            </section>
          )}
        </div>

        {/* Calculate */}
        <div className="mt-8 workspace-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2>4. Calculate side lengths</h2>
              <p className="text-sm text-[var(--muted)] mt-1">
                {waypoints.length < 2
                  ? `Mark at least 2 corners to calculate. (${waypoints.length}/4 marked)`
                  : `${waypoints.length} corner${waypoints.length > 1 ? "s" : ""} marked — ready to calculate.`}
              </p>
            </div>
            <button
              type="button"
              onClick={computeSides}
              disabled={waypoints.length < 2 || calc.status === "loading"}
              className="button-primary"
            >
              {calc.status === "loading" ? "Calculating…" : "Calculate Sides"}
            </button>
          </div>

          {calc.status === "error" && (
            <p className="notice notice-danger text-sm">{calc.message}</p>
          )}

          {calc.status === "done" && (
            <div className="space-y-4">
              {calc.result.meta.perimeterMetres < 0.5 && (
                <div className="notice notice-warn text-sm">
                  <strong>All marked corners have the same GPS coordinates.</strong>{" "}
                  If you&apos;re testing indoors on a laptop (note the ±{calc.result.meta.avgAccuracyMetres ?? "—"} m Wi-Fi accuracy),
                  all 4 taps recorded your desk location, so the distance is 0 m.
                  Click <strong>Load Demo Walk (4 corners)</strong> above or change coordinates in Chrome DevTools → Sensors.
                </div>
              )}

              {/* Side lengths grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(["north", "south", "east", "west"] as const).map((dir) => (
                  <div
                    key={dir}
                    className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] px-3 py-2.5 text-center"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] capitalize mb-1">
                      {dir}
                    </p>
                    <p className="text-lg font-bold tabular-nums text-[var(--ink)]">
                      {calc.result.sides[dir] > 0 ? calc.result.sides[dir] : "—"}
                    </p>
                    <p className="text-xs text-[var(--muted)]">{calc.result.unit}</p>
                  </div>
                ))}
              </div>

              {/* Detailed segments */}
              <div className="space-y-1.5">
                {calc.result.details.map((d, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-[var(--ink)]">
                      {d.from} → {d.to}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--ink-soft)]">
                      {d.value} {d.unit} · {Math.round(d.bearing)}° ({d.cardinal})
                    </span>
                  </div>
                ))}
              </div>

              {/* Meta */}
              <div className="text-sm text-[var(--muted)] space-y-0.5">
                <p>Perimeter: <strong>{calc.result.meta.perimeterMetres} m</strong></p>
                {calc.result.meta.avgAccuracyMetres !== null && (
                  <p>Average GPS accuracy: <strong>±{calc.result.meta.avgAccuracyMetres} m</strong></p>
                )}
                <p>
                  Plot centroid: <span className="font-mono">{calc.result.meta.centroid.lat}, {calc.result.meta.centroid.lng}</span>
                </p>
              </div>

              {/* CTA */}
              <div className="pt-2 border-t border-[var(--line)]">
                <p className="text-sm text-[var(--muted)] mb-3">
                  Open the diagram studio — GPS measurements will be pre-filled automatically.
                </p>
                {handoffError && <p className="notice notice-danger text-sm" role="alert">{handoffError}</p>}
                <button type="button" onClick={() => void openStudio(calc.result.queryString)} disabled={openingStudio} className="button-primary inline-flex">
                  {openingStudio ? "Preparing survey…" : `Open in Plot Studio${photos.length ? ` with ${photos.length} photo${photos.length === 1 ? "" : "s"}` : ""} →`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Privacy note */}
        <p className="mt-6 text-xs text-[var(--muted)] text-center">
          GPS coordinates are used only to calculate side lengths and are never stored on our servers.
          Labeled photos stay on this device until you send them to Plot Studio and save the plot.
        </p>

      </div>
    </main>
  );
}
