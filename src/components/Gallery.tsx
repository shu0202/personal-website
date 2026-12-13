"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Photo } from "@/lib/photos";
import { revealClass, useReveal } from "@/lib/use-reveal";

const EAGER_COUNT = 3;

// Column count for each screen width (same breakpoints as "sizes" below).
const QUERIES = ["(min-width: 1024px)", "(min-width: 640px)"];
function getColumnCount() {
  if (window.matchMedia(QUERIES[0]).matches) return 3;
  if (window.matchMedia(QUERIES[1]).matches) return 2;
  return 1;
}
function subscribeColumnCount(onChange: () => void) {
  const lists = QUERIES.map((q) => window.matchMedia(q));
  lists.forEach((l) => l.addEventListener("change", onChange));
  return () => lists.forEach((l) => l.removeEventListener("change", onChange));
}

// Puts each photo in the shortest column, in order. Photo 0 goes left, photo 1
// next to it, and so on, so the order reads from left to right.
function toColumns(photos: Photo[], count: number) {
  const columns: number[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  photos.forEach((photo, i) => {
    const c = heights.indexOf(Math.min(...heights));
    columns[c].push(i);
    heights[c] += photo.height / photo.width;
  });
  return columns;
}

export function Gallery({ photos }: { photos: Photo[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The server does not know the screen width: it uses 3 columns. The photos
  // are hidden until they load, so the change after load is not visible.
  const columnCount = useSyncExternalStore(subscribeColumnCount, getColumnCount, () => 3);
  const columns = useMemo(() => toColumns(photos, columnCount), [photos, columnCount]);
  const { isVisible, loadingFor, markLoaded, observe } = useReveal(photos.length);

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const close = useCallback(() => dialogRef.current?.close(), []);
  const step = useCallback(
    (delta: number) =>
      setIndex((i) =>
        i === null ? i : (i + delta + photos.length) % photos.length,
      ),
    [photos.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!dialogRef.current?.open) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const current = index === null ? null : photos[index];

  return (
    <>
      <div className="flex items-start gap-4">
        {columns.map((column, c) => (
          <div key={c} className="flex min-w-0 flex-1 flex-col gap-4">
            {column.map((i) => {
              const photo = photos[i];
              const visible = isVisible(i);
              return (
                <button
                  key={photo.id}
                  ref={(el) => observe(i, el)}
                  type="button"
                  onClick={() => open(i)}
                  className={`block w-full cursor-zoom-in overflow-hidden ${revealClass(visible)}`}
                >
                  <Image
                    ref={(img) => {
                      // A cached image can finish before React adds onLoad.
                      if (img?.complete && img.naturalWidth > 0) markLoaded(i);
                    }}
                    src={photo.url}
                    width={photo.width}
                    height={photo.height}
                    alt={photo.caption || photo.albumTitle}
                    // The first row is above the fold: load it at once (better LCP).
                    loading={loadingFor(i, i < EAGER_COUNT)}
                    onLoad={() => markLoaded(i)}
                    onError={() => markLoaded(i)}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="h-auto w-full transition-transform duration-300 hover:scale-[1.02]"
                  />
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setIndex(null)}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/90"
      >
        {current && (
          <figure className="flex h-dvh w-dvw flex-col items-center justify-center gap-3 p-4">
            <div className="relative h-full w-full">
              <Image
                src={current.url}
                fill
                loading="eager"
                alt={current.caption || current.albumTitle}
                sizes="100vw"
                className="object-contain"
              />
            </div>
            {current.caption && (
              <figcaption className="text-center text-sm text-neutral-200">
                {current.caption}
              </figcaption>
            )}
            <div className="flex gap-2">
              <LightboxButton onClick={() => step(-1)} label="Previous photo">
                ←
              </LightboxButton>
              <LightboxButton onClick={close} label="Close">
                ✕
              </LightboxButton>
              <LightboxButton onClick={() => step(1)} label="Next photo">
                →
              </LightboxButton>
            </div>
          </figure>
        )}
      </dialog>
    </>
  );
}

function LightboxButton({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      // Icon only, no background. On hover the icon gets dull.
      className="px-4 py-2 text-white transition-opacity hover:opacity-50 focus-visible:opacity-50"
    >
      {children}
    </button>
  );
}
