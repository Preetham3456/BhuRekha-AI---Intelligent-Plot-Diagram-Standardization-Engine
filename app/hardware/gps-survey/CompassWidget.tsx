"use client";

import { useEffect, useRef, useState } from "react";
import { calculateCompassHeading, northDirectionFromPhoneHeading, type DeviceOrientationReading } from "@/src/lib/compass";

type OrientationState = DeviceOrientationReading & { supported: boolean };
type PermissionDeviceOrientationEvent = typeof DeviceOrientationEvent & {
  requestPermission?: (absolute?: boolean) => Promise<"granted" | "denied">;
};
type CompassEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type Props = { onCaptureNorthDirection: (degrees: number) => void };

function formatDeg(value: number | null) {
  return value === null ? "—" : `${Math.round(value)}°`;
}

function compassRose(degrees: number | null) {
  return degrees === null ? "—" : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degrees / 45) % 8];
}

export default function CompassWidget({ onCaptureNorthDirection }: Props) {
  const [reading, setReading] = useState<OrientationState>({ alpha: null, beta: null, gamma: null, absolute: false, supported: false });
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receivedReading, setReceivedReading] = useState(false);
  const listenersRef = useRef<{ standard: ((event: DeviceOrientationEvent) => void) | null; absolute: ((event: DeviceOrientationEvent) => void) | null }>({ standard: null, absolute: null });

  const stopListening = () => {
    if (listenersRef.current.standard) window.removeEventListener("deviceorientation", listenersRef.current.standard, true);
    if (listenersRef.current.absolute) window.removeEventListener("deviceorientationabsolute", listenersRef.current.absolute, true);
    listenersRef.current = { standard: null, absolute: null };
    setActive(false);
  };

  const startListening = async () => {
    setError(null);
    if (!("DeviceOrientationEvent" in window)) {
      setError("This browser does not provide a device compass. Try Safari on iPhone or Chrome on Android.");
      return;
    }
    const OrientationEvent = DeviceOrientationEvent as PermissionDeviceOrientationEvent;
    if (OrientationEvent.requestPermission) {
      try {
        // Ask for magnetometer access as well as motion access so browsers can
        // provide absolute (north-referenced) orientation readings.
        if (await OrientationEvent.requestPermission(true) !== "granted") {
          setError("Compass access was not granted. Allow motion and orientation access in your browser settings.");
          return;
        }
      } catch {
        setError("Compass access could not be started. Check your browser permissions and try again.");
        return;
      }
    }

    setReceivedReading(false);
    setReading({ alpha: null, beta: null, gamma: null, absolute: false, supported: true });
    const updateReading = (event: DeviceOrientationEvent, isAbsoluteEvent = false) => {
      const compassEvent = event as CompassEvent;
      setReading({
        alpha: event.alpha,
        beta: event.beta,
        gamma: event.gamma,
        absolute: isAbsoluteEvent || event.absolute,
        webkitCompassHeading: compassEvent.webkitCompassHeading ?? null,
        supported: true,
      });
      setReceivedReading(true);
    };
    const standardHandler = (event: DeviceOrientationEvent) => updateReading(event);
    const absoluteHandler = (event: DeviceOrientationEvent) => updateReading(event, true);
    listenersRef.current = { standard: standardHandler, absolute: absoluteHandler };
    window.addEventListener("deviceorientation", standardHandler, true);
    window.addEventListener("deviceorientationabsolute", absoluteHandler, true);
    setActive(true);
  };

  useEffect(() => () => {
    if (listenersRef.current.standard) window.removeEventListener("deviceorientation", listenersRef.current.standard, true);
    if (listenersRef.current.absolute) window.removeEventListener("deviceorientationabsolute", listenersRef.current.absolute, true);
  }, []);

  const heading = calculateCompassHeading(reading);
  const direction = compassRose(heading);

  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-[var(--ink)]">Phone compass</p>
          <p className="text-sm text-[var(--muted)]">Point the top edge of your phone along a boundary.</p>
        </div>
        {active ? (
          <button type="button" onClick={stopListening} className="button-secondary min-h-9 px-4 text-sm">Stop compass</button>
        ) : (
          <button type="button" onClick={startListening} className="button-primary min-h-9 px-4 text-sm">Start compass</button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] items-center gap-5">
        <div className="relative mx-auto flex h-40 w-40 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--paper-tint)]" aria-label={heading === null ? "Compass bearing unavailable" : `Compass bearing ${Math.round(heading)} degrees ${direction}`}>
          <span className="absolute top-2 text-xs font-bold text-[var(--ink)]">N</span>
          <span className="absolute right-3 text-xs text-[var(--muted)]">E</span>
          <span className="absolute bottom-2 text-xs text-[var(--muted)]">S</span>
          <span className="absolute left-3 text-xs text-[var(--muted)]">W</span>
          <div className="h-24 w-1 origin-center rounded-full bg-[var(--forest)] transition-transform duration-200" style={{ transform: `rotate(${heading ?? 0}deg)` }} aria-hidden="true" />
          <span className="absolute rounded-full bg-[var(--ink)] w-2 h-2" aria-hidden="true" />
        </div>
        <div className="space-y-2 text-center sm:text-left">
          <p className="font-mono text-4xl font-bold tabular-nums text-[var(--ink)]">{formatDeg(heading)}</p>
          <p className="text-lg font-semibold text-[var(--ink-soft)]">{direction === "—" ? "Bearing unavailable" : direction}</p>
          <p className="text-sm text-[var(--muted)]">
            {heading === null
              ? !active
                ? "Start the compass and allow motion and compass access when prompted."
                : !receivedReading
                  ? "No sensor reading yet. Use the secure site on a phone, check browser motion permissions, and keep this page open."
                  : !reading.absolute && reading.webkitCompassHeading == null
                    ? "This browser is only reporting relative rotation, which cannot identify north. Allow compass or magnetometer access, or try a mobile browser that supports an absolute compass reading."
                    : "Keep the phone flat and away from magnetic interference for a stable compass reading."
              : "Keep the phone flat and away from metal or magnetic cases for a steadier reading."}
          </p>
          {reading.beta !== null && reading.gamma !== null && (
            <p className="text-xs text-[var(--muted)]">Tilt: {Math.round(reading.beta)}° · Side tilt: {Math.round(reading.gamma)}°</p>
          )}
          {heading !== null && (
            <button
              type="button"
              onClick={() => onCaptureNorthDirection(northDirectionFromPhoneHeading(heading))}
              className="button-secondary mt-1 min-h-9 px-4 text-sm"
            >
              Use this alignment in Plot Studio
            </button>
          )}
        </div>
      </div>
      {error && <p className="notice notice-warn text-sm" role="alert">{error}</p>}
    </div>
  );
}
