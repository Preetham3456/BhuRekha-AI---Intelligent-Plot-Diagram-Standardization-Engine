import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import AuthForm from "../ui/AuthForm";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your private BhuRekha AI plot library.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  return (
    <main className="page-surface auth-page">
      <div className="auth-layout">
        <aside className="auth-aside">
          <div>
            <div className="auth-brand-logo-wrap">
              <Image
                src="/logo-v2.png"
                alt="BhuRekha AI — From Sketch to Structure"
                width={752}
                height={457}
                className="auth-brand-logo"
              />
            </div>
            <p className="auth-aside-label">Private workspace</p>
            <h2>Your plots stay with your account.</h2>
            <p>Create, review, and return to the diagrams you have already approved.</p>
          </div>
          <p>Each library is separate. Nothing is shared between accounts.</p>
        </aside>
        <section className="auth-card">
          <p className="eyebrow">Sign in</p>
          <h1>Welcome back.</h1>
          <p className="page-intro">Continue with the email on your BhuRekha AI account.</p>
          {query.error && <p className="notice notice-danger mt-4" role="alert">The sign-in link could not be verified. Please try again.</p>}
          <AuthForm mode="login" next={typeof query.next === "string" ? query.next : "/create"} />
          <p className="mt-5 text-sm text-[var(--muted)]">New to BhuRekha AI? <Link className="text-link" href="/signup">Create an account</Link></p>
        </section>
      </div>
    </main>
  );
}
