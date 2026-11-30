import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sensor & Telemetry Testing",
  description: "Test ESP32 GPS, ArduPilot MAVLink, and NMEA GPS workflows with simulated telemetry.",
};

export default function SimulatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
