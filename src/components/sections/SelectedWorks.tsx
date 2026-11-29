import { getCategoryBySlug, getSelectedWorks } from "@/lib/content";

import { SelectedWorksCarousel } from "./SelectedWorksCarousel";
import { Disciplines } from "./Disciplines";

/**
 * 04_CONTENT_ARCHITECTURE.md: a curated collection, not a complete archive.
 * Opens with the disciplines screen (see Disciplines), which the hero's
 * knight runs down into.
 *
 * The homepage snaps one section per gesture (see globals.css): the
 * disciplines screen is a full-screen stop of its own, then the work itself plays as one
 * full-screen stop on pure black — an endlessly cycling carousel (see
 * SelectedWorksCarousel) rather than one scroll per image.
 */
export function SelectedWorks() {
  const works = getSelectedWorks();
  if (works.length === 0) return null;

  return (
    <section id="selected-works" className="relative bg-black">
      <Disciplines />
      <SelectedWorksCarousel
        works={works.map((project) => ({
          slug: project.slug,
          href: project.href ?? `/projects/${project.slug}`,
          title: project.title,
          category: getCategoryBySlug(project.category)?.title ?? "",
          cover: project.featuredCover ?? project.cover,
        }))}
      />
    </section>
  );
}
