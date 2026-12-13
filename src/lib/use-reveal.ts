"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Time between two photos that appear one after the other.
const STAGGER_MS = 120;

// Wipe from top to bottom, like a garage door that closes:
// the bottom edge of the clip moves down to show the photo.
export function revealClass(visible: boolean) {
  return `transition-[clip-path] duration-900 ease-[cubic-bezier(0.76,0,0.24,1)] motion-reduce:transition-none ${
    visible ? "[clip-path:inset(0_0_0_0)]" : "[clip-path:inset(0_0_100%_0)]"
  }`;
}

// Items appear one by one in order, each after its photo has
// loaded. A photo that is off screen does not stop the photos after it:
// it appears when it has loaded.
export function useReveal(count: number) {
  const [loaded, setLoaded] = useState<boolean[]>(() => new Array(count).fill(false));
  const [inView, setInView] = useState<(boolean | undefined)[]>(() => new Array(count).fill(undefined));
  const [shown, setShown] = useState(0);
  // Photos that were on screen at least once. A photo below the fold
  // appears when you scroll to it.
  const [seen, setSeen] = useState<boolean[]>(() => new Array(count).fill(false));
  // Photos near the screen. The browser does not lazy-load an image that is
  // fully clipped (hidden by the wipe), so the hook starts the load itself.
  const [near, setNear] = useState<boolean[]>(() => new Array(count).fill(false));
  const observer = useRef<IntersectionObserver | null>(null);
  const nearObserver = useRef<IntersectionObserver | null>(null);
  const indexOf = useRef(new Map<Element, number>());

  // Ref callbacks run on each render: only set state the first time.
  const loadedOnce = useRef(new Set<number>());
  const markLoaded = useCallback((i: number) => {
    if (loadedOnce.current.has(i)) return;
    loadedOnce.current.add(i);
    setLoaded((prev) => prev.map((v, j) => v || j === i));
  }, []);

  useEffect(() => {
    observer.current = new IntersectionObserver(
      (entries) => {
        setSeen((prev) => {
          const newlySeen = entries
            .filter((e) => e.isIntersecting)
            .map((e) => indexOf.current.get(e.target)!)
            .filter((j) => !prev[j]);
          if (newlySeen.length === 0) return prev;
          const next = [...prev];
          for (const j of newlySeen) next[j] = true;
          return next;
        });
        setInView((prev) => {
          const changed = entries.filter((e) => prev[indexOf.current.get(e.target)!] !== e.isIntersecting);
          // No change: keep the same array, so React does not render again.
          if (changed.length === 0) return prev;
          const next = [...prev];
          for (const e of changed) next[indexOf.current.get(e.target)!] = e.isIntersecting;
          return next;
        });
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    nearObserver.current = new IntersectionObserver(
      (entries) =>
        setNear((prev) => {
          const newlyNear = entries
            .filter((e) => e.isIntersecting)
            .map((e) => indexOf.current.get(e.target)!)
            .filter((j) => !prev[j]);
          if (newlyNear.length === 0) return prev;
          const next = [...prev];
          for (const j of newlyNear) next[j] = true;
          return next;
        }),
      { rootMargin: "100% 0px" },
    );
    indexOf.current.forEach((_, el) => {
      observer.current!.observe(el);
      nearObserver.current!.observe(el);
    });
    return () => {
      observer.current?.disconnect();
      nearObserver.current?.disconnect();
    };
  }, []);

  const observe = useCallback((i: number, el: Element | null) => {
    if (!el) return;
    indexOf.current.set(el, i);
    observer.current?.observe(el);
    nearObserver.current?.observe(el);
    return () => {
      indexOf.current.delete(el);
      observer.current?.unobserve(el);
      nearObserver.current?.unobserve(el);
    };
  }, []);

  useEffect(() => {
    if (shown >= count) return;
    const ready = loaded[shown];
    const offScreen = inView[shown] === false;
    if (!ready && !offScreen) return; // Wait for this photo.
    // Off screen photos are skipped at once; visible photos appear one by one.
    const delay = shown === 0 || offScreen ? 0 : STAGGER_MS;
    const t = setTimeout(() => setShown((s) => s + 1), delay);
    return () => clearTimeout(t);
  }, [shown, count, loaded, inView]);

  const isVisible = (i: number) => i < shown && loaded[i] && seen[i];
  // Use as the image "loading" value: "eager" starts the load at once.
  const loadingFor = (i: number, eager: boolean) => (eager || near[i] ? "eager" : "lazy");
  return { isVisible, loadingFor, markLoaded, observe };
}
