import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 px-5 py-8 text-gray-900 sm:px-8 sm:py-12">
      <div className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-6xl flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-lg font-extrabold tracking-tight">SellMyPlot</Link>
          <Link href="/plots" className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-100">
            Saved plots
          </Link>
          <Link href="/login" className="text-sm font-semibold underline">Sign in</Link>
        </header>

        <section className="grid flex-1 items-center gap-10 py-14 md:grid-cols-[1.1fr_0.9fr] md:py-20">
          <div>
            <p className="mb-4 inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-900">
              Verified data. Consistent diagrams.
            </p>
            <h1 className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Make every plot easier to understand.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-gray-600 sm:text-lg">
              Enter plot details or read an anonymized sketch with AI. Check the measurements, approve the data, and create a clean diagram for a listing.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/create" className="rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-gray-950 hover:bg-amber-400">
                Create a plot diagram
              </Link>
              <Link href="/plots" className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold hover:bg-gray-100">
                Browse saved plots
              </Link>
              <Link href="/signup" className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold hover:bg-gray-100">
                Create account
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <p className="text-sm font-bold">A review-first workflow</p>
            <ol className="mt-5 space-y-5">
              {[
                ["01", "Enter or extract", "Start with dimensions, or upload a JPG, PNG, or WebP sketch."],
                ["02", "Review the details", "Check missing and uncertain values against the source."],
                ["03", "Approve and export", "Save the verified plot and download its SVG or PNG diagram."],
              ].map(([number, title, description]) => (
                <li key={number} className="flex gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-700">{number}</span>
                  <div>
                    <h2 className="text-sm font-bold">{title}</h2>
                    <p className="mt-1 text-sm leading-6 text-gray-600">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 border-t border-gray-100 pt-4 text-xs leading-5 text-gray-500">
              AI assists with reading. A person verifies the plot. The diagram is drawn from the approved data.
            </p>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4 text-xs leading-5 text-gray-500">
          <span>Unknown facts stay unverified until checked.</span>
          <Link href="/privacy" className="font-semibold underline">Privacy note for uploaded documents</Link>
        </footer>
      </div>
    </main>
  );
}
