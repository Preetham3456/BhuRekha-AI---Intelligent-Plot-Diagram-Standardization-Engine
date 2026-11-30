import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Extraction Inspector",
  description: "Inspect plot document extraction results in the internal BhuRekha AI lab.",
};

export default function AiTestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
