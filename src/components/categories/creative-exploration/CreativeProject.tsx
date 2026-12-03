import type { ReactNode } from "react";

import { ProjectExitNav } from "@/components/ui/ProjectExitNav";
import type { Category, Project } from "@/content/types";

/**
 * The page of a Creative Exploration project (the Nike project,
 * Illustration Process): the project itself on pure black, which sets its
 * own heading, then the two exit doors every project ends with (back to
 * Creative Exploration, on to the next project in it).
 */
export function CreativeProject({ category, nextProject, children }: { category?: Category; nextProject?: Project; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col bg-[#000] text-off-white">
      {children}
      <ProjectExitNav category={category} nextProject={nextProject} />
    </main>
  );
}
