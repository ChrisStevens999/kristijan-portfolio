/**
 * Web copies of the homepage hero's assets (the Rose Knight bust, from
 * rose-knight-portfolio.zip).
 *
 *   node scripts/build-home-hero-assets.mjs
 *
 * Sources (assets/home-hero/):
 *  - rose-knight-bust-paint.glb (1.8 MB, Draco): the bust with the paint UVs,
 *    plain materials (the steel look is made in the hero's shader).
 *  - paint/*.png + paint.json: the hand-painted graffiti layer, one 2048²
 *    colour map per material. Where a map differs from its set's bare base
 *    colour, that is paint; the rest stays steel.
 *  - metal-bump.jpg: the worn-metal photo the steel's scratches are read
 *    from (projected from three sides in the shader).
 *  - bg-plastic.webp: the page texture behind the word.
 *
 * Output (public/home-hero/):
 *  - knight.glb: the same geometry, re-packed the way the site's other models
 *    are (quantized, meshopt), so the page needs no Draco decoder. Nothing is
 *    simplified; normals keep 14 bits (the armour is a mirror, coarser
 *    normals band in its reflections) and UVs 12 (they carry the paint).
 *  - paint/<Material>.webp: the paint maps, lossless. The paint mask is the
 *    distance from the base colour, so lossy noise would show as paint.
 *  - metal-bump.webp, bg-plastic.webp.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, prune, quantize, reorder } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

import { sharp } from "./lib/assets.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "assets/home-hero");
const OUT = path.join(root, "public/home-hero");
const kb = (p) => `${(fs.statSync(p).size / 1024).toFixed(0)} KB`.padStart(8);
const log = (name, from, to) => console.log(`${name.padEnd(22)} ${kb(from)} -> ${kb(to)}`);

fs.mkdirSync(path.join(OUT, "paint"), { recursive: true });

// --- the model -------------------------------------------------------------------
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder": await draco3d.createDecoderModule(),
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});

const modelSrc = path.join(SRC, "rose-knight-bust-paint.glb");
const doc = await io.read(modelSrc);
// the Draco extension must go: the output is meshopt-compressed instead
doc.getRoot().listExtensionsUsed().find((e) => e.extensionName === "KHR_draco_mesh_compression")?.dispose();
await doc.transform(
  // keepUniqueNames: "Armour" and "Helmet" are identical plain materials, and
  // merging them would leave the armour on the helmet's name, so the Armour
  // paint map (the big tags) would find nothing to go on
  dedup({ keepUniqueNames: true }),
  prune({ keepAttributes: true }),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 14, quantizeNormal: 14, quantizeTexcoord: 12, quantizeColor: 8 }),
);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const model = path.join(OUT, "knight.glb");
await io.write(model, doc);
log("knight.glb", modelSrc, model);

// --- the paint -------------------------------------------------------------------
const sets = JSON.parse(fs.readFileSync(path.join(SRC, "paint/paint.json"), "utf8"));
for (const [name, set] of Object.entries(sets)) {
  const from = path.join(SRC, "paint", set.color);
  const to = path.join(OUT, "paint", `${name}.webp`);
  // the alpha channel is unused (fully opaque); dropping it saves bytes
  await sharp(from).removeAlpha().webp({ lossless: true, effort: 6 }).toFile(to);
  log(`paint/${name}.webp`, from, to);
}

// --- the bump photo and the page texture ----------------------------------------
{
  const from = path.join(SRC, "metal-bump.jpg");
  const to = path.join(OUT, "metal-bump.webp");
  await sharp(from).webp({ quality: 88, effort: 6 }).toFile(to);
  log("metal-bump.webp", from, to);
}
{
  const from = path.join(SRC, "bg-plastic.webp");
  const to = path.join(OUT, "bg-plastic.webp");
  fs.copyFileSync(from, to);
  log("bg-plastic.webp", from, to);
}
