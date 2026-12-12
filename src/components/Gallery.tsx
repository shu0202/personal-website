"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/photos";

export function Gallery({ photos }: { photos: Photo[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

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
      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => open(i)}
            className="mb-4 block w-full cursor-zoom-in overflow-hidden rounded-lg bg-neutral-200 dark:bg-neutral-800"
          >
            <Image
              src={photo.url}
              width={photo.width}
              height={photo.height}
              alt={photo.caption || photo.albumTitle}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="h-auto w-full transition-transform duration-300 hover:scale-[1.02]"
            />
          </button>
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
      className="rounded-full bg-white/10 px-4 py-2 text-white hover:bg-white/20"
    >
      {children}
    </button>
  );
}
