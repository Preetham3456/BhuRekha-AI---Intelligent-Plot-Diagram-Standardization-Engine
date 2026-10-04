import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 flex flex-col items-center justify-center gap-5 p-8 text-center">
      <h1 className="text-3xl font-bold">SellMyPlot Plot Diagram Engine</h1>
      <p className="max-w-xl text-gray-600">
        Turn plot dimensions into a clean, consistent, CAD-style diagram. AI reads, a human verifies, code draws.
      </p>
      <Link
        href="/create"
        className="rounded-lg bg-amber-500 px-6 py-3 font-semibold text-gray-900 hover:bg-amber-400"
      >
        Create a plot diagram
      </Link>
    </main>
  );
}