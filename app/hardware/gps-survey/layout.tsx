import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "GPS Boundary Survey",
  description: "Mark plot corners with GPS, review boundary bearings, and send measured sides to the Plot Studio.",
};

export default function GpsSurveyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
