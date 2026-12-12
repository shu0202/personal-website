"use client";

import { usePathname } from "next/navigation";
import { site } from "@/site.config";

export function SiteFooter() {
  // The home page shows only the header.
  if (usePathname() === "/") return null;

  return (
    <footer className="mx-auto w-full max-w-6xl px-6 py-8 text-sm text-neutral-500">
      © {site.name}
    </footer>
  );
}
