"use client";

import { useEffect, useState } from "react";

type Photo = { path: string; label: string; url: string };

export default function SavedSitePhotos({ plotId }: { plotId: string }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/plots/${plotId}/photos`).then(async (response) => {
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message ?? "Could not load site photos.");
      if (!cancelled) setPhotos(result.photos as Photo[]);
    }).catch((reason) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load site photos.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [plotId]);

  if (loading || (!error && photos.length === 0)) return null;

  return (
    <section className="surface-card p-5 sm:p-6">
      <h2 className="section-title mb-3">Site photos</h2>
      {error ? (
        <p className="notice notice-warn text-sm" role="alert">{error}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo) => (
            <a key={photo.path} href={photo.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper-tint)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Site photo: ${photo.label}`} className="aspect-square w-full object-cover" />
              <span className="block px-3 py-2 text-sm font-semibold text-[var(--ink)]">{photo.label}</span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
