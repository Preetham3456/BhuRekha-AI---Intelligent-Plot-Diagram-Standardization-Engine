"use client";

import { useState } from "react";
import Link from "next/link";
import WokwiPanel from "./WokwiPanel";
import SitlPanel from "./SitlPanel";
import NmeaReplayPanel from "./NmeaReplayPanel";

type SimTab = "wokwi" | "sitl" | "nmea";

export default function SimulatorHubPage() {
  const [tab, setTab] = useState<SimTab>("wokwi");

  const tabs: { id: SimTab; label: string }[] = [
    { id: "wokwi", label: "Wokwi ESP32 + GPS" },
    { id: "sitl", label: "ArduPilot SITL Drone" },
    { id: "nmea", label: "NMEA 0183 Replay" },
  ];

  return (
    <main className="page-surface hardware-page">
      <div className="page-container">
        <div className="mb-8">
          <p className="eyebrow mb-2">Survey &amp; Field Tools · Sensor Workflows</p>
          <h1 className="page-heading">Sensor &amp; Telemetry Testing</h1>
          <p className="page-intro">
            Test real embedded and drone telemetry protocols—ESP32 HTTP webhooks, ArduPilot MAVLink,
            and NMEA 0183 GPS streams—without buying physical components.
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

        <div className="flex gap-2 mb-6 flex-wrap">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={[
                "chip",
                tab === t.id ? "bg-[var(--forest)] text-[#f7f4ee] border-[var(--forest)]" : "",
              ].join(" ")}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "wokwi" && <WokwiPanel />}
        {tab === "sitl" && <SitlPanel />}
        {tab === "nmea" && <NmeaReplayPanel />}
      </div>
    </main>
  );
}
