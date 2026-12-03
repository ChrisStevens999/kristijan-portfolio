/**
 * Creative Exploration: personal projects and interests, each on a page of
 * its own (see content/projects for their entries in the listing). The first
 * is the Nike Air Jordan 1 redesign, laid out from the supplied board (Nike
 * Project Preview.png): a mosaic of stills and the film, with the shoe in 3D.
 * The second is Illustration Process (see illustrationProcess).
 *
 * The Nike files are built by scripts/build-creative-nike.mjs.
 */
const DIR = "/creative-exploration/nike";

export type Still = { src: string; width: number; height: number; alt: string };

const still = (name: string, width: number, height: number, alt: string): Still => ({ src: `${DIR}/${name}.webp`, width, height, alt });

export const nike = {
  title: "The Nike Project: Air Jordan 1, Miami",
  /** the shoe in 3D, near the end (built by scripts/build-creative-nike-shoe.mjs; the path lives in ShoeScene) */
  model: {
    alt: "The redesigned Air Jordan 1 in 3D, hot pink, teal and black, turning slowly in the dark; drag to turn it",
  },
  film: {
    src: `${DIR}/film.mp4`,
    poster: `${DIR}/film-poster.webp`,
    alt: "The redesigned Air Jordan 1 in hot pink, teal and black, turning in the dark: close-ups of the leather, the laces and the sole",
  },
  /** the board's first block: two columns, a tall photo over a square in each */
  held: still("01-held", 1280, 2293, "A hand holding up one of the redesigned Jordans, hot pink, teal and black, over the camo pattern"),
  pattern: still("03-pattern", 1280, 1280, "The Miami brushstroke camo: hot pink, candy teal and sky blue over black"),
  skating: still("02-skating", 1280, 2293, "Skating in the pink and teal Jordans, the street a grey blur"),
  palette: still(
    "04-palette",
    1280,
    1280,
    "The pattern and shoe colors as four swooshes: hot pink (234, 0, 124), Miami sky blue (0, 133, 160), candy teal (0, 243, 233) and pure black",
  ),
  /** beside the film, the words (set in the image) */
  statement: still(
    "05-statement",
    1280,
    2276,
    "These shoes have always held a special place in people’s hearts. I wanted to keep that feeling and push the colors harder, so I reimagined them in a loud, Miami-inspired palette. Hope you dig them.",
  ),
  /** shown cropped to the board's frame (its black sky trimmed) */
  portrait: still("06-portrait", 1280, 2293, "Someone in a teal cap and amber glasses holding a Jordan up against their face"),
  /** beside the portrait, in the same frame */
  blue: still("07-blue", 1280, 2293, "A leg kicked up in the Jordans against crumpled plastic lit pink and blue, the other shoe planted on the pale blue floor"),
  /** full width, the page's opening */
  box: still("09-box", 2560, 1429, "The pair on their box, the lid wrapped in the camo, a pink Nike logo on the side; in the corner, “the Nike project”"),
  /** full width, right after the shoe in 3D */
  pair: still("08-pair", 2560, 1440, "The pair, on a dark ground streaked with pink and teal"),
  /** full width, after the portrait row, in order */
  closing: [
    still("10-bridge", 2560, 1429, "Crouched on a bridge parapet in the Jordans, a tower behind against a blue sky"),
    still("12-plinth", 2560, 1440, "The pair on a black plinth in a dark room, and a third shoe held up to one side"),
    still(
      "11-collab",
      2560,
      1440,
      "Chris Stevens × Nike, in hot pink on black: an ostrich in sneakers on one side, the two names and a note on the other. This is not an actual collab although I wish it was, this is just me doing my best redesigning one of my favorite shoes of all time.",
    ),
  ],
};

/**
 * Illustration Process: three illustrations, each on a page of its own from
 * the supplied boards (Process2 / Process 3 / Process 4.png): the piece's
 * name, a phone with the drawing being made on its screen (a film), and the
 * finished illustration. The files are built by
 * scripts/build-creative-illustration-process.mjs.
 */
const PROCESS_DIR = "/creative-exploration/illustration-process";

export type ProcessPiece = {
  slug: string;
  title: string;
  film: { src: string; poster: string; alt: string };
  /** the finished illustration, cropped as the board shows it */
  art: { src: string; alt: string };
};

const piece = (slug: string, title: string, filmAlt: string, artAlt: string): ProcessPiece => ({
  slug,
  title,
  film: { src: `${PROCESS_DIR}/${slug}.mp4`, poster: `${PROCESS_DIR}/${slug}-poster.webp`, alt: filmAlt },
  art: { src: `${PROCESS_DIR}/${slug}.webp`, alt: artAlt },
});

export const illustrationProcess = {
  title: "Illustration Process",
  /** the opening page's words (Process Cover.png) */
  opening: "The Process",
  /** under each piece's name */
  caption: "Process of illustration",
  /** the dark crumpled-plastic texture behind every page */
  background: `${PROCESS_DIR}/background.webp`,
  /** the phone's silhouette, an alpha mask over the films (they are the phone on black) */
  phoneMask: `${PROCESS_DIR}/phone-mask.webp`,
  pieces: [
    piece(
      "dynasty",
      "Dynasty",
      "A phone screen showing Dynasty being drawn: a laurelled bust from pencil lines to shaded stone, its eyes and laurel turning red",
      "Dynasty, finished: a blue-skinned bust with red eyes and a hot pink laurel, the word dynasty three times above in pink blackletter, on dark green",
    ),
    piece(
      "swimmin",
      "Swimmin",
      "A phone screen showing Swimmin being painted: a faint sketch, then flat colour, then the face, the hair and the goldfish worked up",
      "Swimmin, finished: a black-haired figure with a white halo looking over a shoulder, goldfish swimming round the head, an orange graffiti tag above, on blue",
    ),
    piece(
      "seeing-red",
      "Seeing Red",
      "A phone screen showing Seeing Red being drawn: a circle and guide lines, then the inked face with a third eye, then the red ground and black tears",
      "Seeing Red, finished: a pale face in black ink with a red third eye on the forehead and black tears from blacked-out eyes, on a rough red ground",
    ),
  ],
};
