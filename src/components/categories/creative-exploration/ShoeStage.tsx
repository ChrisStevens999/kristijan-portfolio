"use client";

import { useInView, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRef } from "react";

// WebGL: client-only
const ShoeScene = dynamic(() => import("./ShoeScene").then((m) => m.ShoeScene), { ssr: false });

/**
 * A black panel with the shoe in 3D turning in it (see ShoeScene); it draws
 * only while on screen. The caller sizes it (className).
 */
export function ShoeStage({ label, className = "" }: { label: string; className?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const onScreen = useInView(stage);
  const reducedMotion = Boolean(useReducedMotion());
  return (
    <div ref={stage} role="img" aria-label={label} className={`relative w-full touch-pan-y ${className}`}>
      <ShoeScene running={onScreen} reducedMotion={reducedMotion} />
    </div>
  );
}
