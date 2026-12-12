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
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-6">
      <Link href="/" className="text-lg tracking-tight whitespace-nowrap">
        {site.name}
      </Link>

      <nav aria-label="Main" className="-mr-3 ml-auto flex items-center gap-1 sm:mr-0">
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
