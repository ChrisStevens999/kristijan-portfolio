import Image from "next/image";

import { ShoeStage } from "@/components/categories/creative-exploration/ShoeStage";
import { LoopingVideo } from "@/components/ui/LoopingVideo";
import { nike, type Still } from "@/content/creative-exploration";

/**
 * The Nike Air Jordan 1 redesign, from the supplied board: one gapless
 * mosaic in a column, top to bottom:
 *
 *  - the pair on their box, full width;
 *  - the turntable film, in the board's black panel, beside the statement;
 *  - two columns, a tall photo over a square in each (the pattern square
 *    tucked up under the held shoe's photo, so the photo's camo runs on
 *    into it; see PATTERN_TUCK);
 *  - the portrait beside the shoes on blue, both cropped to the board's frame;
 *  - the pair and the bridge, full width;
 *  - the shoe in 3D, in the board's black block (see ShoeStage);
 *  - the plinth and the collab, full width.
 *
 * The column is the board's width scaled to the screen: never wider than
 * the screen, about a screen tall per tall photo on a desktop, and at most
 * 1400 px. Every surface is pure black, as the photos' grounds are.
 */
const COLUMN = "mx-auto w-[min(100%,115svh,1400px)]";
const HALF = "(max-width: 1400px) 50vw, 700px";
const FULL = "(max-width: 1400px) 100vw, 1400px";
/**
 * How far the pattern square tucks up under the held-shoe photo, as a share
 * of its width, so the photo's camo runs on into it (measured off the
 * supplied layout: the square's top 67 px under a 705 px square). The
 * skating photo beside it is trimmed by as much, so the columns end level.
 */
const PATTERN_TUCK = 0.095;
/** the board's frame for the portrait row, width to height (measured: 254 x 347) */
const PORTRAIT_FRAME = "aspect-[254/347]";
/** the board's black block for the shoe in 3D, width to height (measured: about 7 to 6) */
const SHOE_FRAME = "aspect-[7/6]";

function Photo({ still, sizes }: { still: Still; sizes: string }) {
  return <Image src={still.src} width={still.width} height={still.height} alt={still.alt} sizes={sizes} className="block h-auto w-full" />;
}

export function NikeExploration() {
  return (
    <section aria-labelledby="nike-title" className="bg-[#000]">
      <h2 id="nike-title" className="sr-only">
        {nike.title}
      </h2>

      <div className={COLUMN}>
        <Image src={nike.box.src} width={nike.box.width} height={nike.box.height} alt={nike.box.alt} sizes={FULL} priority className="block h-auto w-full" />

        <div className="grid grid-cols-2">
          {/* the film fills the panel: both are 9:16 */}
          <div className="relative bg-[#000]">
            <LoopingVideo src={nike.film.src} poster={nike.film.poster} alt={nike.film.alt} className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <Photo still={nike.statement} sizes={HALF} />
        </div>

        <div className="grid grid-cols-2">
          <div>
            {/* the photo over the pattern's top edge: its own darkened camo runs on into the square */}
            <div className="relative z-10">
              <Photo still={nike.held} sizes={HALF} />
            </div>
            <div style={{ marginTop: `${-PATTERN_TUCK * 100}%` }}>
              <Photo still={nike.pattern} sizes={HALF} />
            </div>
          </div>
          <div>
            {/* trimmed by the same amount, so the two columns end level */}
            <div className="relative" style={{ aspectRatio: `${nike.skating.width} / ${nike.skating.height - PATTERN_TUCK * nike.skating.width}` }}>
              <Image src={nike.skating.src} alt={nike.skating.alt} fill sizes={HALF} className="object-cover" />
            </div>
            <Photo still={nike.palette} sizes={HALF} />
          </div>
        </div>

        <div className="grid grid-cols-2">
          {/* the shoes on blue cropped lower than the middle, so both shoes stay in */}
          {[
            { still: nike.portrait, position: "50% 50%" },
            { still: nike.blue, position: "50% 72%" },
          ].map(({ still, position }) => (
            <div key={still.src} className={`relative ${PORTRAIT_FRAME}`}>
              <Image src={still.src} alt={still.alt} fill sizes={HALF} className="object-cover" style={{ objectPosition: position }} />
            </div>
          ))}
        </div>

        {nike.middle.map((still) => (
          <Photo key={still.src} still={still} sizes={FULL} />
        ))}

        <ShoeStage label={nike.model.alt} className={SHOE_FRAME} />

        {nike.closing.map((still) => (
          <Photo key={still.src} still={still} sizes={FULL} />
        ))}
      </div>
    </section>
  );
}
