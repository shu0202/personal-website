"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Photo } from "@/lib/photos";
import { revealClass } from "@/lib/use-reveal";

const SLIDE_MS = 10_000;

// One random number for each page load, made in the browser only.
// The build has no random order, so the server and browser HTML match.
let clientSeed: number | undefined;
const getClientSeed = () => (clientSeed ??= Math.floor(Math.random() * 2 ** 31));
const getServerSeed = () => null;
const subscribe = () => () => {};

// Small seeded random number generator (mulberry32).
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const next = random(seed);
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// The order for one round. A new round never starts with the photo
// that ended the round before it.
function roundOrder(photos: Photo[], seed: number, round: number): Photo[] {
  const order = shuffle(photos, seed + round);
  if (round > 0 && order.length > 1) {
    const before = shuffle(photos, seed + round - 1);
    if (order[0].id === before[before.length - 1].id) order.push(order.shift()!);
  }
  return order;
}

// Shows all photos in a random order, one at a time, for 10 seconds each.
// After the last photo, a new random round starts.
export function Slideshow({ photos }: { photos: Photo[] }) {
  const seed = useSyncExternalStore(subscribe, getClientSeed, getServerSeed);
  const [{ round, index }, setPosition] = useState({ round: 0, index: 0 });
  // The first photo uses the top-down wipe after it loads.
  // The photos after it use the fade-in.
  const [firstLoaded, setFirstLoaded] = useState(false);

  const order = useMemo(
    () => (seed === null ? null : roundOrder(photos, seed, round)),
    [photos, seed, round],
  );

  useEffect(() => {
    if (!order || order.length < 2) return;
    const timer = setTimeout(() => {
      setPosition(
        index + 1 < order.length ? { round, index: index + 1 } : { round: round + 1, index: 0 },
      );
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [order, round, index]);

  if (!order || order.length === 0) return <div className="flex-1" />;

  const current = order[index];
  const next = index + 1 < order.length ? order[index + 1] : null;
  const isFirst = round === 0 && index === 0;

  return (
    // Phones: the box has equal space above and below it, so the photo is in
    // the middle of the screen. 9rem is more than the header height.
    // Wider screens: the box fills the space under the header.
    <div className="fixed inset-x-4 inset-y-36 sm:relative sm:inset-auto sm:mt-6 sm:min-h-[50vh] sm:flex-1">
      {/* key: a new element for each photo, so the fade-in runs again. */}
      <Image
        key={current.id}
        src={current.url}
        alt={current.caption || current.albumTitle}
        fill
        loading="eager"
        sizes="100vw"
        onLoad={
          isFirst
            ? // Wait two frames, so the browser paints the clipped state
              // before the wipe starts (also for a cached photo).
              () => requestAnimationFrame(() => requestAnimationFrame(() => setFirstLoaded(true)))
            : undefined
        }
        className={`object-contain ${isFirst ? revealClass(firstLoaded) : "animate-fade-in"}`}
      />
      {/* Load the next photo in the background, so it shows at once. */}
      {next && (
        <Image
          key={`preload-${next.id}`}
          src={next.url}
          alt=""
          aria-hidden="true"
          fill
          loading="eager"
          sizes="100vw"
          className="invisible object-contain"
        />
      )}
    </div>
  );
}
