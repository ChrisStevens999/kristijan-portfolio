"use client";

import { useInView, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { preload } from "react-dom";

import { cattedrale, neueHaasDisplay } from "@/components/home-hero/fonts";
import { LoadingBar } from "@/components/home-hero/LoadingBar";
import { markOpeningPlayed, openingPlayed } from "@/components/home-hero/opening";

// WebGL — client-only.
const HeroScene = dynamic(() => import("@/components/home-hero/HeroScene").then((m) => m.HeroScene), { ssr: false });

/** kept in step with HeroScene's HERO_MODEL (not imported from it: that would pull three.js into this chunk) */
const MODEL = "/home-hero/knight.glb";
/** the big word behind the figure (in Cattedrale) */
const TITLE = "PORTFOLIO";
/** the word's red (HeroScene's TITLE_RED), also the mark's */
const RED = "#fc2d2d";
/** how far the knight runs on into the next screen, as a share of the hero's height (it fades out over that distance) */
const BLEED = 0.4;
/** how the plastic texture darkens towards the foot of the hero: untouched to 42%, from 85% pure black, as the next screen is */
const DARKEN =
  "linear-gradient(to bottom, transparent 42%, rgba(0,0,0,0.07) 45%, rgba(0,0,0,0.18) 50%, rgba(0,0,0,0.34) 55%, rgba(0,0,0,0.47) 60%, rgba(0,0,0,0.67) 65%, rgba(0,0,0,0.77) 70%, rgba(0,0,0,0.88) 75%, rgba(0,0,0,0.97) 80%, #000 85%)";

/**
 * The homepage's opening, from the supplied design (rose-knight-portfolio.zip):
 * one full screen of the Rose Knight in 3D (see HeroScene) on a dark plastic
 * texture, the "Chris Stevens" mark top left and the menu top right. Sizes
 * are in vw, from the 1920 × 1080 design, so the layout scales with the
 * window; phones get fixed sizes.
 *
 * It is a section of the page, the first snap stop, and the page scrolls on
 * from it; the mark and menu scroll away with it. The knight is not cut off
 * at its foot: it runs on into the top of the next screen (the disciplines,
 * on black), fading out, while the hero's plastic texture fades to that
 * black. The scene draws only while some of it is on screen.
 *
 * Until the knight is up, the screen is red with a black loading bar and
 * count (see LoadingBar), following the download. Then the opening: the
 * loading screen fades to a dark hero, the word flickers on like a neon sign
 * and the knight's lights come up (see HeroScene); the mark and the menu
 * come in last. The opening plays once per load of the site (the first
 * visit, or a reload): coming back to the homepage from another page, the
 * hero is simply there (see opening.ts).
 */
export function HomeHero() {
  const stage = useRef<HTMLDivElement>(null);
  const onScreen = useInView(stage);
  const reducedMotion = Boolean(useReducedMotion());
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  // the knight's download, for the loading bar (it never goes back)
  const loaded = useRef(0);
  const onProgress = useCallback((share: number) => {
    loaded.current = Math.max(loaded.current, share);
  }, []);
  // the bar has reached 100 %: the loading screen fades out
  // whether the opening plays: not when it already has since the site was loaded
  const [opening] = useState(() => !openingPlayed());
  const [loadedIn, setLoadedIn] = useState(() => !opening);
  const onLoadedIn = useCallback(() => {
    markOpeningPlayed();
    setLoadedIn(true);
  }, []);

  // the model starts downloading with the page, not after the 3D code has loaded
  preload(MODEL, { as: "fetch", crossOrigin: "anonymous" });

  // the mark and the menu come in as the knight's lights finish coming up
  const OPENING_END = `transition-opacity duration-[1200ms] ease-out ${loadedIn ? (opening ? "opacity-100 delay-[3000ms]" : "opacity-100") : "opacity-0"}`;
  const link = "whitespace-nowrap transition-colors duration-200 hover:text-[#fc2d2d] focus-visible:text-[#fc2d2d] focus-visible:outline-none";

  return (
    <section
      aria-label="Portfolio: a knight in black chrome, painted with graffiti and crowned with roses, in 3D"
      className={`${neueHaasDisplay.className} relative h-[100svh] w-full z-10 snap-start overflow-x-clip [scroll-margin-bottom:100svh] bg-[#060606] bg-cover bg-center bg-no-repeat text-[12px] leading-none font-medium text-white uppercase min-[721px]:text-[1.14vw]`}
      style={{ backgroundImage: "url('/home-hero/bg-plastic.webp')" }}
    >
      {/* the plastic texture darkens from mid-screen to the next screen's pure black, under the word and the knight (the curve measured from the supplied design) */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: DARKEN }} />
      <div ref={stage} className="absolute inset-x-0 top-0" style={{ height: `${(1 + BLEED) * 100}%` }}>
        <HeroScene
          title={TITLE}
          titleFamily={cattedrale.style.fontFamily}
          bleed={BLEED}
          reducedMotion={reducedMotion}
          running={onScreen}
          start={loadedIn}
          instant={!opening}
          onReady={onReady}
          onProgress={onProgress}
        />
      </div>

      <Link
        href="/"
        className={`${cattedrale.className} ${OPENING_END} absolute top-5 left-5 z-10 text-[18px] leading-none min-[721px]:top-[4.865vw] min-[721px]:left-[7.03vw] min-[721px]:text-[1.4vw]`}
        style={{ color: RED }}
      >
        Chris
        <br />
        Stevens
      </Link>
      <nav
        aria-label="Main"
        className={`${OPENING_END} absolute top-[34px] right-5 z-10 flex -translate-y-1/2 items-center gap-4 min-[721px]:top-[6.09vw] min-[721px]:right-[7.19vw] min-[721px]:gap-0`}
      >
        <Link href="/#explore-by-category" className={link}>
          Projects
        </Link>
        <Link href="/#about" className={`${link} min-[721px]:ml-[3.4vw]`}>
          About
        </Link>
        <Link href="/contact" className={`${link} min-[721px]:ml-[4.07vw]`}>
          Contact
        </Link>
        <span className="whitespace-nowrap min-[721px]:ml-[3.98vw]">© 2026</span>
      </nav>

      {opening ? (
        <div
          className={`pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[#fc2d2d] transition-opacity duration-[700ms] ease-out ${loadedIn ? "opacity-0" : "opacity-100"}`}
        >
          <LoadingBar loaded={loaded} ready={ready} reducedMotion={reducedMotion} onDone={onLoadedIn} />
        </div>
      ) : null}
    </section>
  );
}
