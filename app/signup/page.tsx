import Link from "next/link";
import AuthForm from "../ui/AuthForm";

export default function SignupPage() {
  return (
    <main className="page-surface auth-page">
      <div className="auth-layout">
        <aside className="auth-aside">
          <div>
            <small>Open a workspace</small>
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
