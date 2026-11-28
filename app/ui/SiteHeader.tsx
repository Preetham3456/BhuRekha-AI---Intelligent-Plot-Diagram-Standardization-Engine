"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "../../src/lib/supabase/browser";

const LINKS = [
  { href: "/create", label: "Studio" },
  { href: "/plots", label: "Library" },
  { href: "/privacy", label: "Privacy" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const supabase = createSupabaseBrowserClient();
      supabase.auth.getUser().then(({ data }) => {
        if (!active) return;
        setUserEmail(data.user?.email ?? null);
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        setUserEmail(session?.user?.email ?? null);
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    } catch {
      // Supabase env vars not configured
    }
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleSignOut = async () => {
    close();
    try {
      await createSupabaseBrowserClient().auth.signOut();
    } finally {
      setUserEmail(null);
      router.push("/");
      router.refresh();
    }
  };

  const onCreatePage = pathname === "/create";

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="site-brand" aria-label="Bhurekha AI home" onClick={close}>
          <span className="site-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 36 36" fill="none">
              {/* Vortex blades */}
              <path d="M18 18 C14 10, 6 10, 5 18 C4 26, 12 30, 18 26 C24 22, 26 14, 20 10 C18 8, 15 8, 13 10" stroke="#1ab8c8" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
              <path d="M18 18 C26 14, 30 6, 24 3 C18 0, 10 6, 10 12 C10 18, 16 22, 22 20 C28 18, 32 12, 28 8" stroke="#1ab8c8" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
              <path d="M18 18 C22 26, 30 28, 33 22 C36 16, 30 8, 24 10 C18 12, 14 18, 16 24 C18 30, 24 32, 28 30" stroke="#0d8fa0" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
              {/* 4 red dots at compass positions */}
              <circle cx="18" cy="4" r="2" fill="#e63946"/>
              <circle cx="32" cy="18" r="2" fill="#e63946"/>
              <circle cx="18" cy="32" r="2" fill="#e63946"/>
              <circle cx="4" cy="18" r="2" fill="#e63946"/>
              {/* Red diamond center */}
              <rect x="14.5" y="14.5" width="7" height="7" rx="0.5" fill="#e63946" transform="rotate(45 18 18)"/>
            </svg>
          </span>
          <span className="site-brand-type">
            <strong>Bhurekha AI</strong>
            <small>FROM SKETCH TO STRUCTURE</small>
          </span>
        </Link>

        <nav id="site-navigation" className={open ? "site-nav is-open" : "site-nav"} aria-label="Main navigation">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href || pathname.startsWith(`${link.href}/`) ? "page" : undefined}
              onClick={close}
            >
              {link.label}
            </Link>
          ))}
          {userEmail ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="mobile-account border-0 bg-transparent px-3 py-3 text-left text-[15.5px] font-semibold text-[var(--danger)]"
            >
              Sign out ({userEmail})
            </button>
          ) : (
            <Link href="/login" className="mobile-account" onClick={close}>
              Sign in / Account
            </Link>
          )}
        </nav>

        <div className="site-header-actions">
          {userEmail ? (
            <>
              <span className="hidden max-w-[160px] truncate text-xs font-medium text-[var(--muted)] lg:inline" title={userEmail}>
                {userEmail}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="site-account-link border-0 bg-transparent"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link href="/login" className="site-account-link">
              Sign in
            </Link>
          )}
          {!onCreatePage && (
            <Link href="/create" className="site-header-cta" onClick={close}>
              <span>Start a plot</span>
              <span aria-hidden="true" className="text-xs opacity-80">→</span>
            </Link>
          )}
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls="site-navigation"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            <span />
          </button>
        </div>
      </div>
    </header>
  );
}
