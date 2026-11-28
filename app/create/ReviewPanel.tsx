"use client";

import type { Level, ReviewItem } from "../../src/lib/review";

const BADGE: Record<Level, { text: string; cls: string }> = {
  ok: { text: "OK", cls: "badge badge-ok" },
  review: { text: "Review", cls: "badge badge-warn" },
  must: { text: "Must confirm", cls: "badge badge-danger" },
  missing: { text: "Missing", cls: "badge badge-muted" },
  confirmed: { text: "Confirmed", cls: "badge badge-info" },
};

function confClass(c: number) {
  return c >= 0.9
    ? "text-[var(--forest)] font-semibold"
    : c >= 0.7
      ? "text-[var(--warning)] font-semibold"
      : "text-[var(--danger)] font-semibold";
}

type Props = {
  items: ReviewItem[];
  locked: boolean;
  onConfirm: (key: string) => void;
};

export default function ReviewPanel({ items, locked, onConfirm }: Props) {
  const blocking = items.filter((i) => i.blocking).length;
  const review = items.filter((i) => i.level === "review").length;

  return (
    <div className="workspace-card">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2>Review checklist</h2>
        <p className="text-sm font-medium text-[var(--muted)]" aria-live="polite">
          {blocking > 0
            ? `${blocking} item${blocking > 1 ? "s" : ""} must be fixed or confirmed`
            : review > 0
              ? `${review} item${review > 1 ? "s" : ""} worth a second look`
              : "All figures verified"}
        </p>
      </div>
      <p className="mb-4 text-sm leading-relaxed text-[var(--muted)]">
        90%+ is high confidence · 70–89% needs review · Below 70% must be confirmed. Editing a value confirms it automatically.
      </p>

      {/* Mobile card list */}
      <div className="space-y-2.5 sm:hidden">
        {items.map((it) => (
          <div
            key={it.key}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">{it.label}</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-[var(--ink)]">
                {it.value === "" ? <span className="font-normal text-[var(--muted)]">not given</span> : it.value}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className={BADGE[it.level].cls}>
                  {it.level === "missing" && it.blocking ? "Missing (required)" : BADGE[it.level].text}
                </span>
                <span
                  className={
                    "tabular-nums text-sm " +
                    (it.conf === null || it.level === "confirmed" ? "text-[var(--muted)]" : confClass(it.conf))
                  }
                >
                  {it.conf === null
                    ? ""
                    : it.level === "confirmed" && it.conf < 1
                      ? `was ${Math.round(it.conf * 100)}%`
                      : `${Math.round(it.conf * 100)}%`}
                </span>
              </div>
            </div>
            {it.confirmable && !locked && (
              <button
                onClick={() => onConfirm(it.key)}
                className="button-secondary min-h-9 shrink-0 px-3 text-sm"
                aria-label={`Confirm ${it.label}`}
              >
                Confirm
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="review-table w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] text-sm uppercase tracking-wide text-[var(--muted)]">
              <th className="rounded-tl-lg px-2.5 py-2 font-semibold">Field</th>
              <th className="px-2.5 py-2 font-semibold">Value</th>
              <th className="px-2.5 py-2 font-semibold">Confidence</th>
              <th className="px-2.5 py-2 font-semibold">Status</th>
              <th className="rounded-tr-lg px-2.5 py-2 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.key} className="border-b border-[var(--line)] align-middle last:border-b-0" data-testid={`row-${it.key}`}>
                <td className="px-2.5 py-2 font-medium text-[var(--ink-soft)]">{it.label}</td>
                <td className="px-2.5 py-2 font-semibold text-[var(--ink)]">
                  {it.value === "" ? <span className="font-normal text-[var(--muted)]">not given</span> : it.value}
                </td>
                <td
                  className={
                    "tabular-nums px-2.5 py-2 " +
                    (it.conf === null || it.level === "confirmed" ? "text-[var(--muted)]" : confClass(it.conf))
                  }
                >
                  {it.conf === null
                    ? "—"
                    : it.level === "confirmed" && it.conf < 1
                      ? `was ${Math.round(it.conf * 100)}%`
                      : `${Math.round(it.conf * 100)}%`}
                </td>
                <td className="px-2.5 py-2">
                  <span className={BADGE[it.level].cls}>
                    {it.level === "missing" && it.blocking ? "Missing (required)" : BADGE[it.level].text}
                  </span>
                </td>
                <td className="px-2.5 py-2 text-right">
                  {it.confirmable && !locked && (
                    <button
                      onClick={() => onConfirm(it.key)}
                      className="button-secondary min-h-8 px-2.5 text-sm"
                      aria-label={`Confirm ${it.label}`}
                    >
                      Confirm
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
