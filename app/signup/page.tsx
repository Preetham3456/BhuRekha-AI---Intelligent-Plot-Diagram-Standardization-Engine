import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import AuthForm from "../ui/AuthForm";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a private BhuRekha AI account to save approved plot diagrams.",
};

export default function SignupPage() {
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
            <p className="auth-aside-label">Open a workspace</p>
            <h2>A private place for approved plots.</h2>
            <p>Save diagrams, versions, and the details you confirmed.</p>
          </div>
          <p>Use a password of at least 8 characters.</p>
        </aside>
        <section className="auth-card">
          <p className="eyebrow">Create account</p>
          <h1>Begin your library.</h1>
          <p className="page-intro">Your approved diagrams stay with this account.</p>
          <AuthForm mode="signup" next="/create" />
          <p className="mt-5 text-sm text-[var(--muted)]">Already have an account? <Link className="text-link" href="/login">Sign in</Link></p>
        </section>
      </div>
    </main>
  );
}
