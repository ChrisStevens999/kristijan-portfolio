"use client";

import { useInView, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { preload } from "react-dom";

import { cattedrale } from "@/components/home-hero/fonts";

// WebGL — client-only.
const HeroScene = dynamic(() => import("@/components/home-hero/HeroScene").then((m) => m.HeroScene), { ssr: false });

/** kept in step with HeroScene's HERO_MODEL (not imported from it: that would pull three.js into this chunk) */
const MODEL = "/home-hero/knight.glb";
/** the big word behind the figure, and its lettering as a canvas font */
const TITLE = "Portfolio";
const TITLE_FONT = `400 620px ${cattedrale.style.fontFamily}`;

/** film grain, over the render and under the interface text */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.95' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/**
 * The homepage's opening: one full screen of the Rose Knight in 3D (see
 * HeroScene), with the film grain and vignette of the supplied hero page
 * over it. It takes the place of the Intro sequence that used to play over
 * the homepage: this is a section of the page itself, the first snap stop,
 * and the page scrolls on from it.
 *
 * The scene draws only while the hero is on screen. Until the model is up
 * the screen is the hero's own black with a "Loading" line, so the first
 * paint is already the hero.
 */
export function HomeHero() {
  const section = useRef<HTMLElement>(null);
  const onScreen = useInView(section);
  const reducedMotion = Boolean(useReducedMotion());
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  // the model starts downloading with the page, not after the 3D code has loaded
  preload(MODEL, { as: "fetch", crossOrigin: "anonymous" });

  const onwards = () =>
    section.current?.nextElementSibling?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });

  return (
    <section
      ref={section}
      aria-label="Portfolio: a knight in polished steel, crowned with roses, in 3D"
      className="relative h-[100svh] w-full snap-start snap-always overflow-hidden bg-[#050505]"
    >
      <div className="absolute inset-0">
        <HeroScene title={TITLE} titleFont={TITLE_FONT} reducedMotion={reducedMotion} running={onScreen} onReady={onReady} />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(0, 0, 0, 0.62) 100%)" }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.22] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />

      <p
        role="status"
        className={`font-accent pointer-events-none absolute inset-0 grid place-items-center bg-[#050505] text-[0.65rem] tracking-[0.3em] text-off-white/70 uppercase transition-opacity duration-[900ms] ease-out ${ready ? "opacity-0" : "opacity-100"}`}
      >
        {ready ? "" : "Loading"}
      </p>

      <div
        className={`font-accent absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 px-5 pb-6 text-[0.6rem] leading-relaxed tracking-[0.25em] text-off-white/75 uppercase transition-opacity delay-700 duration-700 sm:px-8 sm:pb-8 sm:text-[0.65rem] ${ready ? "opacity-100" : "opacity-0"}`}
      >
        <button
          type="button"
          onClick={onwards}
          className="cursor-pointer uppercase hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-off-white focus-visible:outline-solid"
        >
          Scroll <span aria-hidden>↓</span>
        </button>
        <p className="pointer-events-none text-right">
          Drag to spin<span className="max-sm:hidden"> · double-click to reset</span>
        </p>
      </div>
    </section>
  );
}
