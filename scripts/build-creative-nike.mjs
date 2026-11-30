/**
 * The Nike Air Jordan 1 exploration (Creative Exploration page): what the
 * page ships, from the masters in assets/projects/creative-exploration/nike/.
 *
 *  - film.mp4 (2160x3840 H.264 at ~20 Mb/s, 10 s, with an unused audio
 *    track) -> film.mp4, 1080x1920 H.264 High, no audio, faststart, and
 *    film-poster.webp, its first frame
 *  - every still -> <name>.webp, the half-width tiles 1280 wide and the
 *    full-width ones 2560 wide (each at most ~1300 px on the page, so 2x)
 *
 * The board's pure-black panel needs no file (the page draws it), and the
 * shoe-on-blue photo beside the portrait is still to come.
 *
 *   node scripts/build-creative-nike.mjs
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { sharp } from "./lib/assets.mjs";

const require = createRequire(import.meta.url);
const ffmpeg = require("ffmpeg-static");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "assets/projects/creative-exploration/nike");
const OUT = path.join(root, "public/creative-exploration/nike");

const HALF = 1280;
const FULL = 2560;
/** master -> width on the page's board */
const STILLS = {
  "01-held.png": HALF,
  "02-skating.png": HALF,
  "03-pattern.png": HALF,
  "04-palette.png": HALF,
  "05-statement.png": HALF,
  "06-portrait.png": HALF,
  "08-pair.png": FULL,
  "09-box.png": FULL,
  "10-bridge.png": FULL,
  "11-collab.png": FULL,
};

const kb = (f) => `${(fs.statSync(f).size / 1024).toFixed(0)} KB`;
const run = (args) => execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });

fs.mkdirSync(OUT, { recursive: true });

for (const [file, width] of Object.entries(STILLS)) {
  const dest = path.join(OUT, file.replace(/\.png$/, ".webp"));
  const info = await sharp(path.join(SRC, file))
    .resize({ width, withoutEnlargement: true, kernel: "lanczos3" })
    .webp({ quality: 82, effort: 6 })
    .toFile(dest);
  console.log(`${path.basename(dest).padEnd(22)} ${info.width}x${info.height}  ${kb(dest)}`);
}

const film = path.join(OUT, "film.mp4");
run([
  "-i", path.join(SRC, "film.mp4"),
  "-an",
  "-vf", "scale=1080:-2:flags=lanczos,format=yuv420p",
  "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-profile:v", "high",
  "-movflags", "+faststart",
  film,
]);
console.log(`${"film.mp4".padEnd(22)} 1080x1920  ${kb(film)}`);
const poster = path.join(OUT, "film-poster.webp");
run(["-i", path.join(SRC, "film.mp4"), "-frames:v", "1", "-vf", "scale=1080:-2:flags=lanczos", "-quality", "85", poster]);
console.log(`${"film-poster.webp".padEnd(22)} ${kb(poster)}`);
