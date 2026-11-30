"use client";

import { useRef, useState } from "react";
import { nextPhotoCornerLabel, PHOTO_CORNER_LABELS } from "@/src/lib/compass";

type CapturedPhoto = {
  id: string;
  dataUrl: string;
  name: string;
  sizeKb: number;
  timestamp: number;
  corner?: string;
};

type Props = {
  photos: CapturedPhoto[];
  setPhotos: React.Dispatch<React.SetStateAction<CapturedPhoto[]>>;
  currentCornerLabel: string;
  setCurrentCornerLabel: (label: string) => void;
};

export default function CameraCapture({ photos, setPhotos, currentCornerLabel, setCurrentCornerLabel }: Props) {
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError("Choose a photo smaller than 12 MB.");
      e.target.value = "";
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setPhotos((prev) => [
        ...prev,
        {
          dataUrl: reader.result as string,
          id: crypto.randomUUID(),
          name: file.name,
          sizeKb: Math.round(file.size / 1024),
          timestamp: Date.now(),
          corner: currentCornerLabel,
        },
      ]);
      setCurrentCornerLabel(nextPhotoCornerLabel(currentCornerLabel));
    };
    reader.onerror = () => setError("The photo could not be read. Try capturing it again.");
    reader.readAsDataURL(file);
    // Reset so the same file can be re-selected
    e.target.value = "";
  };

  const removePhoto = (ts: number) => {
    setPhotos((prev) => prev.filter((p) => p.timestamp !== ts));
  };

  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-[var(--ink)]">Site Photos</p>
          <p className="text-xs text-[var(--muted)]">
            Capture a boundary marker or survey pin photo and choose its corner label
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="button-secondary min-h-9 px-4 text-sm"
        >
          Take Photo
        </button>
      </div>

      {/* Hidden file input — `capture="environment"` opens rear camera on mobile */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="sr-only"
        onChange={handleCapture}
        aria-label="Capture site photo"
      />

      <label className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
        <span>Tag this photo as:</span>
        <select value={currentCornerLabel} onChange={(event) => setCurrentCornerLabel(event.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)]">
          {PHOTO_CORNER_LABELS.map((label) => <option key={label} value={label}>{label}</option>)}
        </select>
      </label>

      {error && <p className="notice notice-warn text-sm" role="alert">{error}</p>}

      {photos.length === 0 ? (
        <p className="text-sm text-[var(--muted)] text-center py-4 border border-dashed border-[var(--line)] rounded-xl">
          No photos yet. Walk to a boundary marker and tap &ldquo;Take Photo&rdquo;.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo) => (
            <div
              key={photo.timestamp}
              className="relative overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper-tint)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.dataUrl}
                alt={photo.corner ? `Photo at ${photo.corner}` : "Site photo"}
                className="w-full aspect-square object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5">
                <p className="text-xs font-semibold text-white leading-tight truncate">
                  {photo.corner ?? "Site"}
                </p>
                <p className="text-xs text-white/70">{photo.sizeKb} KB</p>
              </div>
              <button
                type="button"
                onClick={() => removePhoto(photo.timestamp)}
                aria-label="Remove photo"
                className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full border-0 bg-black/50 text-white text-xs font-bold shadow hover:bg-black/80"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {photos.length > 0 && (
        <p className="text-xs text-[var(--muted)]">
          {photos.length} photo{photos.length > 1 ? "s" : ""} captured.
          Photos stay on this device until you send them to Plot Studio and save the approved plot to your account.
        </p>
      )}
    </div>
  );
}
