"use client";

import Image from "next/image";
import Link from "next/link";
import type { Album } from "@/lib/photos";
import { revealClass, useReveal } from "@/lib/use-reveal";

const EAGER_COUNT = 4;

// Phone portrait (under 640 px): one full-width cover per row, title below.
// Larger screens: 4 equal columns. Each cover sits centered in a box of the
// same size and keeps its own shape, with white space around it. On hover
// (or keyboard focus) the box turns grey and the title shows below the cover.
// The covers appear one by one, from left to right, with a top-to-bottom wipe.
export function AlbumGrid({ albums }: { albums: Album[] }) {
  const { isVisible, loadingFor, markLoaded, observe } = useReveal(albums.length);

  return (
    <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-4 sm:gap-y-6 sm:pt-10">
      {albums.map((album, i) => (
        <Link
          key={album.slug}
          href={`/albums/${album.slug}`}
          ref={(el) => observe(i, el)}
          aria-label={album.title}
          className="group block"
        >
          {/* Desktop box: the photo area on top, and a strip for the title below it.
              The strip always takes its space, so the title never overlaps the photo. */}
          <div className="sm:flex sm:aspect-[11/13] sm:flex-col sm:px-[8%] sm:pt-[8%] sm:group-hover:bg-neutral-100 sm:group-focus-visible:bg-neutral-100 dark:sm:group-hover:bg-neutral-900 dark:sm:group-focus-visible:bg-neutral-900">
            {/* Only the photo area wipes in: the hover box and the title do not. */}
            <div className={`sm:relative sm:min-h-0 sm:flex-1 ${revealClass(isVisible(i))}`}>
              <Image
                src={album.cover.url}
                width={album.cover.width}
                height={album.cover.height}
                alt={album.title}
                ref={(img) => {
                  // A cached image can finish before React adds onLoad.
                  if (img?.complete && img.naturalWidth > 0) markLoaded(i);
                }}
                onLoad={() => markLoaded(i)}
                onError={() => markLoaded(i)}
                // The first row is above the fold: load it at once (better LCP).
                loading={loadingFor(i, i < EAGER_COUNT)}
                sizes="(max-width: 640px) 100vw, 25vw"
                className="h-auto w-full sm:absolute sm:inset-0 sm:h-full sm:object-contain"
              />
            </div>
            <p className="hidden truncate py-3 text-center text-xs sm:invisible sm:block sm:group-hover:visible sm:group-focus-visible:visible">
              {album.title}
            </p>
          </div>
          {/* Phone: the title always shows below the cover. */}
          <p
            className={`mt-2 text-sm transition-opacity delay-500 duration-500 sm:hidden ${
              isVisible(i) ? "opacity-100" : "opacity-0"
            }`}
          >
            {album.title}
          </p>
        </Link>
      ))}
    </div>
  );
}
