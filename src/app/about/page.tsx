import type { Metadata } from "next";
import { site } from "@/site.config";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <p className="max-w-2xl pt-4 text-neutral-500">
      Hi, I am {site.name}. More about me is coming soon.
    </p>
  );
}
