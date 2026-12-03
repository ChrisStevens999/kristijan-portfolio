import Image from "next/image";
import Link from "next/link";

import type { Category, Project } from "@/content/types";

/**
 * The "PROJECTS" grid look for a category's listing, from the reference
 * supplied for Illustration: a big category heading top-left, a small red
 * personal mark top-right, then one portrait tile per project (red
 * "Project N" kicker, bold title, bold two-line summary underneath).
 *
 * Two tones of the same layout:
 *  - "light" (Illustration, as the reference): off-white ground, black type,
 *    the site's red;
 *  - "dark" (Creative Exploration, on request): pure black ground, off-white
 *    type, and the homepage's brighter red, which the site's own deep red is
 *    too dark to read in on black.
 *
 * The other categories keep the original minimal listing (see
 * [slug]/page.tsx) until their own look is designed.
 */
const TONES = {
  light: { page: "bg-off-white text-black", accent: "text-red" },
  dark: { page: "bg-[#000] text-off-white", accent: "text-[#fc2d2d]" },
};

export function CategoryProjectsGrid({
  category,
  projects,
  tone = "light",
}: {
  category: Category;
  projects: Project[];
  tone?: keyof typeof TONES;
}) {
  const { page, accent } = TONES[tone];
  return (
    <main className={`flex min-h-screen flex-col ${page}`}>
      <div className="flex items-start justify-between gap-6 px-6 pt-32 pb-16 sm:px-10 lg:px-16">
        {/* sized to the viewport on phones, so the title and the name mark
            beside it always fit the width */}
        <h1 className="min-w-0 font-sans text-[clamp(1.4rem,7vw,2.25rem)] leading-none font-bold uppercase sm:text-6xl lg:text-7xl">
          {category.title} Projects
        </h1>
        <Link
          href="/"
          className={`font-sans ${accent} shrink-0 text-right text-xs leading-tight font-bold uppercase sm:text-sm`}
        >
          Chris
          <br />
          Stevens
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-16 px-6 pb-24 sm:grid-cols-2 sm:px-10 lg:px-16">
        {projects.map((project, index) => {
          const thumbnail = project.categoryThumbnail ?? project.cover;
          const desktopPosition = project.categoryThumbnail?.desktopObjectPosition ?? "50% 50%";
          const mobilePosition = project.categoryThumbnail?.mobileObjectPosition ?? desktopPosition;

          return (
            <Link key={project.slug} href={`/projects/${project.slug}`} className="group flex flex-col">
              <div className="relative aspect-[3/4] w-full overflow-hidden">
                {/* Two stacked images (shown/hidden by breakpoint), same
                    reasoning as PanelSequence — object-position comes from
                    content data, which Tailwind can't turn into a static
                    utility class. */}
                <Image
                  src={thumbnail.src}
                  alt={thumbnail.alt}
                  fill
                  sizes="(min-width: 640px) 50vw, 100vw"
                  placeholder={typeof thumbnail.src === "string" ? "empty" : "blur"}
                  style={{ objectPosition: mobilePosition }}
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] sm:hidden"
                />
                <Image
                  src={thumbnail.src}
                  alt={thumbnail.alt}
                  fill
                  sizes="(min-width: 640px) 50vw, 100vw"
                  placeholder={typeof thumbnail.src === "string" ? "empty" : "blur"}
                  style={{ objectPosition: desktopPosition }}
                  className="hidden object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] sm:block"
                />
              </div>
              <p className={`font-accent ${accent} mt-6 text-sm font-bold uppercase`}>
                Project {index + 1}
              </p>
              <h2 className="font-sans mt-1 text-xl font-bold uppercase sm:text-2xl">
                {project.categoryTitle ?? project.title}
              </h2>
              <p className="font-sans mt-2 max-w-[22ch] text-sm font-bold uppercase sm:text-base">
                {project.summary}
              </p>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
