"use client";

import { useSyncExternalStore } from "react";

/**
 * Fotos, die das Gerät nicht verlassen haben (Texterkennung im Browser), bleiben
 * bis zum Neuladen der Seite im Speicher, damit die Prüfseite sie anzeigen kann.
 */
const images = new Map<string, string>();

const noSubscription = () => () => {};

export function rememberScanImage(jobId: string, image: Blob) {
  images.set(jobId, URL.createObjectURL(image));
}

export function LocalScanImage({ jobId, alt, missingText }: { jobId: string; alt: string; missingText: string }) {
  // The server render has no access to the image (undefined); the client reads it after hydration.
  const url = useSyncExternalStore<string | null | undefined>(
    noSubscription,
    () => images.get(jobId) ?? null,
    () => undefined,
  );

  if (url === undefined) return <div className="h-48" aria-hidden="true" />;
  if (url === null) {
    return (
      <div className="flex min-h-32 items-center justify-center rounded-2xl border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500" data-testid="scan-image-missing">
        {missingText}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-900/5">
      {/* eslint-disable-next-line @next/next/no-img-element -- local blob, never uploaded */}
      <img src={url} alt={alt} className="mx-auto max-h-[75vh] w-full object-contain" data-testid="scan-image" data-source="device" />
    </div>
  );
}
