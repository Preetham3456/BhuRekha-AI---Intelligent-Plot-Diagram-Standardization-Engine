"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep the server error details out of the user interface.
    console.error("SellMyPlot page error", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-5 text-gray-900">
      <section className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-amber-700">Something went wrong</p>
        <h1 className="text-2xl font-bold">This page could not be loaded.</h1>
        <p className="mt-2 text-sm text-gray-600">Your saved plot data has not been changed. Try again, or return to the start page.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={() => reset()} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700">
            Try again
          </button>
          <Link href="/" className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            Go to home
          </Link>
        </div>
      </section>
    </main>
  );
}
