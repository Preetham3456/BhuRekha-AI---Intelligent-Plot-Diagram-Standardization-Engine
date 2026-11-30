"use client";

import { useEffect, useRef, useState } from "react";
import type { NmeaParsed } from "../../api/hardware/nmea-stream/route";
import { useHardwareSession } from "./useHardwareSession";

function nmeaChecksum(payload: string): string {
  let xor = 0;
  for (let i = 0; i < payload.length; i++) xor ^= payload.charCodeAt(i);
  return xor.toString(16).toUpperCase().padStart(2, "0");
}

function toNmeaCoord(dec: number, isLat: boolean): { val: string; hemi: string } {
  const abs = Math.abs(dec);
  const deg = Math.floor(abs);
  const min = (abs - deg) * 60;
  const degPad = String(deg).padStart(isLat ? 2 : 3, "0");
  const minPad = min.toFixed(4).padStart(7, "0");
  return { val: `${degPad}${minPad}`, hemi: isLat ? (dec >= 0 ? "N" : "S") : dec >= 0 ? "E" : "W" };
}

function makeGpgga(lat: number, lng: number, rtk: boolean): string {
  const now = new Date();
  const utc =
    String(now.getUTCHours()).padStart(2, "0") +
    String(now.getUTCMinutes()).padStart(2, "0") +
    String(now.getUTCSeconds()).padStart(2, "0");
  const la = toNmeaCoord(lat, true);
  const ln = toNmeaCoord(lng, false);
  const body = `GPGGA,${utc},${la.val},${la.hemi},${ln.val},${ln.hemi},${rtk ? 4 : 1},${rtk ? 14 : 7},${rtk ? "0.6" : "2.2"},920.4,M,-87.2,M,,`;
  return `$${body}*${nmeaChecksum(body)}`;
}

export default function NmeaReplayPanel() {
  const sessionId = useHardwareSession();
  const [entries, setEntries] = useState<NmeaParsed[]>([]);
  const [latest, setLatest] = useState<NmeaParsed | null>(null);
  const [rtkMode, setRtkMode] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const replayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepRef = useRef(0);

  // Connect to Server-Sent Events (SSE) stream
  useEffect(() => {
    if (!sessionId) return;
    const es = new EventSource(`/api/hardware/nmea-stream?stream=1&sessionId=${encodeURIComponent(sessionId)}`);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (Array.isArray(data.entries)) setEntries(data.entries);
        setLatest(data.latest ?? null);
        setStreamError(null);
      } catch {
        // Ignore malformed frame
      }
    };
    es.onerror = () => setStreamError("Live telemetry connection was interrupted. Reconnecting…");
    return () => es.close();
  }, [sessionId]);

  useEffect(() => {
    return () => {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
    };
  }, []);

  const toggleReplay = () => {
    setStreamError(null);
    if (replaying) {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
      replayTimerRef.current = null;
      setReplaying(false);
      return;
    }

    const corners = [
      { lat: 13.01865, lng: 77.72190 },
      { lat: 13.01865, lng: 77.72207 },
      { lat: 13.01854, lng: 77.72207 },
      { lat: 13.01854, lng: 77.72190 },
    ];

    setReplaying(true);
    replayTimerRef.current = setInterval(() => {
      const c = corners[stepRef.current % corners.length];
      stepRef.current += 1;
      const jitter = rtkMode ? 0.0000002 : 0.00005;
      const sentence = makeGpgga(
        c.lat + (Math.random() - 0.5) * jitter,
        c.lng + (Math.random() - 0.5) * jitter,
        rtkMode,
      );
      void fetch("/api/hardware/nmea-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence, sessionId }),
      }).then((response) => {
        if (!response.ok) throw new Error("The replay sentence was rejected.");
      }).catch((error: unknown) => {
        if (replayTimerRef.current) clearInterval(replayTimerRef.current);
        replayTimerRef.current = null;
        setReplaying(false);
        setStreamError(error instanceof Error ? error.message : "The GPS replay could not be sent.");
      });
    }, 900);
  };

  const switchRtkMode = (nextRtk: boolean) => {
    setRtkMode(nextRtk);
    if (replaying) {
      if (replayTimerRef.current) clearInterval(replayTimerRef.current);
      replayTimerRef.current = null;
      setReplaying(false);
    }
  };

  const clearLog = async () => {
    setStreamError(null);
    try {
      if (!sessionId) throw new Error("The hardware session is still initializing.");
      const response = await fetch(`/api/hardware/nmea-stream?sessionId=${encodeURIComponent(sessionId)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not clear the received NMEA log.");
      setEntries([]);
      setLatest(null);
    } catch (error) {
      setStreamError(error instanceof Error ? error.message : "Could not clear the received NMEA log.");
    }
  };

  return (
    <div className="space-y-5">
      <section className="workspace-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>NMEA 0183 Synthetic GPS Stream</h2>
            <p className="text-sm text-[var(--muted)] mt-1">
              Live SSE stream parsing <code className="font-mono text-xs">$GPGGA</code> /{" "}
              <code className="font-mono text-xs">$GPRMC</code> sentences with XOR checksum validation.
            </p>
            <p className="text-xs text-[var(--muted)] mt-1">Hardware session: <code className="font-mono">{sessionId ?? "Preparing…"}</code></p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="segment">
              <button
                type="button"
                aria-pressed={!rtkMode}
                onClick={() => switchRtkMode(false)}
                className="segment-button"
              >
                Standard GPS Drift
              </button>
              <button
                type="button"
                aria-pressed={rtkMode}
                onClick={() => switchRtkMode(true)}
                className="segment-button"
              >
                RTK Fixed (±2 cm)
              </button>
            </div>
            <button
              type="button"
              onClick={toggleReplay}
                disabled={!sessionId}
              className="button-primary min-h-9 px-4 text-sm"
            >
              {replaying ? "Stop Stream" : "Start Replay"}
            </button>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => void clearLog()}
                className="button-secondary min-h-9 px-3 text-sm"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {streamError && <p className="notice notice-warn text-sm" role="status">{streamError}</p>}

        {/* Parsed Fix Card */}
        {latest ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-sm">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Fix Quality</p>
              <p className="mt-1 font-semibold text-[var(--ink)]">{latest.fixLabel}</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Coordinates</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">
                {latest.lat ?? "—"}, {latest.lng ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Satellites</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">{latest.satellites ?? "—"}</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">HDOP / Est Error</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">
                {latest.hdop ?? "—"} · ±{latest.estimatedErrorM ?? "—"} m
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Checksum</p>
              <p className="mt-1 font-mono font-semibold">
                {latest.checksumValid ? "Valid ✓" : "Invalid ✕"}
              </p>
            </div>
          </div>
        ) : (
          <p className="notice text-sm">
            Click <strong>Start Replay</strong> or run <code className="font-mono text-xs">npm.cmd exec tsx scripts/nmea-replay.ts</code>.
          </p>
        )}

        {/* Raw NMEA Terminal */}
        {entries.length > 0 && (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3 max-h-56 overflow-y-auto space-y-1 font-mono text-xs text-[var(--ink-soft)]">
            {entries.slice(0, 15).map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{e.sentence}</span>
                <span className={e.checksumValid ? "text-[var(--forest)]" : "text-[var(--danger)]"}>
                  {e.checksumValid ? "OK" : "ERR"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="workspace-card space-y-2">
        <h3>Run Standalone NMEA CLI Replay</h3>
        <pre className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3 text-xs text-[var(--ink-soft)] font-mono">
{`# Standard GPS with drift (±3–8m)
npm.cmd exec tsx scripts/nmea-replay.ts

# RTK-Corrected GPS (±0.02m)
npm.cmd exec tsx scripts/nmea-replay.ts -- --rtk`}
        </pre>
      </section>
    </div>
  );
}
