"use client";

import { useInView, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRef } from "react";

// WebGL: client-only
const ShoeScene = dynamic(() => import("./ShoeScene").then((m) => m.ShoeScene), { ssr: false });

/** One screen of black with the shoe in 3D in it (see ShoeScene); it draws only while on screen. */
export function ShoeHero({ label }: { label: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const onScreen = useInView(stage);
  const reducedMotion = Boolean(useReducedMotion());
  return (
    <div ref={stage} role="img" aria-label={label} className="relative h-[100svh] w-full touch-pan-y">
      <ShoeScene running={onScreen} reducedMotion={reducedMotion} />
    </div>
  );
}
