import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-5 text-gray-900">
      <section className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-amber-700">Page not found</p>
        <h1 className="text-2xl font-bold">We could not find that page.</h1>
        <p className="mt-2 text-sm text-gray-600">The link may be old, or the plot may have been removed.</p>
        <Link href="/" className="mt-5 inline-flex rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700">
          Go to home
        </Link>
      </section>
    </main>
  );
}
