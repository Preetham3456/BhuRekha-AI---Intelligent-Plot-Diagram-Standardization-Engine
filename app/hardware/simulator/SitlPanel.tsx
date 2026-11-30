"use client";

import { useCallback, useEffect, useState } from "react";
import type { MavlinkPacket } from "../../api/hardware/mavlink-ingest/route";
import { useHardwareSession } from "./useHardwareSession";

const FLIGHT_PATH = [
  { lat: 13.01865, lng: 77.72190, heading: 90, waypointIndex: 1 },
  { lat: 13.01865, lng: 77.72198, heading: 90, waypointIndex: 2 },
  { lat: 13.01865, lng: 77.72207, heading: 180, waypointIndex: 3 },
  { lat: 13.01859, lng: 77.72207, heading: 180, waypointIndex: 4 },
  { lat: 13.01854, lng: 77.72207, heading: 270, waypointIndex: 5 },
  { lat: 13.01854, lng: 77.72198, heading: 270, waypointIndex: 6 },
  { lat: 13.01854, lng: 77.72190, heading: 0, waypointIndex: 7 },
  { lat: 13.01865, lng: 77.72190, heading: 0, waypointIndex: 8 },
];

export default function SitlPanel() {
  const sessionId = useHardwareSession();
  const [latest, setLatest] = useState<MavlinkPacket | null>(null);
  const [trail, setTrail] = useState<MavlinkPacket[]>([]);
  const [simulating, setSimulating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!sessionId) return;
    try {
      const res = await fetch(`/api/hardware/mavlink-ingest?sessionId=${encodeURIComponent(sessionId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setLatest(data.latest ?? null);
      if (Array.isArray(data.trail)) setTrail(data.trail);
    } catch {
      // Ignore transient poll errors
    }
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/hardware/mavlink-ingest?sessionId=${encodeURIComponent(sessionId)}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;
        setLatest(data.latest ?? null);
        if (Array.isArray(data.trail)) setTrail(data.trail);
      } catch {
        // Ignore transient poll errors
      }
    };
    void poll();
    const id = setInterval(() => void poll(), 1500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [sessionId]);

  const simulateFlight = async () => {
    setSimulating(true);
    setActionError(null);
    try {
      for (let i = 0; i < FLIGHT_PATH.length; i++) {
        const pt = FLIGHT_PATH[i];
        const response = await fetch("/api/hardware/mavlink-ingest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
            sessionId,
            lat: pt.lat,
            lng: pt.lng,
            alt: 955,
            relativeAlt: 35,
            heading: pt.heading,
            groundspeed: 5.4,
            batteryPct: 94 - i,
            mode: "AUTO",
            waypointIndex: pt.waypointIndex,
            source: "ardupilot-sitl",
          }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.message ?? "The simulated flight could not be sent.");
        }
        await refresh();
        await new Promise((r) => setTimeout(r, 220));
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The simulated flight could not be sent.");
    } finally {
      setSimulating(false);
    }
  };

  const clearTrail = async () => {
    setActionError(null);
    try {
      if (!sessionId) throw new Error("The hardware session is still initializing.");
      const response = await fetch(`/api/hardware/mavlink-ingest?sessionId=${encodeURIComponent(sessionId)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not clear the telemetry trail.");
      setLatest(null);
      setTrail([]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not clear the telemetry trail.");
    }
  };

  // Project trail coordinates into 300x200 SVG box
  const svgPoints = (() => {
    if (trail.length === 0) return [];
    const lats = trail.map((p) => p.lat);
    const lngs = trail.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.0001);
    const spanLng = Math.max(maxLng - minLng, 0.0001);
    return trail.map((p) => ({
      x: 30 + ((p.lng - minLng) / spanLng) * 240,
      y: 170 - ((p.lat - minLat) / spanLat) * 140,
    }));
  })();

  return (
    <div className="space-y-5">
      <section className="workspace-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>ArduPilot SITL Drone Survey</h2>
            <p className="text-sm text-[var(--muted)] mt-1">
              Streams MAVLink <code className="font-mono text-xs">GLOBAL_POSITION_INT</code> telemetry to{" "}
              <code className="font-mono text-xs">/api/hardware/mavlink-ingest</code>.
            </p>
            <p className="text-xs text-[var(--muted)] mt-1">Hardware session: <code className="font-mono">{sessionId ?? "Preparing…"}</code></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void simulateFlight()}
              disabled={simulating || !sessionId}
              className="button-primary min-h-9 px-4 text-sm"
            >
              {simulating ? "Flying…" : "Simulate SITL Survey Flight"}
            </button>
            {trail.length > 0 && (
              <button
                type="button"
                onClick={() => void clearTrail()}
                className="button-secondary min-h-9 px-3 text-sm"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {actionError && <p className="notice notice-danger text-sm" role="alert">{actionError}</p>}

        {/* HUD Metrics */}
        {latest ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-sm">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Flight Mode</p>
              <p className="mt-1 font-mono font-bold text-[var(--forest)]">{latest.mode}</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Rel Altitude</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">{latest.relativeAlt} m AGL</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Heading</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">{latest.heading}°</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Groundspeed</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">{latest.groundspeed} m/s</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Battery</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">{latest.batteryPct}%</p>
            </div>
          </div>
        ) : (
          <p className="notice text-sm">
            No MAVLink packets received yet. Click <strong>Simulate SITL Survey Flight</strong> or run{" "}
            <code className="font-mono text-xs">python scripts/mavlink-bridge.py</code>.
          </p>
        )}

        {/* Flight Trail SVG */}
        {svgPoints.length > 0 && (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-4">
            <p className="text-xs font-mono text-[var(--muted)] mb-2">
              LIVE MAVLINK FLIGHT TRAIL ({trail.length} waypoints)
            </p>
            <svg viewBox="0 0 300 200" className="w-full max-h-60" role="img" aria-label="Drone flight trail">
              <polyline
                fill="rgba(22, 58, 46, 0.25)"
                stroke="var(--forest)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={svgPoints.map((p) => `${p.x},${p.y}`).join(" ")}
              />
              {svgPoints.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r={idx === svgPoints.length - 1 ? 5 : 3}
                  fill={idx === svgPoints.length - 1 ? "var(--copper)" : "var(--forest)"}
                />
              ))}
            </svg>
          </div>
        )}
      </section>

      <section className="workspace-card space-y-2">
        <h3>Connect Real ArduPilot SITL</h3>
        <pre className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3 text-xs text-[var(--ink-soft)] font-mono">
{`# Terminal 1: Start ArduCopter SITL
sim_vehicle.py -v ArduCopter --console --map

# Terminal 2: Forward MAVLink UDP -> BhuRekha AI
pip install pymavlink requests
# Set BHUREKHA_SESSION_ID to the session shown above
python scripts/mavlink-bridge.py`}
        </pre>
      </section>
    </div>
  );
}
