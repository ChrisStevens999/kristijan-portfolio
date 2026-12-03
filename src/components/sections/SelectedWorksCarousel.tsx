"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

export type CarouselWork = {
  slug: string;
  /** where the work opens */
  href: string;
  title: string;
  category: string;
  cover: { src: StaticImageData | string; alt: string };
};

/**
 * Timing and geometry measured off the reference clip (Klickpin "cozy
 * dinner" pin, 720x900):
 *  - a new photo every ~1.67 s: ~0.7 s move, ~1 s hold;
 *  - the move builds slowly and lands fast;
 *  - the current photo is ~78% of the frame width; the NEXT one waits at
 *    half size against the right edge, top-aligned with it; the PREVIOUS
 *    one sits at half size against the left edge, bottom-aligned; ~2% gaps.
 * On each step the next photo grows into the centre while the centre one
 * shrinks down to the bottom-left and the old previous one leaves.
 */
const HOLD_MS = 1000;
const MOVE_S = 0.7;
/** the first move, once the carousel is on screen: sooner than a full hold, so it is seen moving straight away */
const FIRST_HOLD_MS = 600;
const EASE = [0.7, 0, 0.2, 1] as const;
const CENTER_W = 0.783; // × stage width
const CENTER_H = 0.784; // × stage height (max)
const SIDE = 0.5; // side photos, relative to the centre one
const GAP = 0.021; // × stage width

type Box = { x: number; y: number; s: number; o: number };

function geometry(stageW: number, stageH: number) {
  // landscape covers on landscape screens, the reference's portrait cards on phones
  const aspect = stageW >= stageH ? 16 / 9 : 4 / 5;
  let w = stageW * CENTER_W;
  let h = w / aspect;
  if (h > stageH * CENTER_H) {
    h = stageH * CENTER_H;
    w = h * aspect;
  }
  const left = (stageW - w) / 2;
  const top = (stageH - h) / 2;
  const gap = stageW * GAP;
  const sw = w * SIDE;
  const sh = h * SIDE;
  /** position of each slot relative to the current photo (0) */
  const slot = (k: number): Box => {
    if (k === 0) return { x: left, y: top, s: 1, o: 1 };
    if (k === 1) return { x: left + w + gap, y: top, s: SIDE, o: 1 };
    if (k === -1) return { x: left - gap - sw, y: top + h - sh, s: SIDE, o: 1 };
    if (k >= 2) return { x: left + w + gap + sw + gap, y: top, s: SIDE, o: 1 };
    return { x: left - gap - sw - gap - sw, y: top + h - sh, s: SIDE, o: 0 };
  };
  return { w, h, slot };
}

/** One photo. Mounted once and never rebuilt, so it is downloaded and
 *  decoded a single time; `loading="eager"` so a photo waiting off to the
 *  side is ready before it slides in. The same `sizes` in every slot, so the
 *  browser never swaps the file as a card grows or shrinks. */
function Cover({ work }: { work: CarouselWork }) {
  return typeof work.cover.src === "string" ? (
    // eslint-disable-next-line @next/next/no-img-element -- deliberate next/image bypass, see content/projects
    <img src={work.cover.src} alt={work.cover.alt} loading="eager" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
  ) : (
    <Image src={work.cover.src} alt={work.cover.alt} fill sizes="80vw" loading="eager" placeholder="blur" className="object-cover" draggable={false} />
  );
}

export function SelectedWorksCarousel({ works }: { works: CarouselWork[] }) {
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  // `current` grows forever (photo = current mod n); `prev` is where it was
  // one step ago, to tell a card that is sliding from one that is wrapping
  const [pos, setPos] = useState({ current: 0, prev: 0 });
  const [visible, setVisible] = useState(false);
  // Held still only while keyboard focus is inside it (Tab), so the link
  // about to be pressed doesn't move away. Not while the mouse is over it:
  // it fills the screen, so on a desktop the mouse nearly always is, and it
  // would hardly ever run. Not after a click either (a click focuses the
  // link too, and would have stopped it until something else was clicked).
  const [focused, setFocused] = useState(false);
  // whether it has moved since it last came on screen (the first move comes sooner)
  const moved = useRef(false);
  const n = works.length;
  const { current, prev } = pos;
  const go = (delta: number) => setPos((p) => ({ current: p.current + delta, prev: p.current }));

  // The ring needs at least 5 cards (2 hidden, 3 on stage) to loop without a
  // card being in two places at once — repeat the list if there are fewer.
  const cards = useMemo(() => {
    const times = Math.max(1, Math.ceil(5 / Math.max(1, n)));
    return Array.from({ length: n * times }, (_, i) => ({ work: works[i % n], id: `${works[i % n].slug}-${Math.floor(i / n)}` }));
  }, [works, n]);
  const ring = cards.length;
  /** signed distance of card i from the card in the centre, wrapped round the ring */
  const rel = (i: number, centre: number) => {
    const r = (((i - centre) % ring) + ring) % ring;
    return r > ring / 2 ? r - ring : r;
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // autoplay while on screen: hold, move, hold, move… (the first hold short)
  useEffect(() => {
    if (!visible) moved.current = false;
    if (!visible || reduced || focused || n < 2) return;
    const t = setTimeout(
      () => {
        moved.current = true;
        setPos((p) => ({ current: p.current + 1, prev: p.current }));
      },
      moved.current ? HOLD_MS + MOVE_S * 1000 : FIRST_HOLD_MS,
    );
    return () => clearTimeout(t);
  }, [current, visible, reduced, focused, n]);

  const work = works[((current % n) + n) % n];
  const geo = size ? geometry(size.w, size.h) : null;

  return (
    <section
      aria-label="Selected work"
      className="relative flex h-[100svh] snap-start snap-always flex-col overflow-hidden bg-[#000] text-off-white"
      onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      {/* top / bottom captions, like the reference's chrome */}
      <div className="flex shrink-0 items-center justify-between gap-x-4 whitespace-nowrap px-4 pt-5 font-accent text-[0.65rem] uppercase tracking-[0.12em] text-off-white/70 sm:px-8 lg:tracking-[0.25em]">
        <span>Curated</span>
        <span>Selected Work</span>
        <span className="tabular-nums">
          {String(((current % n) + n) % n + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
        </span>
      </div>

      <div ref={stageRef} className="relative min-h-0 flex-1">
        {geo &&
          // Every card stays mounted and is only ever MOVED (transform +
          // opacity), keyed by its own id — nothing is rebuilt as the ring
          // turns, so there is no image reload or decode mid-animation.
          cards.map(({ work: item, id }, i) => {
            const r = rel(i, current);
            const was = rel(i, prev);
            const box = geo.slot(Math.max(-2, Math.min(2, r)));
            const isCenter = r === 0;
            // a card passing round the back of the ring (far left → far
            // right, both hidden) must jump, not sweep across the stage
            const wraps = Math.abs(r - was) > 1;
            return (
              <motion.div
                key={id}
                className="absolute left-0 top-0 origin-top-left overflow-hidden will-change-transform"
                style={{ width: geo.w, height: geo.h, zIndex: isCenter ? 2 : 1 }}
                initial={false}
                animate={{ x: box.x, y: box.y, scale: box.s, opacity: Math.abs(r) > 2 ? 0 : box.o }}
                transition={{ duration: reduced || wraps ? 0 : MOVE_S, ease: EASE }}
              >
                {/* the same element in every slot: in the centre it is the
                    link to the project, at the sides a click brings that
                    photo to the centre instead */}
                <Link
                  href={item.href}
                  className="group absolute inset-0 block"
                  aria-label={`Open ${item.title}`}
                  aria-hidden={!isCenter}
                  tabIndex={isCenter ? 0 : -1}
                  draggable={false}
                  onClick={(e) => {
                    if (isCenter || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    go(r);
                  }}
                >
                  <Cover work={item} />
                  <span className="absolute inset-0 bg-black/0 transition-colors duration-300 group-hover:bg-black/15" />
                </Link>
              </motion.div>
            );
          })}
      </div>

      {/* On a phone the title has a line of its own, centred, over the category (left) and the link (right), so the
          three never run into each other; from lg up they share one line, the title kept centred between the two. */}
      <div className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-4 pb-5 font-accent text-[0.65rem] uppercase tracking-[0.12em] text-off-white/70 sm:px-8 lg:grid-cols-[1fr_auto_1fr] lg:gap-x-8 lg:tracking-[0.25em]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={work.slug + "-c"}
            className="min-w-0 justify-self-start lg:col-start-1 lg:row-start-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {work.category}
          </motion.span>
        </AnimatePresence>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={work.slug + "-t"}
            className="col-span-2 row-start-1 justify-self-center whitespace-nowrap text-center text-off-white lg:col-span-1 lg:col-start-2"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            {work.title}
          </motion.span>
        </AnimatePresence>
        <Link
          href={work.href}
          className="justify-self-end whitespace-nowrap text-right transition-colors hover:text-off-white lg:col-start-3 lg:row-start-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white focus-visible:outline-solid"
        >
          View project
        </Link>
      </div>
    </section>
  );
}
