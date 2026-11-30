"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type WaypointReading = {
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  timestamp: number;
  label: string;
};

type GpsState =
  | { status: "idle" }
  | { status: "requesting" }
  | { status: "watching"; accuracy: number; lat: number; lng: number; altitude: number | null }
  | { status: "error"; message: string }
  | { status: "unsupported" };

type Props = {
  onWaypointAdded: (wp: WaypointReading) => void;
  waypoints: WaypointReading[];
};

const CORNER_LABELS = ["Start / NW corner", "NE corner", "SE corner", "SW corner"];

export default function GpsTracker({ onWaypointAdded, waypoints }: Props) {
  const [gps, setGps] = useState<GpsState>({ status: "idle" });
  const watchIdRef = useRef<number | null>(null);

  const startWatch = useCallback(() => {
    if (!navigator.geolocation) {
      setGps({ status: "unsupported" });
      return;
    }
    setGps({ status: "requesting" });
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGps({
          status: "watching",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          altitude: pos.coords.altitude,
        });
      },
      (err) => {
        setGps({ status: "error", message: err.message });
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
  }, []);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGps({ status: "idle" });
  }, []);

  // Auto-cleanup on unmount
  useEffect(() => () => stopWatch(), [stopWatch]);

  const markCorner = () => {
    if (gps.status !== "watching") return;
    const label = CORNER_LABELS[waypoints.length] ?? `Corner ${waypoints.length + 1}`;
    onWaypointAdded({
      lat: gps.lat,
      lng: gps.lng,
      accuracy: gps.accuracy,
      altitude: gps.altitude,
      timestamp: Date.now(),
      label,
    });
  };

  const accuracyColor =
    gps.status === "watching"
      ? gps.accuracy <= 5
        ? "text-[var(--forest)]"
        : gps.accuracy <= 15
          ? "text-[var(--warning)]"
          : "text-[var(--danger)]"
      : "text-[var(--muted)]";

  const accuracyLabel =
    gps.status === "watching"
      ? gps.accuracy <= 5
        ? "Excellent"
        : gps.accuracy <= 15
          ? "Good"
          : "Poor — wait for better signal"
      : "—";

  return (
    <div className="space-y-4">
      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 rounded-full ${gps.status === "watching" ? "bg-[var(--forest)]" : "bg-[var(--line-strong)]"}`}
          />
          <span className="text-sm font-semibold text-[var(--ink)]">
            {gps.status === "idle" && "GPS off"}
            {gps.status === "requesting" && "Requesting permission…"}
            {gps.status === "watching" && "GPS active"}
            {gps.status === "error" && "GPS error"}
            {gps.status === "unsupported" && "GPS not supported"}
          </span>
        </div>

        {gps.status === "idle" || gps.status === "error" || gps.status === "unsupported" ? (
          <button
            type="button"
            onClick={startWatch}
            disabled={gps.status === "unsupported"}
            className="button-primary min-h-9 px-4 text-sm"
          >
            Start GPS
          </button>
        ) : (
          <button
            type="button"
            onClick={stopWatch}
            className="button-secondary min-h-9 px-4 text-sm"
          >
            Stop GPS
          </button>
        )}
      </div>

      {/* Error */}
      {gps.status === "error" && (
        <p className="notice notice-danger text-sm">{gps.message}</p>
      )}
      {gps.status === "unsupported" && (
        <p className="notice notice-warn text-sm">
          Your browser doesn&apos;t support GPS. Try Chrome on Android or Safari on iOS.
        </p>
      )}

      {/* Live reading */}
      {gps.status === "watching" && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-[var(--muted)] text-xs font-semibold uppercase tracking-wider mb-0.5">Latitude</p>
              <p className="font-mono font-semibold tabular-nums">{gps.lat.toFixed(6)}°</p>
            </div>
            <div>
              <p className="text-[var(--muted)] text-xs font-semibold uppercase tracking-wider mb-0.5">Longitude</p>
              <p className="font-mono font-semibold tabular-nums">{gps.lng.toFixed(6)}°</p>
            </div>
            <div>
              <p className="text-[var(--muted)] text-xs font-semibold uppercase tracking-wider mb-0.5">Accuracy</p>
              <p className={`font-mono font-semibold tabular-nums ${accuracyColor}`}>
                ±{gps.accuracy} m — {accuracyLabel}
              </p>
            </div>
            {gps.altitude !== null && (
              <div>
                <p className="text-[var(--muted)] text-xs font-semibold uppercase tracking-wider mb-0.5">Altitude</p>
                <p className="font-mono font-semibold tabular-nums">{Math.round(gps.altitude)} m</p>
              </div>
            )}
          </div>

          {/* Mark corner button */}
          <button
            type="button"
            onClick={markCorner}
            disabled={waypoints.length >= 4}
            className="button-primary w-full text-sm"
          >
            {waypoints.length >= 4
              ? "All 4 corners marked ✓"
              : `Mark Corner ${waypoints.length + 1} — ${CORNER_LABELS[waypoints.length] ?? ""}`}
          </button>
          {gps.accuracy > 15 && (
            <p className="text-xs text-[var(--muted)] text-center">
              Tip: Stand still and wait for accuracy below 15 m before marking each corner.
            </p>
          )}
        </div>
      )}

      {/* Marked waypoints */}
      {waypoints.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Marked corners ({waypoints.length}/4)
          </p>
          {waypoints.map((wp, i) => (
            <div
              key={wp.timestamp}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--forest)] text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span className="font-medium">{wp.label}</span>
              </div>
              <span className="font-mono text-xs text-[var(--muted)] tabular-nums">
                {wp.lat.toFixed(5)}, {wp.lng.toFixed(5)}
                {" "}±{wp.accuracy}m
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
