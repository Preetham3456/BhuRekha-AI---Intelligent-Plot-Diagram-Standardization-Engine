"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { WokwiTelemetry } from "../../api/hardware/wokwi-webhook/route";
import { useHardwareSession } from "./useHardwareSession";

function getEsp32Sketch(sessionId: string) { return `// Paste into Wokwi ESP32 Arduino sketch (add WiFi.h & HTTPClient.h)
#include <WiFi.h>
#include <HTTPClient.h>

void sendCorner(float lat, float lng, const char* label) {
  HTTPClient http;
  http.begin("https://YOUR-NGROK-OR-DEPLOYED-URL/api/hardware/wokwi-webhook");
  http.addHeader("Content-Type", "application/json");
  String json = String("{\\"sessionId\\":\\"${sessionId}\\",\\"deviceId\\":\\"wokwi-esp32-01\\",\\"lat\\":") + String(lat, 6) +
                ",\\"lng\\":" + String(lng, 6) +
                ",\\"accuracy\\":2.4,\\"satellites\\":10,\\"soilMoisturePct\\":38,\\"cornerLabel\\":\\"" + label + "\\"}";
  http.POST(json);
  http.end();
}`; }

const DEMO_CORNERS = [
  { lat: 13.01865, lng: 77.72190, cornerLabel: "NW corner", soilMoisturePct: 36 },
  { lat: 13.01865, lng: 77.72207, cornerLabel: "NE corner", soilMoisturePct: 39 },
  { lat: 13.01854, lng: 77.72207, cornerLabel: "SE corner", soilMoisturePct: 41 },
  { lat: 13.01854, lng: 77.72190, cornerLabel: "SW corner", soilMoisturePct: 37 },
];

const CORNER_ORDER = ["nw", "ne", "se", "sw"] as const;

function cornerKey(label: string | null): (typeof CORNER_ORDER)[number] | null {
  const normalized = label?.toLowerCase() ?? "";
  return CORNER_ORDER.find((corner) =>
    new RegExp(`(?:^|[^a-z])${corner}(?:[^a-z]|$)`).test(normalized),
  ) ?? null;
}

export default function WokwiPanel() {
  const sessionId = useHardwareSession();
  const router = useRouter();
  const [packets, setPackets] = useState<WokwiTelemetry[]>([]);
  const [showEmbed, setShowEmbed] = useState(false);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [sendingToStudio, setSendingToStudio] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!sessionId) return;
    try {
      const res = await fetch(`/api/hardware/wokwi-webhook?sessionId=${encodeURIComponent(sessionId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.packets)) setPackets(data.packets);
    } catch {
      // Ignore transient poll errors
    }
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/hardware/wokwi-webhook?sessionId=${encodeURIComponent(sessionId)}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active && Array.isArray(data.packets)) setPackets(data.packets);
      } catch {
        // Ignore transient poll errors
      }
    };
    void poll();
    const id = setInterval(() => void poll(), 2500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [sessionId]);

  const simulateBurst = async () => {
    setSending(true);
    setActionError(null);
    try {
      for (const c of DEMO_CORNERS) {
        const response = await fetch("/api/hardware/wokwi-webhook", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            deviceId: "wokwi-esp32-sim",
            lat: c.lat,
            lng: c.lng,
            accuracy: 2.4,
            satellites: 11,
            soilMoisturePct: c.soilMoisturePct,
            cornerLabel: c.cornerLabel,
            source: "wokwi-esp32",
          }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.message ?? "The demo readings could not be sent.");
        }
      }
      await refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The demo readings could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const clearPackets = async () => {
    setActionError(null);
    try {
      if (!sessionId) throw new Error("The hardware session is still initializing.");
      const response = await fetch(`/api/hardware/wokwi-webhook?sessionId=${encodeURIComponent(sessionId)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not clear the received packet log.");
      setPackets([]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not clear the received packet log.");
    }
  };

  const copySketch = async () => {
    setCopyError(null);
    try {
      if (!sessionId) throw new Error("The hardware session is still initializing.");
      await navigator.clipboard.writeText(getEsp32Sketch(sessionId));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError("Could not copy the sketch. Select and copy the code below instead.");
    }
  };

  const latest = packets[0] ?? null;
  const latestByCorner = new Map<string, WokwiTelemetry>();
  for (const packet of packets) {
    const corner = cornerKey(packet.cornerLabel);
    if (corner && !latestByCorner.has(corner)) latestByCorner.set(corner, packet);
  }
  const orderedCorners = CORNER_ORDER.map((corner) => latestByCorner.get(corner));
  const hasFourCorners = orderedCorners.every((packet) => packet !== undefined);

  const sendToStudio = async () => {
    if (!hasFourCorners) return;
    setSendingToStudio(true);
    setStudioError(null);
    try {
      const response = await fetch("/api/hardware/gps-to-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unit: "m",
          waypoints: orderedCorners.map((packet, index) => ({
            lat: packet!.lat,
            lng: packet!.lng,
            accuracy: packet!.accuracy,
            label: ["NW corner", "NE corner", "SE corner", "SW corner"][index],
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok || typeof result.queryString !== "string") {
        throw new Error(result.message ?? "Could not prepare these readings for the Plot Studio.");
      }
      router.push(`/create?${result.queryString}`);
    } catch (error) {
      setStudioError(error instanceof Error ? error.message : "Could not open the Plot Studio.");
    } finally {
      setSendingToStudio(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="workspace-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>Wokwi ESP32 + GPS Sensor Node</h2>
            <p className="text-sm text-[var(--muted)] mt-1">
              Receives HTTP POST telemetry from a simulated ESP32 + NEO-6M GPS module at{" "}
              <code className="font-mono text-xs">/api/hardware/wokwi-webhook</code>.
            </p>
            <p className="text-xs text-[var(--muted)] mt-1">Hardware session: <code className="font-mono">{sessionId ?? "Preparing…"}</code></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void simulateBurst()}
              disabled={sending || !sessionId}
              className="button-primary min-h-9 px-4 text-sm"
            >
              {sending ? "Sending…" : "Simulate ESP32 4-Corner Burst"}
            </button>
            <button
              type="button"
              onClick={() => setShowEmbed((v) => !v)}
              className="button-secondary min-h-9 px-4 text-sm"
            >
              {showEmbed ? "Hide Wokwi IDE" : "Open Wokwi IDE"}
            </button>
            {packets.length > 0 && (
              <button
                type="button"
                onClick={() => void clearPackets()}
                className="button-secondary min-h-9 px-3 text-sm"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {actionError && <p className="notice notice-danger text-sm" role="alert">{actionError}</p>}

        {showEmbed && (
          <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-black">
            <iframe
              src="https://wokwi.com/projects/new/esp32"
              title="Wokwi ESP32 Simulator"
              className="h-[460px] w-full border-0"
              loading="lazy"
            />
          </div>
        )}

        {/* Latest telemetry */}
        {latest ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-sm">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Device ID</p>
              <p className="mt-1 font-mono font-semibold truncate">{latest.deviceId}</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Lat / Lng</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">
                {latest.lat.toFixed(5)}, {latest.lng.toFixed(5)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">GPS Fix</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">
                ±{latest.accuracy} m · {latest.satellites} sats
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Soil Moisture</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">
                {latest.soilMoisturePct !== null ? `${latest.soilMoisturePct}%` : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Corner</p>
              <p className="mt-1 font-semibold">{latest.cornerLabel ?? "Waypoint"}</p>
            </div>
          </div>
        ) : (
          <p className="notice text-sm">
            No ESP32 packets received yet. Click <strong>Simulate ESP32 4-Corner Burst</strong> above
            or POST JSON from Wokwi to <code className="font-mono text-xs">/api/hardware/wokwi-webhook</code>.
          </p>
        )}

        {/* Packet log */}
        {packets.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Recent ESP32 Packets ({packets.length})
              </p>
              <button
                type="button"
                onClick={() => void sendToStudio()}
                disabled={!hasFourCorners || sendingToStudio}
                className="button-secondary min-h-9 px-3 text-sm"
                title={hasFourCorners ? "Use the latest labeled corner readings" : "Four uniquely labeled NW, NE, SE, and SW corners are required"}
              >
                {sendingToStudio ? "Preparing…" : "Send to Plot Studio →"}
              </button>
            </div>
            {!hasFourCorners && (
              <p className="text-xs text-[var(--muted)]">
                Send to the Plot Studio after receiving NW, NE, SE, and SW corner readings.
              </p>
            )}
            {studioError && <p className="notice notice-danger text-sm" role="alert">{studioError}</p>}
            <div className="max-h-48 overflow-y-auto space-y-1">
              {packets.slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs font-mono"
                >
                  <span>
                    {p.cornerLabel ?? p.deviceId} · {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </span>
                  <span className="text-[var(--muted)]">
                    ±{p.accuracy}m · {new Date(p.receivedAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Arduino Sketch snippet */}
      <section className="workspace-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3>Wokwi ESP32 Firmware Snippet</h3>
          <button type="button" onClick={() => void copySketch()} className="button-secondary min-h-8 px-3 text-xs">
            {copied ? "Copied ✓" : "Copy Sketch"}
          </button>
        </div>
        {copyError && <p className="notice notice-warn text-sm" role="status">{copyError}</p>}
        <pre className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3 text-xs text-[var(--ink-soft)] font-mono">
          {sessionId ? getEsp32Sketch(sessionId) : "Preparing the hardware session…"}
        </pre>
      </section>
    </div>
  );
}
