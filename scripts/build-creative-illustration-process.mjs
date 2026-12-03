/**
 * Illustration Process (a Creative Exploration project): what its page ships.
 *
 * Each of the three pieces is a board "page": its name, a phone with the
 * drawing being made on its screen, and the finished illustration.
 *
 * The films (Red.mp4, Swimmin.mp4, Cezar.mp4: 2160 x 3840 H.264 at 10 to
 * 18 Mb/s, 19 to 35 s, with an unused audio track; 140 MB together) are too
 * heavy for the repo, so they stay where they are, in the Desktop's
 * "Creative Ex/Nike" folder, and are read from there. Each is the phone
 * mockup on black with the drawing on its screen, the phone in the same
 * place in all three. Out, per film:
 *  - <piece>.mp4: cropped to the phone (PHONE), 720 px wide, H.264 High,
 *    no audio, faststart;
 *  - <piece>-poster.webp: its first frame.
 * And once, phone-mask.webp: the phone's silhouette as an alpha mask (the
 * film's black outside the phone, cut away, so the page's texture shows
 * round the phone's corners and buttons). It is found by flooding the black
 * in from the frame's edges: whatever the flood cannot reach is the phone.
 *
 * The stills, from assets/projects/creative-exploration/illustration-process/:
 *  - background.png (3840 x 2160) -> background.webp, 2560 wide;
 *  - the finished illustrations -> <piece>.webp, cropped as the board shows
 *    them (each is set a little larger than its frame there; the crops were
 *    fitted to the board), at most 1280 wide.
 *
 * And cover.webp, from cover.png (1440 x 2560, supplied: the Swimmin piece):
 * the project's cover, shown whole or cropped by the page that uses it (the
 * listing's 3:4 tile, the exit doors, a shared link).
 *
 *   node scripts/build-creative-illustration-process.mjs [folder-with-the-films] [--stills]
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { sharp } from "./lib/assets.mjs";

const require = createRequire(import.meta.url);
const ffmpeg = require("ffmpeg-static");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
/** --stills: everything but the films' encodes (they take a couple of minutes) */
const STILLS_ONLY = args.includes("--stills");
const FILMS = args.find((a) => !a.startsWith("--")) ?? path.join(os.homedir(), "Desktop", "Creative Ex", "Nike");
const SRC = path.join(root, "assets/projects/creative-exploration/illustration-process");
const OUT = path.join(root, "public/creative-exploration/illustration-process");

/** the phone in the films' 2160 x 3840 frame: its box (271..1902 x 269..3561) and 2 px round it */
const PHONE = { x: 269, y: 267, w: 1636, h: 3296 };
/** the films' size on the page: the phone is at most ~650 px wide there (2x on most screens) */
const FILM = { w: 720, h: 1450 };
/** the board's frame for the finished illustration, width to height */
const ART_FRAME = 1119 / 1983;
const ART_WIDTH = 1280;

/** piece -> its film, its finished illustration, and the part of the illustration the board shows (shares of the source) */
const PIECES = {
  dynasty: { film: "Cezar/Cezar.mp4", art: "dynasty.png", crop: { left: 0.0402, top: 0.0097, width: 0.9195 } },
  swimmin: { film: "Swimmin/Swimmin.mp4", art: "swimmin.png", crop: { left: 0.0357, top: 0.0157, width: 0.9524 } },
  "seeing-red": { film: "Red/Red.mp4", art: "seeing-red.jpg", crop: { left: 0.0345, top: 0.0419, width: 0.9195 } },
};

const kb = (f) => `${(fs.statSync(f).size / 1024).toFixed(0)} KB`;
const run = (args) => execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
const cropFilter = `crop=${PHONE.w}:${PHONE.h}:${PHONE.x}:${PHONE.y}`;

fs.mkdirSync(OUT, { recursive: true });

// --- the stills ------------------------------------------------------------------------
{
  const dest = path.join(OUT, "background.webp");
  await sharp(path.join(SRC, "background.png")).resize({ width: 2560, kernel: "lanczos3" }).webp({ quality: 90, effort: 6 }).toFile(dest);
  console.log(`${"background.webp".padEnd(26)} ${kb(dest)}`);
}
for (const [piece, { art, crop }] of Object.entries(PIECES)) {
  const src = path.join(SRC, art);
  const m = await sharp(src).metadata();
  const width = Math.round(crop.width * m.width);
  const height = Math.round(width / ART_FRAME);
  const region = { left: Math.round(crop.left * m.width), top: Math.round(crop.top * m.height), width, height };
  const dest = path.join(OUT, `${piece}.webp`);
  const info = await sharp(src)
    .flatten({ background: "#000" })
    .extract(region)
    .resize({ width: ART_WIDTH, withoutEnlargement: true, kernel: "lanczos3" })
    .webp({ quality: 84, effort: 6 })
    .toFile(dest);
  console.log(`${`${piece}.webp`.padEnd(26)} ${info.width}x${info.height}  ${kb(dest)}`);
}

// --- the phone's silhouette --------------------------------------------------------------
{
  const frame = path.join(os.tmpdir(), `illustration-process-frame-${process.pid}.png`);
  // two seconds in: the screen is lit, so the phone's whole outline is closed
  run(["-ss", "2", "-i", path.join(FILMS, PIECES["seeing-red"].film), "-frames:v", "1", "-vf", cropFilter, frame]);
  const { data, info } = await sharp(frame).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  fs.rmSync(frame);
  const { width: W, height: H } = info;
  const dark = (i) => Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) <= 16;
  // flood the black in from the edges
  const outside = new Uint8Array(W * H);
  const stack = new Int32Array(W * H);
  let n = 0;
  const push = (i) => {
    if (!outside[i] && dark(i)) {
      outside[i] = 1;
      stack[n++] = i;
    }
  };
  for (let x = 0; x < W; x++) {
    push(x);
    push((H - 1) * W + x);
  }
  for (let y = 0; y < H; y++) {
    push(y * W);
    push(y * W + W - 1);
  }
  while (n) {
    const i = stack[--n];
    const x = i % W;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W);
    if (i < W * (H - 1)) push(i + W);
  }
  // white where the phone is, clear outside
  const rgba = Buffer.alloc(W * H * 4, 255);
  let inside = 0;
  for (let i = 0; i < W * H; i++) {
    if (outside[i]) rgba[i * 4 + 3] = 0;
    else inside++;
  }
  const share = inside / (W * H);
  if (share < 0.9) throw new Error(`the phone's outline did not hold the flood (only ${(share * 100).toFixed(1)}% of the frame is phone)`);
  const dest = path.join(OUT, "phone-mask.webp");
  await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).resize(FILM.w, FILM.h, { fit: "fill" }).webp({ lossless: true, effort: 6 }).toFile(dest);
  console.log(`${"phone-mask.webp".padEnd(26)} ${FILM.w}x${FILM.h}  ${kb(dest)}  (${(share * 100).toFixed(1)}% phone)`);
}

// --- the cover --------------------------------------------------------------------------
{
  const dest = path.join(OUT, "cover.webp");
  const info = await sharp(path.join(SRC, "cover.png")).webp({ quality: 86, effort: 6 }).toFile(dest);
  console.log(`${"cover.webp".padEnd(26)} ${info.width}x${info.height}  ${kb(dest)}`);
}

// --- the films (skipped with --stills) -------------------------------------------------------
for (const [piece, { film }] of STILLS_ONLY ? [] : Object.entries(PIECES)) {
  const src = path.join(FILMS, film);
  const dest = path.join(OUT, `${piece}.mp4`);
  run([
    "-i", src,
    "-an",
    "-vf", `${cropFilter},scale=${FILM.w}:${FILM.h}:flags=lanczos,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-profile:v", "high",
    "-movflags", "+faststart",
    dest,
  ]);
  console.log(`${`${piece}.mp4`.padEnd(26)} ${FILM.w}x${FILM.h}  ${kb(dest)}`);
  const poster = path.join(OUT, `${piece}-poster.webp`);
  run(["-i", dest, "-frames:v", "1", "-quality", "82", poster]);
  console.log(`${`${piece}-poster.webp`.padEnd(26)} ${kb(poster)}`);
}
