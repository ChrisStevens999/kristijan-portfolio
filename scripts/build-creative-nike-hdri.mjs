/**
 * The studio light for the Nike shoe in 3D (the Nike project, Creative Exploration): a
 * web-sized copy of an HDRI panorama.
 *
 * Source: wooden_studio_08_24k.hdr on the Desktop (Creative Ex folder),
 * 24230 x 12115 Radiance RGBE, 711 MB: too big for the repo (and for
 * ffmpeg, which refuses pictures that large), so it stays where it is and
 * is read from there. Out: public/creative-exploration/nike/studio.hdr,
 * 1024 x 512 RGBE (run-length encoded), each pixel the average of the
 * source pixels it covers (so small bright lamps keep their energy), and
 * studio-preview.jpg, a tone-mapped look at it (not shipped to the page).
 *
 * The source is decoded one scanline at a time, so memory stays small.
 *
 *   node scripts/build-creative-nike-hdri.mjs [path-to-source.hdr]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { sharp } from "./lib/assets.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.argv[2] ?? path.join(os.homedir(), "Desktop", "Creative Ex", "wooden_studio_08_24k.hdr");
const OUT = path.join(root, "public/creative-exploration/nike/studio.hdr");
const PREVIEW = path.join(root, "assets/projects/creative-exploration/nike/studio-preview.jpg");
const OW = 1024;
const OH = 512;

// --- read ---------------------------------------------------------------------------
const buf = fs.readFileSync(SRC);
let p = 0;
const line = () => {
  const end = buf.indexOf(0x0a, p);
  const s = buf.toString("latin1", p, end);
  p = end + 1;
  return s;
};
if (!line().startsWith("#?")) throw new Error("not a Radiance HDR file");
for (let l = line(); l !== ""; l = line()) if (l.startsWith("FORMAT=") && !l.includes("32-bit_rle_rgbe")) throw new Error(`unsupported ${l}`);
const res = line().match(/^-Y (\d+) \+X (\d+)$/);
if (!res) throw new Error("unsupported orientation");
const H = +res[1];
const W = +res[2];
console.log(`source ${W} x ${H}`);

const sum = new Float64Array(OW * OH * 3);
const count = new Float64Array(OW * OH);
const scan = new Uint8Array(W * 4); // planar: R row, G row, B row, E row
const colOf = new Int32Array(W);
for (let x = 0; x < W; x++) colOf[x] = Math.min(OW - 1, Math.floor((x * OW) / W));

for (let y = 0; y < H; y++) {
  if (buf[p] === 2 && buf[p + 1] === 2 && ((buf[p + 2] << 8) | buf[p + 3]) === W) {
    p += 4;
    for (let c = 0; c < 4; c++) {
      let x = 0;
      const row = c * W;
      while (x < W) {
        let n = buf[p++];
        if (n > 128) {
          n -= 128;
          const v = buf[p++];
          scan.fill(v, row + x, row + x + n);
        } else {
          scan.set(buf.subarray(p, p + n), row + x);
          p += n;
        }
        x += n;
      }
    }
  } else {
    // flat scanline
    for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) scan[c * W + x] = buf[p++];
  }
  const oy = Math.min(OH - 1, Math.floor((y * OH) / H));
  for (let x = 0; x < W; x++) {
    const e = scan[3 * W + x];
    if (!e) continue;
    const f = Math.pow(2, e - 136);
    const o = oy * OW + colOf[x];
    sum[o * 3] += (scan[x] + 0.5) * f;
    sum[o * 3 + 1] += (scan[W + x] + 0.5) * f;
    sum[o * 3 + 2] += (scan[2 * W + x] + 0.5) * f;
  }
  for (let x = 0; x < W; x++) count[oy * OW + colOf[x]]++;
  if (y % 2000 === 0) console.log(`  row ${y}`);
}
const px = new Float32Array(OW * OH * 3);
for (let i = 0; i < OW * OH; i++) for (let c = 0; c < 3; c++) px[i * 3 + c] = sum[i * 3 + c] / count[i];

// --- write RGBE, run-length encoded -----------------------------------------------------
const toRGBE = (r, g, b) => {
  const m = Math.max(r, g, b);
  if (m < 1e-32) return [0, 0, 0, 0];
  const e = Math.ceil(Math.log2(m) + 1e-9);
  const f = 256 / Math.pow(2, e);
  return [Math.min(255, Math.floor(r * f)), Math.min(255, Math.floor(g * f)), Math.min(255, Math.floor(b * f)), e + 128];
};
const chunks = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${OH} +X ${OW}\n`, "latin1")];
const plane = new Uint8Array(OW);
for (let y = 0; y < OH; y++) {
  const rgbe = new Uint8Array(OW * 4);
  for (let x = 0; x < OW; x++) {
    const i = (y * OW + x) * 3;
    rgbe.set(toRGBE(px[i], px[i + 1], px[i + 2]), x * 4);
  }
  const out = [2, 2, OW >> 8, OW & 255];
  for (let c = 0; c < 4; c++) {
    for (let x = 0; x < OW; x++) plane[x] = rgbe[x * 4 + c];
    // runs of 4+ equal bytes as runs, the rest as literals (each chunk at most 127/128)
    let x = 0;
    while (x < OW) {
      let run = 1;
      while (x + run < OW && run < 127 && plane[x + run] === plane[x]) run++;
      if (run >= 4) {
        out.push(128 + run, plane[x]);
        x += run;
        continue;
      }
      let lit = 0;
      while (x + lit < OW && lit < 128) {
        let r = 1;
        while (x + lit + r < OW && r < 4 && plane[x + lit + r] === plane[x + lit]) r++;
        if (r >= 4) break;
        lit++;
      }
      out.push(lit, ...plane.subarray(x, x + lit));
      x += lit;
    }
  }
  chunks.push(Buffer.from(out));
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.concat(chunks));
console.log(`studio.hdr ${OW} x ${OH}  ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);

// --- preview: simple exposure + Reinhard + sRGB gamma ---------------------------------------
let lumSum = 0;
for (let i = 0; i < OW * OH; i++) lumSum += Math.log(1e-4 + 0.2126 * px[i * 3] + 0.7152 * px[i * 3 + 1] + 0.0722 * px[i * 3 + 2]);
const key = 0.18 / Math.exp(lumSum / (OW * OH));
const ldr = Buffer.alloc(OW * OH * 3);
for (let i = 0; i < px.length; i++) {
  const v = px[i] * key;
  ldr[i] = Math.round(255 * Math.pow(v / (1 + v), 1 / 2.2));
}
await sharp(ldr, { raw: { width: OW, height: OH, channels: 3 } }).jpeg({ quality: 85 }).toFile(PREVIEW);
console.log(`preview ${path.relative(root, PREVIEW)}`);
