"use client";

import type { Level, ReviewItem } from "../../src/lib/review";

const BADGE: Record<Level, { text: string; cls: string }> = {
  ok: { text: "OK", cls: "bg-green-100 text-green-800" },
  review: { text: "Review", cls: "bg-amber-100 text-amber-900" },
  must: { text: "Must confirm", cls: "bg-red-100 text-red-800" },
  missing: { text: "Missing", cls: "bg-gray-200 text-gray-700" },
  confirmed: { text: "Confirmed", cls: "bg-blue-100 text-blue-800" },
};

function confClass(c: number) {
  return c >= 0.9 ? "text-green-700" : c >= 0.7 ? "text-amber-700" : "text-red-700 font-semibold";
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
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold">Review</h2>
        <p className="text-xs text-gray-500" aria-live="polite">
          {blocking > 0
            ? `${blocking} item${blocking > 1 ? "s" : ""} must be fixed or confirmed before approval`
            : review > 0
              ? `${review} item${review > 1 ? "s" : ""} worth a second look`
              : "Nothing needs attention"}
        </p>
      </div>
      <p className="mb-3 text-xs text-gray-500">
        90% and above is high confidence. 70 to 89% needs review. Below 70% must be confirmed.
        Editing a value counts as confirming it.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
              <th className="py-1.5 pr-2 font-semibold">Field</th>
              <th className="py-1.5 pr-2 font-semibold">Value</th>
              <th className="py-1.5 pr-2 font-semibold">Confidence</th>
              <th className="py-1.5 pr-2 font-semibold">Status</th>
              <th className="py-1.5 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.key} className="border-b border-gray-100 align-middle" data-testid={`row-${it.key}`}>
                <td className="py-1.5 pr-2">{it.label}</td>
                <td className="py-1.5 pr-2 font-medium">{it.value === "" ? <span className="text-gray-400">not given</span> : it.value}</td>
                <td className={"py-1.5 pr-2 " + (it.conf === null || it.level === "confirmed" ? "text-gray-400" : confClass(it.conf))}>
                  {it.conf === null
                    ? "-"
                    : it.level === "confirmed" && it.conf < 1
                      ? `was ${Math.round(it.conf * 100)}%`
                      : `${Math.round(it.conf * 100)}%`}
                </td>
                <td className="py-1.5 pr-2">
                  <span className={"rounded-full px-2 py-0.5 text-xs font-semibold " + BADGE[it.level].cls}>
                    {it.level === "missing" && it.blocking ? "Missing (required)" : BADGE[it.level].text}
                  </span>
                </td>
                <td className="py-1.5 text-right">
                  {it.confirmable && !locked && (
                    <button
                      onClick={() => onConfirm(it.key)}
                      className="rounded border border-gray-300 px-2 py-0.5 text-xs hover:bg-gray-100"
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
