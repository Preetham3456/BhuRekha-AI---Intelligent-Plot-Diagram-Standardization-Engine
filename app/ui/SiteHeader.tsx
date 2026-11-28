"use client";

import Image from "next/image";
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
        <Link href="/" className="site-brand" aria-label="Bhurekha AI — From Sketch to Structure home" onClick={close}>
          <span className="site-brand-logo-wrap">
            <Image
              src="/logo.png"
              alt="Bhurekha AI — From Sketch to Structure"
              width={902}
              height={566}
              className="site-brand-logo"
              priority
            />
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
