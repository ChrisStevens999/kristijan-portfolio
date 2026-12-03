/**
 * Web copy of the Nike Air Jordan 1 model for the Nike project (Creative Exploration).
 *
 * Source: assets/projects/creative-exploration/nike/shoe.glb (5.6 MB): one
 * mesh of 540k Draco-compressed triangles, one material with three 4096²
 * WebP maps (base colour, normal, metal/rough). Out:
 * public/creative-exploration/nike/shoe.glb, welded and simplified, the
 * colour map kept at 4096² (the camo's brushstrokes), the other two at
 * 2048², quantized and
 * meshopt-compressed (decoded by three's MeshoptDecoder, no Draco decoder to
 * fetch).
 *
 *   node scripts/build-creative-nike-shoe.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, quantize, simplify, textureCompress, weld } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

import { sharp } from "./lib/assets.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "assets/projects/creative-exploration/nike/shoe.glb");
const OUT = path.join(root, "public/creative-exploration/nike/shoe.glb");
/** share of the triangles to keep, and the most shape error allowed (× model size) */
const KEEP = 0.4;
const MAX_ERROR = 0.0003;

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder": await draco3d.createDecoderModule(),
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});

const tris = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3, 0);

const doc = await io.read(SRC);
const before = tris(doc);
// the output is meshopt-compressed instead
doc.getRoot().listExtensionsUsed().find((e) => e.extensionName === "KHR_draco_mesh_compression")?.dispose();
// three derives the normal map's tangents in the shader; stored ones only add weight
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute("TANGENT", null);

await doc.transform(
  dedup(),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: KEEP, error: MAX_ERROR }),
  prune(),
  // the colour map stays as it comes (4096², WebP): at 2048 the camo's fine
  // black brushstrokes blur into the pink and teal. The normal and
  // metal/rough maps go to 2048, the normal map gently: its artefacts show
  // as dents in the leather
  textureCompress({ encoder: sharp, targetFormat: "webp", quality: 90, resize: [2048, 2048], slots: /^(normalTexture|metallicRoughnessTexture)$/ }),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: "high" }),
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await io.write(OUT, doc);
console.log(`triangles ${Math.round(before)} -> ${Math.round(tris(doc))}`);
console.log(`${(fs.statSync(SRC).size / 1048576).toFixed(1)} MB -> ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB`);
