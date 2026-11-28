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
    console.error("BhuRekha AI page error", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="error-layout">
      <section className="error-card">
        <p className="error-kicker">Something went wrong</p>
        <h1 className="page-heading">This page could not be loaded.</h1>
        <p className="page-intro">Your saved plot data has not been changed. Try again, or return to the start page.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={() => reset()} className="button-primary">
            Try again
          </button>
          <Link href="/" className="button-secondary">
            Go to home
          </Link>
        </div>
      </section>
    </main>
  );
}
