import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Plot Studio",
  description: "Create, review, and export a plot diagram from measurements or an uploaded sketch.",
};

export default function CreateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
