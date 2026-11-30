import Image from "next/image";
import Link from "next/link";

import { NikeExploration } from "@/components/categories/creative-exploration/NikeExploration";
import type { Category, Project } from "@/content/types";

/**
 * Creative Exploration: personal projects and interests, all on this one
 * page, one after another, on pure black (see content/creative-exploration).
 * The Nike Air Jordan 1 redesign comes first.
 *
 * The projects that still have pages of their own (the Cyclops Sculpture)
 * follow as before, as a cover that opens the project, until they too are
 * set out here.
 */
export function CreativeExplorationPage({ category, projects }: { category: Category; projects: Project[] }) {
  return (
    <main className="flex min-h-screen flex-col bg-[#000] text-off-white">
      <h1 className="sr-only">{category.title}</h1>
      <NikeExploration />

      {projects.map((project) => (
        <Link
          key={project.slug}
          href={`/projects/${project.slug}`}
          className="group relative flex h-[80vh] w-full items-end overflow-hidden sm:h-screen"
        >
          <Image
            src={project.cover.src}
            alt={project.cover.alt}
            fill
            sizes="100vw"
            quality={95}
            placeholder={typeof project.cover.src === "string" ? "empty" : "blur"}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative px-6 pb-16 sm:px-10 lg:px-16 lg:pb-20">
            <h2 className="font-sans text-4xl font-bold sm:text-6xl">{project.title}</h2>
            <p className="mt-3 max-w-[28rem] text-off-white/80">{project.summary}</p>
          </div>
        </Link>
      ))}
    </main>
  );
}
