import type { Metadata } from "next";
import { about, type AboutLine } from "@/content/about";

export const metadata: Metadata = { title: "About" };

// One centered text column. Blocks have one empty line between them.
// Headings use the same size and weight as the text.
function Line({ line }: { line: AboutLine }) {
  if (typeof line === "string") return <li>{line}</li>;
  const external = /^https?:\/\//.test(line.href);
  return (
    <li>
      <a
        href={line.href}
        className="text-neutral-500"
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...(line.download ? { download: "" } : {})}
      >
        {line.label}
      </a>
    </li>
  );
}

function Block({ heading, lines }: { heading?: string; lines: AboutLine[] }) {
  if (lines.length === 0) return null;
  return (
    <section>
      {heading && <h2>{heading}</h2>}
      <ul>
        {lines.map((line, i) => (
          <Line key={i} line={line} />
        ))}
      </ul>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="mx-auto flex w-full max-w-[826px] flex-col gap-6 pt-10 text-base leading-6 sm:gap-10 sm:pt-16 sm:text-xl sm:leading-8">
      <Block lines={about.intro} />
      <Block lines={about.bio} />
      {about.sections.map((s) => (
        <Block key={s.heading} heading={s.heading} lines={s.lines} />
      ))}
    </div>
  );
}
