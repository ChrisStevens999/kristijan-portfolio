"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

/**
 * The homepage hero: the Rose Knight bust in black-anodised chrome with a
 * hand-painted graffiti layer, in front of the word "PORTFOLIO" as a thin
 * red outline. A port of the supplied hero page (rose-knight-portfolio.zip)
 * into the site:
 *
 *  - back to front: the section's plastic texture (HomeHero), the word on a
 *    2D canvas of its own (flat colour, untouched by the 3D light), then the
 *    knight on a see-through WebGL canvas;
 *  - the steel is made in the shader (`steelify`): a black mirror, bright
 *    only at glancing angles, with fine worn-metal scratches projected from
 *    three sides; where the paint maps differ from their bare base colour,
 *    matte paint sits on top;
 *  - the studio of soft boxes for the chrome to reflect, the shadow-casting
 *    key, a red rim from behind, and the word itself as a red area light
 *    facing the figure; ambient occlusion and a filmic tone curve.
 *
 * Motion: when the loading screen goes, a beat of dark, then the word
 * flickers on like a neon sign (its red light flashing on the knight), then
 * the knight's lights come up while it turns to face the viewer; then it sways a little and leans after the pointer, the word
 * drifting the other way. Drag spins it (it coasts when let go),
 * double-click puts it back. Unlike the supplied page there is no wheel
 * zoom: the wheel scrolls the page, and on a touch screen a vertical swipe
 * scrolls while a sideways one spins the knight.
 *
 * three.js objects are mutable by design; everything that changes one lives
 * in the helpers below, outside the components.
 */

export const HERO_MODEL = "/home-hero/knight.glb";
/** the graffiti set: one colour map per material, and the bare base coat it was painted over (sRGB 0–255) */
const PAINT: Record<string, { src: string; base: [number, number, number] }> = {
  Armour: { src: "/home-hero/paint/Armour.webp", base: [84, 87, 92] },
  Helmet: { src: "/home-hero/paint/Helmet.webp", base: [84, 87, 92] },
  Leather: { src: "/home-hero/paint/Leather.webp", base: [41, 31, 26] },
};
const BUMP_MAP = "/home-hero/metal-bump.webp";

const RED = 0xe0101c;
/** the word's red, also the "Chris Stevens" mark's */
export const TITLE_RED = "#fc2d2d";
const FOV = 26;
const CAMERA_Y = 0.05;
/** the camera's distance in a landscape frame; a narrow frame steps back (see homeDistance) */
const HOME_DISTANCE = 6.4;
/** below this aspect the head and crown no longer fit across at HOME_DISTANCE (the shoulders may run off the sides, as they do off the bottom) */
const FULL_VIEW_ASPECT = 0.78;
/** the bust stands this tall on stage and is dropped so the shoulders run off the bottom of the frame */
const STAGE_HEIGHT = 3.6;
const DROP = -0.72;
/** the resting turn: none, the knight faces the viewer square on */
const TURN = 0;
/** where the word's light panel stands, a little behind the figure */
const TITLE_Z = -2.4;
/** seconds for the lights to come up */
const REVEAL_S = 1.8;
/**
 * The opening, once the loading screen goes (`start`): a beat of dark, then
 * the word comes on like a neon sign, its red light flashing on the knight
 * with it; once it holds steady the knight's lights come up.
 */
const INTRO_DARK_S = 0.5;
/** the word's flicker: [seconds, brightness] steps, steady from FLICKER_S */
const FLICKER: [number, number][] = [
  [0, 0], [0.07, 1], [0.12, 0], [0.3, 0.85], [0.34, 0.1], [0.4, 1], [0.46, 0],
  [0.62, 1], [0.66, 0.4], [0.7, 1], [0.9, 0.55], [0.94, 1],
];
const FLICKER_S = 1.1;
/** the knight's lights start coming up this long after the word holds steady */
const AFTER_WORD_S = 0.25;
/** the word's neon halo dies away over this long once it holds steady */
const HALO_S = 1.4;
/** how bright the word is `s` seconds into its flicker */
function neon(s: number) {
  if (s < 0) return 0;
  if (s >= FLICKER_S) return 1;
  let level = 0;
  for (const [at, value] of FLICKER) if (s >= at) level = value;
  return level;
}
const KEY_INTENSITY = 2.0;
const RIM_INTENSITY = 26;
/** the word's light */
const GLOW_INTENSITY = 14;
const ROOM_INTENSITY = 0.8;
const ENV_ON_STEEL = 3.2;
/** height of the worn-metal scratches in stage units: a light touch */
const BUMP_HEIGHT = 0.0022;
/** how many times the scratch photo repeats per stage unit */
const BUMP_TILE = 0.8;

/**
 * The word, from the design: its ink is 84.9% of the frame wide; on tall,
 * narrow frames the height caps the width. Its outline is 3px on a
 * 1920px-wide frame. Its middle stands as high as the menu lets it (the
 * design had it 42.7% down; raised on request, towards the top of the
 * crown): `down` is the most it may rise to, and it stops MENU_CLEAR below
 * the foot of the menu's letters (see drawTitle). On a phone it stands
 * higher still, phoneDown: above the knight, its foot just over the top of
 * the crown.
 */
const TITLE_BOX = { wide: 0.8486, down: 0.3, phoneDown: 0.207, maxPerHeight: 1.512, outline: 3 / 1920 };
/**
 * The foot of the menu's letters, in px from the top of the hero, for a
 * frame W px wide (HomeHero's menu: centred 6.09vw down, its letters
 * 1.14vw; on phones, 34 px down and 12 px). Kept in step with HomeHero.
 */
const menuFoot = (W: number) => (W >= 721 ? (0.0609 + 0.0057) * W : 34 + 6);
/** the least space between the menu's letters and the top of the word, × the frame's width */
const MENU_CLEAR = 0.008;

type Size = { width: number; height: number };
/** where the word ended up, as shares of the frame */
type TitleRect = { w: number; h: number; down: number };
/** the visitor's hold on the knight; vel is in radians per second */
type Spin = { yaw: number; pitch: number; vel: number; dragging: boolean; x: number; y: number; at: number; used: boolean };
/** introAt: the clock time the opening started (null until the loading screen goes and the knight is in) */
type Motion = { introAt: number | null; pointer: { x: number; y: number }; spin: Spin };

const newMotion = (): Motion => ({
  introAt: null,
  pointer: { x: 0, y: 0 },
  spin: { yaw: 0, pitch: 0, vel: 0, dragging: false, x: 0, y: 0, at: 0, used: false },
});

/** a narrow (portrait) frame steps back until the head and crown fit across it */
const homeDistance = (aspect: number) => HOME_DISTANCE * Math.max(1, FULL_VIEW_ASPECT / aspect);
/** how far a frame is towards a phone's portrait, 0..1 */
const tall = (aspect: number) => THREE.MathUtils.clamp((FULL_VIEW_ASPECT - aspect) / 0.3, 0, 1);
/** …and looks from lower down, which lifts the head into the tall frame's upper half (the word stands higher too, above the crown: see TITLE_BOX.phoneDown) */
const homeHeight = (aspect: number) => CAMERA_Y - 0.45 * tall(aspect);
const titleDown = (aspect: number) => THREE.MathUtils.lerp(TITLE_BOX.down, TITLE_BOX.phoneDown, tall(aspect));
/** how far down the frame the foot of the bust lands, in frame heights (beyond 1 it is below the frame) */
const bustFoot = (aspect: number) =>
  0.5 + (homeHeight(aspect) - (DROP - STAGE_HEIGHT / 2)) / (2 * homeDistance(aspect) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));

/**
 * The knight stays solid over the next screen's top, in front of the
 * hero's darkening, and fades out only in a short band just above the foot
 * of the bust (FOOT_FADE), so its flat underside never shows. In a wide
 * frame the foot lies below the hero, near the end of the bleed; a tall
 * (phone) frame shows the whole bust. As a CSS mask over the scene, whose
 * height is the hero's × (1 + bleed).
 */
const FOOT_FADE = 0.12;
function fadeMask(aspect: number, bleed: number) {
  const end = Math.min(bustFoot(aspect) + 0.03, 1 + bleed);
  const start = end - FOOT_FADE;
  const at = (t: number) => `${(((start + (end - start) * t) / (1 + bleed)) * 100).toFixed(3)}%`;
  // eased, so the end leaves no edge
  return `linear-gradient(to bottom, #000 ${at(0)}, rgba(0,0,0,0.6) ${at(0.3)}, rgba(0,0,0,0.25) ${at(0.6)}, rgba(0,0,0,0.06) ${at(0.82)}, transparent ${at(0.97)})`;
}

// ---------------------------------------------------------------- the steel

/** shared by every steel material: the scratch photo, and the figure's own space (so the scratches stay put while it turns) */
const steel = {
  uBumpTex: { value: null as THREE.Texture | null },
  uBump: { value: 0 },
  uBumpTile: { value: BUMP_TILE },
  uRootInv: { value: new THREE.Matrix4() },
};
type PaintUniforms = { on: { value: number }; base: { value: THREE.Color }; flat: { value: THREE.Color } };

/**
 * The model's plain materials made into black-anodised chrome, with the
 * paint layer on top where there is one (the supplied page's shader, at its
 * shipped settings: all chrome, anodised, worn bump on).
 */
function steelify(material: THREE.MeshStandardMaterial) {
  material.envMapIntensity = ENV_ON_STEEL;
  const paint: PaintUniforms = (material.userData.paint ??= {
    on: { value: 0 },
    base: { value: new THREE.Color() },
    flat: { value: new THREE.Color() },
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, steel, { uPaint: paint.on, uPaintBase: paint.base, uPaintFlat: paint.flat });
    // vRestPos / vRestN: position and normal in the figure's own space
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRestPos; varying vec3 vRestN; uniform mat4 uRootInv;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vRestPos = (uRootInv * modelMatrix * vec4(position, 1.0)).xyz;
        vRestN = mat3(uRootInv) * mat3(modelMatrix) * objectNormal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uPaint; uniform vec3 uPaintBase; uniform vec3 uPaintFlat;
        uniform sampler2D uBumpTex; uniform float uBump; uniform float uBumpTile; varying vec3 vRestPos; varying vec3 vRestN;
        // height from the worn-metal photo, projected from three sides; subtracting a blurred copy keeps the scratches and drops the photo's own lighting
        float wornTap(vec2 uv) {
          uv *= vec2(1.0, 1.474) * uBumpTile;
          return texture2D(uBumpTex, uv).g - texture2D(uBumpTex, uv, 5.0).g;
        }
        float wornHeight(vec3 p, vec3 w) { return wornTap(p.zy) * w.x + wornTap(p.xz) * w.y + wornTap(p.xy) * w.z; }
        // how much each of the three projections counts at this point of the surface
        vec3 triW() { vec3 w = pow(abs(normalize(vRestN)), vec3(4.0)); return w / (w.x + w.y + w.z); }`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        // paint: what the map says, masked by how far it is from the bare base coat; the steel sees the plain colour
        vec3 painted = diffuseColor.rgb; float paintMask = 0.0;
        if (uPaint > 0.0) {
          vec3 off = abs(painted - uPaintBase);
          paintMask = smoothstep(0.03, 0.35, max(off.r, max(off.g, off.b)));
          diffuseColor.rgb = uPaintFlat;
        }
        float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        // black-anodised chrome: a black mirror, faintly cool, bright only at glancing angles; near-mirror polish
        diffuseColor.rgb = vec3(0.036, 0.038, 0.046) + vec3(lum) * 0.035;
        roughnessFactor = clamp(0.055 + roughnessFactor * 0.1, 0.05, 0.16);
        // the paint on top: its own colour, not metal, matte
        diffuseColor.rgb = mix(diffuseColor.rgb, painted, paintMask);
        metalnessFactor = 1.0 - paintMask;
        roughnessFactor = mix(roughnessFactor, 0.5, paintMask);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        if (uBump > 0.0) {
          vec3 bw = triW();
          vec3 bx = vRestPos + dFdx(vRestPos), by = vRestPos + dFdy(vRestPos);
          vec2 dH = vec2(wornHeight(bx, bw), wornHeight(by, bw)) - wornHeight(vRestPos, bw);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          if (abs(det) > 1e-14) normal = normalize(normal - uBump * (dH.x * r1 + dH.y * r2) / det);
        }`,
      );
  };
}

/** the scratch photo, once; mirrored so its edges never show a seam */
let bumpStarted = false;
function loadBump(anisotropy: number) {
  if (bumpStarted) return;
  bumpStarted = true;
  new THREE.TextureLoader().load(BUMP_MAP, (t) => {
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.anisotropy = anisotropy;
    steel.uBumpTex.value = t;
    steel.uBump.value = BUMP_HEIGHT;
  });
}

// ---------------------------------------------------------------- the knight

/** the web copy's size in bytes, for when the server does not give the length (scripts/build-home-hero-assets.mjs prints it) */
const MODEL_BYTES = 2_274_336;
/** how much of the wait each part is: the model, then the paint maps together */
const MODEL_SHARE = 0.85;
/** how far the knight's download has got: 0..1 for the model's bytes, and how many paint maps are in */
const loading = { model: 0, maps: 0, listeners: new Set<(share: number) => void>() };
const loadedShare = () => MODEL_SHARE * loading.model + (1 - MODEL_SHARE) * (loading.maps / Object.keys(PAINT).length);
const reportLoading = () => loading.listeners.forEach((listener) => listener(loadedShare()));

let knightPromise: Promise<THREE.Object3D> | null = null;
/**
 * The model, stood on stage once, painted: scaled to STAGE_HEIGHT and
 * centred on the origin, every mesh casting and receiving shadow, every
 * material made steel. It resolves once the paint maps are on too, so it
 * never shows bare first. Its progress is reported to `loading`'s listeners.
 */
function loadKnight(anisotropy: number) {
  if (!knightPromise) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const textures = new THREE.TextureLoader();
    const maps = Promise.all(
      Object.entries(PAINT).map(async ([name, set]) => {
        const t = await textures.loadAsync(set.src);
        loading.maps++;
        reportLoading();
        t.flipY = false; // the glTF UV convention
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = anisotropy;
        return [name, t] as const;
      }),
    );
    const gltfLoaded = loader
      .loadAsync(HERO_MODEL, (e) => {
        loading.model = Math.min(1, e.loaded / (e.lengthComputable && e.total ? e.total : MODEL_BYTES));
        reportLoading();
      })
      .then((gltf) => {
        loading.model = 1;
        reportLoading();
        return gltf;
      });
    knightPromise = Promise.all([gltfLoaded, maps]).then(([gltf, painted]) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const k = STAGE_HEIGHT / size.y;
      model.scale.setScalar(k);
      model.position.copy(centre).multiplyScalar(-k);
      // the bounding box is lopsided (the crown's spikes reach further on one side): moved across so the helmet stands on the turning axis, the screen's centre line
      const helmet = model.getObjectByName("Helmet");
      if (helmet) {
        model.updateMatrixWorld(true);
        model.position.x -= new THREE.Box3().setFromObject(helmet).getCenter(new THREE.Vector3()).x;
      }
      const paintMaps = new Map(painted);
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        steelify(mat);
        const map = paintMaps.get(mat.name);
        const set = PAINT[mat.name];
        if (map && set && mat.map !== map) {
          const paint = mat.userData.paint as PaintUniforms;
          paint.flat.value.copy(mat.color);
          paint.base.value.setRGB(set.base[0] / 255, set.base[1] / 255, set.base[2] / 255, THREE.SRGBColorSpace);
          paint.on.value = 1;
          mat.color.set(0xffffff);
          mat.map = map;
          mat.needsUpdate = true;
        }
      });
      return model;
    });
  }
  return knightPromise;
}

// ---------------------------------------------------------------- the studio

/** Soft boxes on black, so the steel has something to reflect (the supplied page's "studio" light). */
function lightWithStudio(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x000000);
  const made: THREE.Mesh[] = [];
  const panel = (w: number, h: number, color: number, intensity: number, at: [number, number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    made.push(mesh);
  };
  panel(7, 9, 0xffffff, 9, [-7, 5, 6]); // big key box, upper left
  panel(1.2, 10, 0xffffff, 14, [8, 1, 2]); // thin strip, right edge highlight
  panel(9, 2.5, 0xdfe6ff, 5, [0, 9, -1]); // top strip
  panel(6, 6, RED, 5, [5, -1, -8]); // red glow from behind, ties the steel to the lettering
  panel(8, 3, 0xffffff, 1.2, [0, -7, 4]); // faint floor bounce
  const pmrem = new THREE.PMREMGenerator(gl);
  const env = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  for (const mesh of made) {
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
  scene.environment = env;
  scene.environmentIntensity = ROOM_INTENSITY;
  return () => {
    scene.environment = null;
    env.dispose();
  };
}

let areaLightsReady = false;
const initAreaLights = () => {
  if (areaLightsReady) return;
  areaLightsReady = true;
  RectAreaLightUniformsLib.init();
};

// ---------------------------------------------------------------- the word

/**
 * Where each letter of a word starts, in ems from the first one's origin, as
 * set in the supplied lettering (fitted to it letter by letter). The font's
 * own kerning sets them differently; these overlap as the design does (R
 * into T, F into O, the I sitting on the L's tail), and the outline is drawn
 * round the letters together, so nothing crosses where they meet.
 */
const LETTER_AT: Record<string, number[]> = {
  PORTFOLIO: [0, 0.4519, 0.8381, 1.206, 1.6658, 2.0625, 2.4618, 2.7036, 2.9295],
};
/** the size the letters are measured at */
const MEASURE_PX = 300;

type Spacing = { at: number[]; left: number; right: number; up: number; down: number };
/** The letters' starts (LETTER_AT, or the font's own spacing for any other word) and the ink's extent, in ems from the first letter's origin and the baseline. */
function spaceLetters(text: string, family: string): Spacing {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = `400 ${MEASURE_PX}px ${family}`;
  const letters = [...text];
  const at = LETTER_AT[text] ?? letters.map((_, i) => ctx.measureText(letters.slice(0, i).join("")).width / MEASURE_PX);
  const ms = letters.map((ch) => ctx.measureText(ch));
  return {
    at,
    left: Math.min(...ms.map((m, i) => at[i] - m.actualBoundingBoxLeft / MEASURE_PX)),
    right: Math.max(...ms.map((m, i) => at[i] + m.actualBoundingBoxRight / MEASURE_PX)),
    up: Math.max(...ms.map((m) => m.actualBoundingBoxAscent)) / MEASURE_PX,
    down: Math.max(...ms.map((m) => m.actualBoundingBoxDescent)) / MEASURE_PX,
  };
}

/** The word as a red outline across the frame, drawn at the screen's resolution; returns where its ink landed. */
async function drawTitle(canvas: HTMLCanvasElement, text: string, family: string, size: Size): Promise<TitleRect> {
  await document.fonts.load(`400 ${MEASURE_PX}px ${family}`, text);
  const dpr = Math.min(window.devicePixelRatio, 2);
  const { width: W, height: H } = size;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  // set in ems, then scaled to the wanted ink width
  const s = spaceLetters(text, family);
  const inkW = Math.min(W * TITLE_BOX.wide, H * TITLE_BOX.maxPerHeight);
  const px = inkW / (s.right - s.left);
  // the word's middle: as high as asked, but its top never up into the menu's row
  const lowest = (menuFoot(W) + MENU_CLEAR * W + (s.up * px + s.down * px) / 2) / H;
  const share = Math.max(titleDown(W / Math.max(1, H)), lowest);
  const x0 = W / 2 - inkW / 2 - s.left * px;
  const baseline = H * share + ((s.up - s.down) * px) / 2;
  const letters = [...text];
  ctx.font = `400 ${px}px ${family}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  // the outline of the letters together: every letter stroked twice as thick, then every letter's inside cleared, which leaves the outer half of each stroke and none where a letter overlaps another
  ctx.strokeStyle = TITLE_RED;
  ctx.lineWidth = 2 * TITLE_BOX.outline * W;
  ctx.lineJoin = "miter";
  ctx.miterLimit = 4;
  letters.forEach((ch, i) => ctx.strokeText(ch, x0 + s.at[i] * px, baseline));
  ctx.globalCompositeOperation = "destination-out";
  letters.forEach((ch, i) => ctx.fillText(ch, x0 + s.at[i] * px, baseline));
  ctx.globalCompositeOperation = "source-over";
  return { w: inkW / W, h: ((s.up + s.down) * px) / H, down: share };
}

/** The word's light: a red panel the size of the word, standing where it appears and facing the figure. */
function layGlow(light: THREE.RectAreaLight, rect: TitleRect, aspect: number) {
  const dist = homeDistance(aspect) - TITLE_Z;
  const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist;
  light.width = viewH * aspect * rect.w;
  light.height = viewH * rect.h;
  light.position.set(0, homeHeight(aspect) + viewH * (0.5 - rect.down), TITLE_Z + 0.05);
  light.lookAt(0, -0.2, 0);
}

// ---------------------------------------------------------------- the picture

type Picture = { composer: EffectComposer; gtao: GTAOPass };
/** Scene → ambient occlusion → tone curve, on a multisampled float target (the supplied page's chain; its bloom is off in this light). */
function makePicture(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, size: Size, dpr: number): Picture {
  const target = new THREE.WebGLRenderTarget(size.width, size.height, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(gl, target);
  composer.setPixelRatio(dpr);
  composer.setSize(size.width, size.height);
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, size.width, size.height);
  gtao.updateGtaoMaterial({ radius: 0.1, distanceExponent: 1.4, thickness: 1.2, scale: 1.3, samples: 16 });
  composer.addPass(gtao);
  composer.addPass(new OutputPass());
  return { composer, gtao };
}
function resizePicture(picture: Picture, size: Size, dpr: number) {
  picture.composer.setPixelRatio(dpr);
  picture.composer.setSize(size.width, size.height);
}
function disposePicture(picture: Picture) {
  picture.composer.dispose();
  picture.gtao.dispose();
}

// ---------------------------------------------------------------- the motion

/** The page owns the wheel and vertical swipes; the knight gets the drag. */
function listen(el: HTMLElement, motion: Motion) {
  const { spin, pointer } = motion;
  const before = { cursor: el.style.cursor, touchAction: el.style.touchAction };
  el.style.cursor = "grab";
  el.style.touchAction = "pan-y";

  const hover = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const down = (e: PointerEvent) => {
    spin.dragging = true;
    spin.used = true;
    spin.vel = 0;
    spin.x = e.clientX;
    spin.y = e.clientY;
    spin.at = performance.now();
    el.setPointerCapture(e.pointerId);
    el.style.cursor = "grabbing";
  };
  const move = (e: PointerEvent) => {
    if (!spin.dragging) return;
    const dx = (e.clientX - spin.x) / window.innerWidth;
    const dy = (e.clientY - spin.y) / window.innerHeight;
    spin.x = e.clientX;
    spin.y = e.clientY;
    const turn = dx * Math.PI * 1.8; // a full drag across the screen is most of a turn
    const now = performance.now();
    const gap = Math.max(8, now - spin.at) / 1000;
    spin.at = now;
    spin.yaw += turn;
    spin.vel = Math.max(-5, Math.min(5, 0.6 * spin.vel + 0.4 * (turn / gap))); // smoothed speed, capped
    // a finger's vertical travel belongs to the page's scroll, not to the knight's tilt
    if (e.pointerType !== "touch") spin.pitch = Math.max(-0.55, Math.min(0.55, spin.pitch + dy * 1.4));
  };
  const release = () => {
    if (!spin.dragging) return;
    spin.dragging = false;
    el.style.cursor = "grab";
    if (performance.now() - spin.at > 120) spin.vel = 0; // held still before letting go: no coasting
  };
  const reset = () => {
    spin.yaw = 0;
    spin.pitch = 0;
    spin.vel = 0;
    spin.used = false;
  };

  window.addEventListener("pointermove", hover);
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", release);
  window.addEventListener("pointerup", release); // also a release that lands outside the canvas
  window.addEventListener("blur", release);
  el.addEventListener("dblclick", reset);
  return () => {
    window.removeEventListener("pointermove", hover);
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", release);
    el.removeEventListener("pointercancel", release);
    el.removeEventListener("lostpointercapture", release);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("blur", release);
    el.removeEventListener("dblclick", reset);
    el.style.cursor = before.cursor;
    el.style.touchAction = before.touchAction;
  };
}

type Cast = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** the hero's frame, which the picture is composed for; the canvas runs on below it by bleed × its height */
  size: Size;
  bleed: number;
  pivot: THREE.Group | null;
  key: THREE.DirectionalLight | null;
  rim: THREE.PointLight | null;
  glow: THREE.RectAreaLight | null;
  title: TitleRect | null;
  titleCanvas: HTMLCanvasElement | null;
};
/** One frame: the opening (the word's flicker, the knight's lights coming up), the sway and the lean after the pointer, the drag and its coast. */
function act(motion: Motion, cast: Cast, dt: number, t: number, reducedMotion: boolean) {
  const { spin, pointer } = motion;
  // the opening: seconds since it started (negative before); reduced motion has no flicker and no dark beat
  const since = motion.introAt === null ? -1 : t - motion.introAt;
  const word = reducedMotion ? (since >= 0 ? 1 : 0) : neon(since - INTRO_DARK_S);
  const halo = reducedMotion ? 0 : word * (1 - THREE.MathUtils.clamp((since - INTRO_DARK_S - FLICKER_S) / HALO_S, 0, 1));
  const lit = THREE.MathUtils.clamp((since - (reducedMotion ? 0 : INTRO_DARK_S + FLICKER_S + AFTER_WORD_S)) / REVEAL_S, 0, 1);
  const ease = lit * lit * (3 - 2 * lit);
  if (cast.key) cast.key.intensity = KEY_INTENSITY * ease;
  if (cast.rim) cast.rim.intensity = RIM_INTENSITY * ease;
  cast.scene.environmentIntensity = ROOM_INTENSITY * ease;

  if (!spin.dragging) {
    spin.yaw += spin.vel * dt; // coasts briefly after it is let go
    spin.vel *= Math.exp(-dt * 4);
  }
  // once the visitor takes hold, the hover sway stops until reset; reduced motion never sways
  const drift = spin.used || reducedMotion ? 0 : 1;
  const ty = TURN + spin.yaw + (pointer.x * 0.32 + Math.sin(t * 0.35) * 0.05) * drift + (1 - ease) * 0.5;
  const tx = spin.pitch + pointer.y * 0.07 * drift;
  const follow = Math.min(1, dt * (spin.used ? 14 : 3));
  if (cast.pivot) {
    cast.pivot.rotation.y += (ty - cast.pivot.rotation.y) * follow;
    cast.pivot.rotation.x += (tx - cast.pivot.rotation.x) * follow;
    cast.pivot.updateMatrixWorld();
    steel.uRootInv.value.copy(cast.pivot.matrixWorld).invert();
  }
  // the word drifts the other way, for depth; it flickers on with a neon halo that dies away
  if (cast.titleCanvas) {
    const style = cast.titleCanvas.style;
    style.transform = `translateX(${(-pointer.x * 0.3 * drift).toFixed(3)}vw)`;
    style.opacity = String(word);
    const filter = halo > 0.01 ? `drop-shadow(0 0 ${(0.6 * halo).toFixed(2)}vw rgba(255, 40, 40, ${(0.85 * halo).toFixed(2)}))` : "none";
    if (style.filter !== filter) style.filter = filter;
  }

  const aspect = cast.size.width / Math.max(1, cast.size.height);
  cast.camera.position.set(0, homeHeight(aspect), homeDistance(aspect));
  // framed for the hero, with the view carried on below it over the bleed (the knight's lower half runs down into the next screen)
  const view = cast.camera.view;
  const fullHeight = cast.size.height * (1 + cast.bleed);
  if (cast.camera.aspect !== aspect || !view || view.fullWidth !== cast.size.width || view.fullHeight !== cast.size.height || view.height !== fullHeight) {
    cast.camera.aspect = aspect;
    cast.camera.setViewOffset(cast.size.width, cast.size.height, 0, 0, cast.size.width, fullHeight); // also updates the projection
  }
  if (cast.glow) {
    // the word's light flickers with it (the flashes catch the knight in the dark), a little stronger while it glows
    cast.glow.intensity = cast.title ? GLOW_INTENSITY * word * (1 + halo) : 0;
    if (cast.title) layGlow(cast.glow, cast.title, aspect);
  }
}

// ---------------------------------------------------------------- the components

function Stage({
  titleRect,
  titleCanvas,
  bleed,
  start,
  instant,
  reducedMotion,
  compact,
  onReady,
}: {
  titleRect: RefObject<TitleRect | null>;
  titleCanvas: RefObject<HTMLCanvasElement | null>;
  bleed: number;
  start: boolean;
  instant: boolean;
  reducedMotion: boolean;
  compact: boolean;
  onReady: () => void;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera as THREE.PerspectiveCamera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const pivot = useRef<THREE.Group>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.PointLight>(null);
  const glow = useRef<THREE.RectAreaLight>(null);
  const motion = useRef<Motion>(newMotion());
  const picture = useRef<Picture | null>(null);

  useEffect(() => lightWithStudio(scene, gl), [scene, gl]);
  useEffect(() => listen(gl.domElement, motion.current), [gl]);
  // if the browser takes the GPU context away the canvas would show blank (white, in some browsers): it is hidden until the context is back
  useEffect(() => {
    const el = gl.domElement;
    const lost = () => (el.style.visibility = "hidden");
    const back = () => (el.style.visibility = "");
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", back);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", back);
    };
  }, [gl]);
  useEffect(() => loadBump(gl.capabilities.getMaxAnisotropy()), [gl]);

  // the picture chain, rebuilt only with the renderer; resized with the frame
  useEffect(() => {
    const drawn = gl.getSize(new THREE.Vector2());
    const made = makePicture(gl, scene, camera, { width: drawn.x, height: drawn.y }, gl.getPixelRatio());
    picture.current = made;
    return () => {
      picture.current = null;
      disposePicture(made);
    };
  }, [gl, scene, camera]);
  useEffect(() => {
    if (picture.current) resizePicture(picture.current, size, dpr);
  }, [size, dpr]);

  // the knight
  const [knight, setKnight] = useState<THREE.Object3D | null>(null);
  useEffect(() => {
    let live = true;
    loadKnight(gl.capabilities.getMaxAnisotropy()).then((model) => {
      if (live) setKnight(model);
    });
    return () => {
      live = false;
    };
  }, [gl]);
  useEffect(() => {
    if (knight) onReady();
  }, [knight, onReady]);

  // priority 1: this draws the frame (through the picture chain) instead of the default render
  useFrame((_, delta) => {
    // The page's own clock, not the scene's: the scene's restarts from 0
    // whenever drawing resumes (scrolled away and back), which would make the
    // opening look not yet played and run it again.
    const t = performance.now() / 1000;
    // the opening starts with the first frame drawn once the loading screen has gone
    // (instant: as if it had played long ago)
    if (start && knight && motion.current.introAt === null) motion.current.introAt = t - (instant ? 3600 : 0);
    act(
      motion.current,
      {
        scene,
        camera,
        size: { width: size.width, height: size.height / (1 + bleed) },
        bleed,
        pivot: pivot.current,
        key: key.current,
        rim: rim.current,
        glow: glow.current,
        title: titleRect.current,
        titleCanvas: titleCanvas.current,
      },
      Math.min(delta, 0.05),
      t,
      reducedMotion,
    );
    if (picture.current) picture.current.composer.render();
    else gl.render(scene, camera);
  }, 1);

  const shadowMap = compact ? 2048 : 4096;
  return (
    <>
      {/* the key comes up in the opening */}
      <directionalLight
        ref={key}
        position={[-3.5, 4.5, 4]}
        intensity={0}
        castShadow
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
        shadow-radius={4}
      >
        <orthographicCamera attach="shadow-camera" args={[-2, 2, 2, -2, 0.5, 16]} />
      </directionalLight>
      <pointLight ref={rim} color={RED} intensity={0} distance={12} decay={1.6} position={[2.6, 0.6, -2.2]} />
      {/* the word as a light; only the knight is lit, the word itself is flat colour on its own canvas */}
      <rectAreaLight ref={glow} args={[0xff1a26, 0, 4, 1.4]} />

      <group ref={pivot} position={[0, DROP, 0]}>
        {knight ? <primitive object={knight} /> : null}
      </group>
    </>
  );
}

export function HeroScene({
  title,
  titleFamily,
  bleed,
  reducedMotion,
  running,
  start,
  instant = false,
  onReady,
  onProgress,
}: {
  /** the big word behind the figure */
  title: string;
  /** its font family, as CSS names it (the letters are set at regular weight) */
  titleFamily: string;
  /**
   * How far the knight runs on below the hero, as a share of the hero's
   * height. The scene fills its parent, which is the hero plus this much
   * (see HomeHero); the picture is framed for the hero alone, and over the
   * bleed the knight fades out.
   */
  bleed: number;
  reducedMotion: boolean;
  /** false while the hero is off screen: no frames are drawn */
  running: boolean;
  /** the loading screen has gone: the opening plays (until then the word is off and the knight unlit) */
  start: boolean;
  /** no opening: the word is on and the knight lit as soon as it is in */
  instant?: boolean;
  onReady: () => void;
  /** how much of the knight has downloaded, 0..1 (1 is reported before onReady) */
  onProgress?: (share: number) => void;
}) {
  useEffect(() => {
    if (!onProgress) return;
    loading.listeners.add(onProgress);
    onProgress(loadedShare());
    return () => {
      loading.listeners.delete(onProgress);
    };
  }, [onProgress]);
  // phones: a lighter picture (smaller shadow map, lower pixel ratio)
  const compact = useMemo(() => window.matchMedia("(max-width: 767px), (pointer: coarse)").matches, []);
  const frame = useRef<HTMLDivElement>(null);
  const titleCanvas = useRef<HTMLCanvasElement>(null);
  const titleRect = useRef<TitleRect | null>(null);
  const [aspect, setAspect] = useState(16 / 9);
  initAreaLights();

  // the word, redrawn whenever the frame changes size
  useEffect(() => {
    const el = frame.current;
    const canvas = titleCanvas.current;
    if (!el || !canvas) return;
    let live = true;
    let drawn = "";
    const draw = () => {
      const size = { width: el.clientWidth, height: Math.round(el.clientHeight / (1 + bleed)) };
      const key = `${size.width}x${size.height}@${window.devicePixelRatio}`;
      if (!size.width || !size.height || key === drawn) return;
      drawn = key;
      setAspect(size.width / size.height);
      drawTitle(canvas, title, titleFamily, size).then((rect) => {
        if (live) titleRect.current = rect;
      });
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(el);
    return () => {
      live = false;
      watch.disconnect();
    };
  }, [title, titleFamily, bleed]);

  // the hero's share of the frame (the word's canvas); the knight fades out towards the foot of the bust
  const hero = `${(100 / (1 + bleed)).toFixed(3)}%`;
  const fade = fadeMask(aspect, bleed);
  return (
    <div ref={frame} className="absolute inset-0">
      <canvas ref={titleCanvas} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 w-full" style={{ height: hero, opacity: 0 }} />
      <Canvas
        // the rotation is given so the camera keeps looking straight ahead (left out, it would be aimed at the origin)
        camera={{ position: [0, CAMERA_Y, HOME_DISTANCE], rotation: [0, 0, 0], fov: FOV, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
        shadows="percentage"
        dpr={compact ? [1, 1.5] : [1, 2]}
        frameloop={running ? "always" : "never"}
        style={{ position: "absolute", inset: 0, maskImage: fade, WebkitMaskImage: fade }}
      >
        <Stage
          titleRect={titleRect}
          titleCanvas={titleCanvas}
          bleed={bleed}
          start={start}
          instant={instant}
          reducedMotion={reducedMotion}
          compact={compact}
          onReady={onReady}
        />
      </Canvas>
    </div>
  );
}
