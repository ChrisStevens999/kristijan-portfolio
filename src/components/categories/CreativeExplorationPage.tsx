import { NikeExploration } from "@/components/categories/creative-exploration/NikeExploration";
import type { Category } from "@/content/types";

/**
 * Creative Exploration: personal projects and interests, all on this one
 * page, one after another, on pure black (see content/creative-exploration).
 * For now only the Nike Air Jordan 1 redesign.
 *
 * The Cyclops Sculpture is taken off this page for now, on request; its own
 * page (/projects/cyclops-sculpture) and files are kept, to bring it back.
 */
export function CreativeExplorationPage({ category }: { category: Category }) {
  return (
    <main className="flex min-h-screen flex-col bg-[#000] text-off-white">
      <h1 className="sr-only">{category.title}</h1>
      <NikeExploration />
    </main>
  );
}
