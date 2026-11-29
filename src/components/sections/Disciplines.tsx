"use client";

import { motion } from "framer-motion";
import { useLayoutEffect, useRef } from "react";

import { neueHaasDisplay } from "@/components/home-hero/fonts";

/**
 * The screen after the hero, from the supplied design (on pure black, not
 * the site's #080808, as the design is): what the work is, five lines in
 * red low on a black page, and a line of white at the foot. The top of the
 * page is left empty: the hero's knight runs down into it (see HomeHero's
 * bleed).
 *
 * Each line runs across the page in an endless loop, the first to the
 * right, the next to the left, and so on, all at the same speed: it slides
 * out at one edge as it comes back in at the other. Its copies are a
 * screen's width apart, so each line is seen once, as in the design. They
 * start from the design's composition (lines set alternately from the left
 * and right edges) and run on from there. The lines always run (on request,
 * also where the device asks for less motion).
 *
 * Measured from the 2000 × 1125 design and set in units of --u (1vw on a
 * wide screen, so it scales with the window as the design does; larger on
 * phones, where the lines would otherwise be too small to read): Benzin
 * Medium with a cap height of 75 px there, the lines 110.5 px apart, the
 * last line's baseline 156 px above the foot, the white line's 34 px (set 35% smaller than the design's, on request).
 */
const LINES: { text: string; side: "left" | "right"; inset: number }[] = [
  // where the line stands in the design, from its own edge of the page, in --u (the design's ink edge less the letter's side bearing)
  { text: "Art Direction", side: "left", inset: 1.85 },
  { text: "Illustration", side: "right", inset: 1.43 },
  { text: "Graphic Design", side: "left", inset: 1.75 },
  { text: "Apparel Design", side: "right", inset: 0.88 },
  { text: "Brand Design", side: "left", inset: 4.35 },
];
/** the type size, in --u (75 px caps on the 2000 px design) */
const TYPE = 5.068;
/** copies on a marquee strip: two halves of two, each copy (with its space) at least a screen wide */
const COPIES = 4;
/** the least space after each copy, in ems (on a screen narrower than the line) */
const GAP_EM = 1;
/** how fast the lines run, in --u per second */
const SPEED = 6;

/**
 * One line as a marquee: a strip of identical copies, moved by half its
 * length and round again, forever (the end of each pass is the start of the
 * next). Each copy is followed by the rest of a screen's width, so one copy
 * is seen at a time; the strip's length sets the duration, so every line
 * runs at SPEED.
 *
 * The strip is measured once its letters are in, and again whenever the
 * page or the letters change size (a resize, a turn of the phone, the font
 * arriving late). The first time, it starts with a copy exactly where the
 * design sets the line; after that it carries on from where it had got to,
 * never restarting.
 */
function MarqueeLine({ text, side, inset, index }: { text: string; side: "left" | "right"; inset: number; index: number }) {
  const strip = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = strip.current;
    const row = el?.parentElement;
    if (!el || !row) return;
    const copies = Array.from(el.children) as HTMLElement[];
    // the first line runs right, the next left, and so on
    const rightwards = index % 2 === 0;
    const frames = rightwards
      ? [{ transform: "translateX(-50%)" }, { transform: "translateX(0)" }]
      : [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }];
    let run: Animation | null = null;
    let measured = "";

    const fit = () => {
      const copy = copies[0];
      if (!copy) return;
      const style = getComputedStyle(copy);
      const em = parseFloat(style.fontSize);
      // the word alone: the copy less its space
      const word = copy.getBoundingClientRect().width - parseFloat(style.paddingRight);
      const width = row.clientWidth;
      if (!(em > 0 && word > 0 && width > 0)) return;
      // nothing that matters has changed: leave it running
      const size = `${word.toFixed(1)}|${width}|${em}`;
      if (size === measured) return;
      measured = size;

      const u = em / TYPE;
      // one copy and its space: a screen's width
      const item = Math.max(word + GAP_EM * em, width);
      for (const c of copies) c.style.paddingRight = `${item - word}px`;
      const duration = ((2 * item) / (SPEED * u)) * 1000;

      // how far through a pass to start
      let progress: number;
      if (run) {
        // re-measured: carry on from the same point
        const timing = run.effect?.getTiming().duration;
        progress = typeof timing === "number" && timing > 0 ? (Number(run.currentTime ?? 0) / timing) % 1 : 0;
        run.cancel();
      } else {
        // the first time: a copy where the design puts the line's first letter
        const at = side === "left" ? inset * u : width - inset * u - word;
        // the strip's offset that puts a copy there, within one copy's length behind the start
        const offset = at - item * Math.ceil(at / item);
        progress = (rightwards ? 1 + offset / (2 * item) : -offset / (2 * item)) % 1;
      }
      run = el.animate(frames, { duration, iterations: Infinity, easing: "linear" });
      run.currentTime = progress * duration;
      el.style.visibility = "visible";
    };

    fit();
    // the page's width, and the letters' (they change size when the font comes in)
    const watch = new ResizeObserver(fit);
    watch.observe(row);
    watch.observe(copies[0]);
    document.fonts?.ready.then(fit);
    return () => {
      watch.disconnect();
      run?.cancel();
    };
  }, [side, inset, index]);

  return (
    <li className="relative w-full overflow-hidden">
      <span className="sr-only">{text}</span>
      {/* hidden until its timing is set, so it never shows from the wrong place */}
      <div ref={strip} aria-hidden className="flex w-max will-change-transform" style={{ visibility: "hidden" }}>
        {Array.from({ length: COPIES }, (_, i) => (
          <span key={i} style={{ paddingRight: `${GAP_EM}em` }}>
            {text}
          </span>
        ))}
      </div>
    </li>
  );
}

export function Disciplines() {
  return (
    <div
      aria-label="Disciplines"
      role="group"
      className="relative h-[100svh] w-full overflow-hidden bg-[#000] [--u:1.6vw] min-[721px]:[--u:1vw]"
    >
      {/* the lines: 5.068u type, 5.525u apart; the last baseline 7.8u above the foot */}
      <motion.ul
        className="font-accent absolute inset-x-0 bottom-[calc(var(--u)*7.216)] flex flex-col text-[calc(var(--u)*5.068)] leading-[calc(var(--u)*5.525)] font-medium whitespace-nowrap text-[#fc2d2d] uppercase max-[720px]:bottom-[calc(var(--u)*7.216+14svh)]"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.9, ease: "easeOut" }}
      >
        {LINES.map((line, i) => (
          <MarqueeLine key={line.text} text={line.text} side={line.side} inset={line.inset} index={i} />
        ))}
      </motion.ul>
      <p
        className={`${neueHaasDisplay.className} absolute inset-x-0 bottom-[calc(var(--u)*1.522)] text-center text-[max(8px,calc(var(--u)*1.2025))] leading-none font-medium text-white max-[720px]:bottom-[calc(var(--u)*1.522+14svh)]`}
      >
        creating what people remember...
      </p>
    </div>
  );
}
