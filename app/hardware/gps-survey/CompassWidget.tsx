"use client";

import { useEffect, useRef, useState } from "react";

type OrientationData = {
  alpha: number | null; // compass heading (0 = north, clockwise)
  beta: number | null;  // front-back tilt (-180 to 180)
  gamma: number | null; // left-right tilt (-90 to 90)
  absolute: boolean;
  supported: boolean;
  permissionNeeded: boolean;
};

function formatDeg(val: number | null, label: string) {
  if (val === null) return { label, value: "—", hint: "" };
  return { label, value: `${Math.round(val)}°`, hint: "" };
}

function compassRose(heading: number | null) {
  if (heading === null) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(((heading % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export default function CompassWidget() {
  const [orientation, setOrientation] = useState<OrientationData>({
    alpha: null, beta: null, gamma: null,
    absolute: false, supported: false, permissionNeeded: false,
  });
  const [active, setActive] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const listenerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);

  const startListening = async () => {
    if (typeof DeviceOrientationEvent === "undefined") {
      setUnsupported(true);
      setOrientation((o) => ({ ...o, supported: false }));
      return;
    }
    setUnsupported(false);

    // iOS 13+ requires explicit permission
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const DOE = DeviceOrientationEvent as any;
    if (typeof DOE.requestPermission === "function") {
      try {
        const perm = await DOE.requestPermission();
        if (perm !== "granted") {
          setOrientation((o) => ({ ...o, permissionNeeded: true }));
          return;
        }
      } catch {
        setOrientation((o) => ({ ...o, permissionNeeded: true }));
        return;
      }
    }

    const handler = (e: DeviceOrientationEvent) => {
      setOrientation({
        alpha: e.alpha,
        beta: e.beta,
        gamma: e.gamma,
        absolute: e.absolute,
        supported: true,
        permissionNeeded: false,
      });
    };
    listenerRef.current = handler;
    window.addEventListener("deviceorientation", handler, true);
    setActive(true);
  };

  const stopListening = () => {
    if (listenerRef.current) {
      window.removeEventListener("deviceorientation", listenerRef.current, true);
      listenerRef.current = null;
    }
    setActive(false);
    setOrientation((o) => ({ ...o, alpha: null, beta: null, gamma: null }));
  };

  useEffect(() => () => stopListening(), []); // cleanup on unmount

  const { alpha, beta, gamma } = orientation;
  const heading = alpha !== null ? Math.round(((alpha % 360) + 360) % 360) : null;

  // Needle SVG rotation — alpha=0 means phone pointing north
  const needleRotate = heading ?? 0;

  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-[var(--ink)]">Compass & Tilt (IMU)</p>
          <p className="text-xs text-[var(--muted)]">Points phone along a boundary to capture bearing</p>
        </div>
        {!active ? (
          <button
            type="button"
            onClick={startListening}
            className="button-secondary min-h-9 px-4 text-sm"
          >
            Enable
          </button>
        ) : (
          <button
            type="button"
            onClick={stopListening}
            className="button-secondary min-h-9 px-4 text-sm"
          >
            Disable
          </button>
        )}
      </div>

      {orientation.permissionNeeded && (
        <p className="notice notice-warn text-sm">
          Tap &ldquo;Enable&rdquo; and allow sensor access when iOS prompts you.
        </p>
      )}
      {unsupported && (
        <p className="notice notice-warn text-sm" role="status">
          This browser does not provide compass and tilt readings. GPS survey and photo tools remain available.
        </p>
      )}

      {active && (
        <div className="flex flex-wrap items-center gap-6">
          {/* Compass rose SVG */}
          <div className="relative flex-shrink-0">
            <svg width="88" height="88" viewBox="0 0 88 88" aria-label="Compass rose">
              {/* Outer ring */}
              <circle cx="44" cy="44" r="41" fill="var(--paper-tint)" stroke="var(--line-strong)" strokeWidth="1.5" />
              {/* Cardinal labels */}
              {[{ l: "N", x: 44, y: 11 }, { l: "E", x: 77, y: 46 }, { l: "S", x: 44, y: 81 }, { l: "W", x: 11, y: 46 }].map((d) => (
                <text key={d.l} x={d.x} y={d.y} textAnchor="middle" dominantBaseline="middle"
                  fontSize="11" fontWeight="700" fill="var(--muted)">{d.l}</text>
              ))}
              {/* Needle */}
              <g transform={`rotate(${needleRotate} 44 44)`}>
                {/* North half — red */}
                <polygon points="44,10 40,44 48,44" fill="#a1332d" />
                {/* South half — grey */}
                <polygon points="44,78 40,44 48,44" fill="#cfc8ba" />
                <circle cx="44" cy="44" r="4" fill="var(--ink)" />
              </g>
            </svg>
          </div>

          {/* Readings */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {[
              formatDeg(heading, "Heading"),
              { label: "Direction", value: compassRose(heading), hint: "" },
              formatDeg(beta, "Tilt (pitch)"),
              formatDeg(gamma, "Lean (roll)"),
            ].map((r) => (
              <div key={r.label}>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-0.5">{r.label}</p>
                <p className="font-mono font-semibold tabular-nums text-[var(--ink)]">{r.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {active && !orientation.absolute && (
        <p className="text-xs text-[var(--muted)]">
          Relative orientation — compass heading may not be true north on this device.
        </p>
      )}
    </div>
  );
}
