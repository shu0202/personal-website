"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { nav, site } from "@/site.config";

const base = "rounded-full px-3 py-1.5 text-sm sm:px-4";
const idle = base;
const active = `${base} text-neutral-500`;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    // Phones: the name, then the nav under it, both on the left edge.
    // Wider screens: the name on the left, the nav on the right.
    <header className="flex w-full flex-col items-start gap-2 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-14">
      <Link href="/" className="text-lg tracking-tight whitespace-nowrap">
        {site.name}
      </Link>

      {/* -ml-3 lines the first link's text up with the name above it. */}
      <nav aria-label="Main" className="-ml-3 flex flex-wrap items-center gap-1 sm:ml-0">
        {nav.map((item) => {
          const isActive =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            // Album pages belong to the gallery.
            (item.href === "/gallery" && pathname.startsWith("/albums/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={isActive ? active : idle}
            >
              {item.label}
            </Link>
          );
        })}
        <a
          href={site.instagram}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram (opens in a new tab)"
          className={`${idle} flex items-center gap-1.5`}
        >
          <InstagramIcon />
          <span className="hidden sm:inline">Instagram</span>
        </a>
      </nav>
    </header>
  );
}

function InstagramIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}
