/**
 * Web copy of the homepage hero's model (the Rose Knight bust).
 *
 *   node scripts/build-home-hero-assets.mjs
 *
 * Source: assets/home-hero/rose-knight-bust-graffiti.glb (2.5 MB, Draco;
 * its look is baked into its own materials and six 2048px PNG maps).
 * Output: public/home-hero/knight.glb — the same geometry and materials,
 * re-packed the way the site's other models are (quantized, meshopt), so the
 * page needs no Draco decoder. Nothing is simplified. The maps stay
 * lossless (WebP): they are flat graffiti colour and the roughness the
 * chrome's reflections are read through, where lossy compression shows.
 * Normals keep 14 bits: the armour is a mirror, and coarser normals band in
 * its reflections.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, prune, quantize, reorder, textureCompress } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

import { sharp } from "./lib/assets.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "assets/home-hero/rose-knight-bust-graffiti.glb");
const OUT = path.join(root, "public/home-hero/knight.glb");

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder": await draco3d.createDecoderModule(),
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});

const doc = await io.read(SRC);
// the Draco extension must go: the output is meshopt-compressed instead
doc.getRoot().listExtensionsUsed().find((e) => e.extensionName === "KHR_draco_mesh_compression")?.dispose();

await doc.transform(
  dedup(),
  prune({ keepAttributes: true }),
  textureCompress({ encoder: sharp, targetFormat: "webp", lossless: true, effort: 100 }),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 14, quantizeNormal: 14, quantizeTexcoord: 12, quantizeColor: 8 }),
);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await io.write(OUT, doc);
const mb = (p) => `${(fs.statSync(p).size / 1024 / 1024).toFixed(2)} MB`;
console.log(`knight.glb  ${mb(SRC)} -> ${mb(OUT)}`);
