import Link from "next/link";

export default function NotFound() {
  return (
    <main className="error-layout">
      <section className="error-card">
        <p className="error-kicker">Page not found</p>
        <h1 className="page-heading">We could not find that page.</h1>
        <p className="page-intro">Check the address, or return to the start page and find what you need.</p>
        <Link href="/" className="button-primary mt-5">
          Go to home
        </Link>
      </section>
    </main>
  );
}
