"use client";

import { useEffect, useRef, type RefObject } from "react";

/** the bar and count, on the loading screen's red */
const INK = "#000";

/**
 * The hero's loading screen: on red, a thin black outlined bar filled with
 * solid black as the knight downloads, and the count in black below it ("14 %").
 *
 * It follows the real download (`loaded`, 0..1, from HeroScene) but eased,
 * so it fills smoothly rather than in jumps; it holds short of full until
 * the knight is actually ready, then runs to 100 %, rests there a moment and
 * calls `onDone` (HomeHero fades the screen out). The bar and the count are
 * written straight to the page each frame, without re-rendering.
 */
export function LoadingBar({
  loaded,
  ready,
  reducedMotion,
  onDone,
}: {
  loaded: RefObject<number>;
  ready: boolean;
  reducedMotion: boolean;
  onDone: () => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLParagraphElement>(null);
  const shown = useRef(0);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let full = 0; // when it reached 100 %
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // short of full until the knight is ready
      const goal = ready ? 1 : Math.min(loaded.current, 0.97);
      const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * (ready ? 7 : 4));
      shown.current = Math.max(shown.current, shown.current + (goal - shown.current) * ease);
      if (goal - shown.current < 0.002) shown.current = goal;
      const percent = Math.round(shown.current * 100);
      if (fill.current) fill.current.style.transform = `scaleX(${shown.current})`;
      if (count.current) count.current.textContent = `${percent} %`;
      bar.current?.setAttribute("aria-valuenow", String(percent));
      if (shown.current >= 1) {
        full ||= now;
        if (now - full > (reducedMotion ? 0 : 280)) {
          onDone();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [loaded, ready, reducedMotion, onDone]);

  return (
    <div className="flex flex-col items-center">
      <div
        ref={bar}
        role="progressbar"
        aria-label="Loading"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        className="h-[16px] w-[72vw] border-2 p-[3px] min-[721px]:h-[1.25vw] min-[721px]:w-[40vw] min-[721px]:p-[0.2vw]"
        style={{ borderColor: INK }}
      >
        <div ref={fill} className="h-full w-full origin-left" style={{ background: INK, transform: "scaleX(0)" }} />
      </div>
      <p
        ref={count}
        aria-hidden
        className="mt-[18px] text-[22px] leading-none tabular-nums min-[721px]:mt-[1.5vw] min-[721px]:text-[1.9vw]"
        style={{ color: INK }}
      >
        0 %
      </p>
    </div>
  );
}
