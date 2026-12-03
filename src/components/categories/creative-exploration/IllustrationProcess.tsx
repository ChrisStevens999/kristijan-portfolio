import Image from "next/image";

import { LoopingVideo } from "@/components/ui/LoopingVideo";
import { illustrationProcess } from "@/content/creative-exploration";

/**
 * Illustration Process (its own page, /projects/illustration-process), from
 * the supplied boards: an opening page, "THE PROCESS" alone on the dark
 * crumpled-plastic texture, then one page per piece on the same texture,
 * each with the piece's name bottom left, a phone in the middle with the
 * drawing being made on its screen, and the finished illustration on the
 * right.
 *
 * On a wide screen (lg up) each page is the board itself, 16:9, as wide as
 * the screen but never taller than it, and everything is placed and sized
 * as a share of the page (measured off the 3840 x 2160 boards; lengths in
 * cqw, 1% of the page's width), so it scales with the window as one piece.
 * Below that the board would be too small to see the drawing, so the three
 * parts stack, centred: the name, the phone, the illustration.
 *
 * The phone is the film itself (the mockup on black, cropped to the phone):
 * a mask in the phone's shape cuts the black away outside it, so the texture
 * shows round its corners and buttons as on the board. The texture is turned
 * upside down on every second page, so one page's foot meets the next
 * page's head on the same line and no seam shows between them.
 */

/** the page: full width, capped so a 16:9 page is never taller than the screen */
const BOARD = "lg:aspect-video lg:w-[min(100%,calc(100svh*16/9))]";
/**
 * The phone's box on the board, the film's crop (1636 x 3296, the phone and
 * 2 px round it): the board's phone is 984 px wide where the film's is 1632.
 */
const PHONE = "lg:left-[37.156%] lg:top-[4.064%] lg:w-[25.688%]";
/** the finished illustration's frame on the board: 1119 x 1983 at (2607, 89) */
const ART = "lg:left-[67.891%] lg:top-[4.12%] lg:w-[29.141%]";
/**
 * The lettering, in Benzin as on the board (weights and spacing fitted to
 * it): the name in Bold capitals 95 px high there (0.76 em), set 3.7%
 * tighter, its baseline 145 px above the foot; under it the caption in
 * Medium, 42 px high and 1.9% tighter, its baseline 86 px above the foot.
 * Both start 3.64% in from the left edge. (The offsets below place each
 * line's box so its baseline lands there, the line being 1 em tall.)
 */
const NAME_BLOCK = "lg:absolute lg:bottom-[2.135cqw] lg:left-[3.64cqw]";
const NAME = "text-[8cqw] lg:text-[3.268cqw]";
const CAPTION = "mt-[1.4cqw] text-[3.5cqw] lg:mt-[-0.082cqw] lg:text-[1.453cqw]";
/** stacked: the phone and the illustration share a width, and the phone (twice as tall as wide) still fits the screen */
const STACKED = "w-[min(80cqw,44svh)]";

export function IllustrationProcess() {
  const { title, opening, caption, background, phoneMask, pieces } = illustrationProcess;
  const mask = `url("${phoneMask}")`;
  return (
    <section aria-labelledby="illustration-process-title" className="bg-[#000]">
      <h1 id="illustration-process-title" className="sr-only">
        {title}
      </h1>

      {/* the opening page (Process Cover.png): the words alone, dead centre of the texture, in the names' lettering.
          The texture is upside down here, so its foot meets the first piece's head (see above). */}
      <div className="relative overflow-hidden">
        <Image src={background} alt="" aria-hidden fill priority sizes="100vw" quality={95} className="-scale-y-100 object-cover" />
        <div className={`relative mx-auto flex min-h-[70svh] items-center justify-center [container-type:inline-size] lg:min-h-0 ${BOARD}`}>
          {/* nudged so the capitals, not the line's box, are centred: up by the line's lean below its middle, and right by the last letter's unused tightening */}
          <p className={`font-accent relative top-[-0.0375em] mr-[-0.037em] leading-none font-bold tracking-[-0.037em] whitespace-nowrap text-white uppercase ${NAME}`}>{opening}</p>
        </div>
      </div>

      {pieces.map((piece, i) => (
        <article key={piece.slug} className="relative overflow-hidden">
          <Image src={background} alt="" aria-hidden fill sizes="100vw" quality={95} className={`object-cover ${i % 2 ? "-scale-y-100" : ""}`} />

          <div className={`relative mx-auto flex flex-col items-center gap-[7cqw] px-[6cqw] py-[12cqw] [container-type:inline-size] lg:block lg:p-0 ${BOARD}`}>
            {/* stacked, the name and its caption are centred over the phone (on request); on the board they are set left */}
            <h2 className={`font-accent text-center leading-none text-white lg:text-left ${STACKED} lg:w-auto ${NAME_BLOCK}`}>
              <span className={`block font-bold tracking-[-0.037em] uppercase ${NAME}`}>{piece.title}</span>
              <span className={`block font-medium tracking-[-0.019em] ${CAPTION}`}>{caption}</span>
            </h2>

            <div className={`relative aspect-[1636/3296] ${STACKED} lg:absolute ${PHONE}`}>
              <LoopingVideo
                src={piece.film.src}
                poster={piece.film.poster}
                alt={piece.film.alt}
                className="absolute inset-0 h-full w-full"
                style={{ maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }}
              />
            </div>

            <div className={`relative aspect-[1119/1983] ${STACKED} lg:absolute ${ART}`}>
              <Image src={piece.art.src} alt={piece.art.alt} fill sizes="(max-width: 1023px) 80vw, 30vw" className="object-cover" />
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}
