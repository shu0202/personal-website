import Image from "next/image";
import type { Project } from "@/lib/projects";

// Same layout as AlbumGrid: one per row on phones, 4 equal columns on larger
// screens, with the title below the icon on hover (or keyboard focus).
// Each card opens the project's own page (GitHub or product page) in a new tab.
export function ProjectGrid({ projects }: { projects: Project[] }) {
  return (
    <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-4 sm:gap-y-6 sm:pt-10">
      {projects.map((project) => (
        <a
          key={project.slug}
          href={project.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${project.title} (opens in a new tab)`}
          className="group block"
        >
          <div className="sm:flex sm:aspect-[11/13] sm:flex-col sm:px-[8%] sm:pt-[8%] sm:group-hover:bg-neutral-100 sm:group-focus-visible:bg-neutral-100 dark:sm:group-hover:bg-neutral-900 dark:sm:group-focus-visible:bg-neutral-900">
            <div className="flex items-center justify-center sm:relative sm:min-h-0 sm:flex-1">
              <Image
                src={project.icon}
                width={512}
                height={512}
                alt={project.title}
                unoptimized
                loading="eager"
                className={`aspect-square w-1/2 rounded-[22%] object-cover sm:w-[70%] ${
                  project.pixelated ? "[image-rendering:pixelated]" : ""
                }`}
              />
            </div>
            <p className="hidden truncate py-3 text-center text-xs sm:invisible sm:block sm:group-hover:visible sm:group-focus-visible:visible">
              {project.title} ↗
            </p>
          </div>
          {/* Phone: the title always shows below the icon. */}
          <p className="mt-2 text-center text-sm sm:hidden">{project.title} ↗</p>
        </a>
      ))}
    </div>
  );
}
