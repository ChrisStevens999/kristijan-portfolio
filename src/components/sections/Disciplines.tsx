"use client";

import { motion, useReducedMotion } from "framer-motion";

import { neueHaasDisplay } from "@/components/home-hero/fonts";

/**
 * The screen after the hero, from the supplied design (on pure black, not
 * the site's #080808, as the design is): what the work is,
 * five lines in red set alternately from the left and right edges, low on
 * a black page, and a line of white at the foot. The top of the page is
 * left empty: the hero's knight runs down into it (see HomeHero's bleed).
 *
 * Measured from the 2000 × 1125 design and set in units of --u (1vw on a
 * wide screen, so it scales with the window as the design does; larger on
 * phones, where the lines would otherwise be too small to read): Benzin
 * Medium with a cap height of 75 px there, the lines 110.5 px apart, the
 * last line's baseline 156 px above the foot, the white line's 34 px.
 */
const LINES: { text: string; side: "left" | "right"; inset: number }[] = [
  // inset: from the line's own edge of the page, in --u (the design's ink edge less the letter's side bearing)
  { text: "Art Direction", side: "left", inset: 1.85 },
  { text: "Illustration", side: "right", inset: 1.43 },
  { text: "Graphic Design", side: "left", inset: 1.75 },
  { text: "Apparel Design", side: "right", inset: 0.88 },
  { text: "Brand Design", side: "left", inset: 4.35 },
];

export function Disciplines() {
  const reducedMotion = Boolean(useReducedMotion());
  return (
    <div
      aria-label="Disciplines"
      role="group"
      className="relative h-[100svh] w-full snap-start snap-always overflow-hidden bg-[#000] [--u:1.6vw] min-[721px]:[--u:1vw]"
    >
      {/* the lines: 5.068u type (75 px caps on the 2000 px design), 5.525u apart; the last baseline 7.8u above the foot */}
      <ul className="font-accent absolute inset-x-0 bottom-[calc(var(--u)*7.216)] flex flex-col text-[calc(var(--u)*5.068)] leading-[calc(var(--u)*5.525)] font-medium whitespace-nowrap text-[#fc2d2d] uppercase max-[720px]:bottom-[calc(var(--u)*7.216+14svh)]">
        {LINES.map((line, i) => (
          <motion.li
            key={line.text}
            className={line.side === "left" ? "self-start" : "self-end"}
            style={line.side === "left" ? { marginLeft: `calc(var(--u) * ${line.inset})` } : { marginRight: `calc(var(--u) * ${line.inset})` }}
            initial={reducedMotion ? false : { opacity: 0, x: line.side === "left" ? -32 : 32 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.9, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}
          >
            {line.text}
          </motion.li>
        ))}
      </ul>
      <p
        className={`${neueHaasDisplay.className} absolute inset-x-0 bottom-[calc(var(--u)*1.415)] text-center text-[max(12px,calc(var(--u)*1.85))] leading-none font-medium text-white max-[720px]:bottom-[calc(var(--u)*1.415+14svh)]`}
      >
        creating what people remember...
      </p>
    </div>
  );
}
