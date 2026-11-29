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
 * Motion: the lights come up as the model arrives while it turns to face
 * the viewer; then it sways a little and leans after the pointer, the word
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
 * The word, from the design: its ink is 84.9% of the frame wide and its
 * middle 42.7% down; on tall, narrow frames the height caps the width. Its
 * outline is 3px on a 1920px-wide frame.
 */
const TITLE_BOX = { wide: 0.8486, down: 0.4269, maxPerHeight: 1.512, outline: 3 / 1920 };

type Size = { width: number; height: number };
/** where the word ended up, as shares of the frame */
type TitleRect = { w: number; h: number; down: number };
/** the visitor's hold on the knight; vel is in radians per second */
type Spin = { yaw: number; pitch: number; vel: number; dragging: boolean; x: number; y: number; at: number; used: boolean };
type Motion = { ready: number; pointer: { x: number; y: number }; spin: Spin };

const newMotion = (): Motion => ({
  ready: 0,
  pointer: { x: 0, y: 0 },
  spin: { yaw: 0, pitch: 0, vel: 0, dragging: false, x: 0, y: 0, at: 0, used: false },
});

/** a narrow (portrait) frame steps back until the head and crown fit across it */
const homeDistance = (aspect: number) => HOME_DISTANCE * Math.max(1, FULL_VIEW_ASPECT / aspect);
/** how far a frame is towards a phone's portrait, 0..1 */
const tall = (aspect: number) => THREE.MathUtils.clamp((FULL_VIEW_ASPECT - aspect) / 0.3, 0, 1);
/** …and looks from lower down, which lifts the head into the tall frame's upper half (the word is lifted with it) */
const homeHeight = (aspect: number) => CAMERA_Y - 0.45 * tall(aspect);
const titleDown = (aspect: number) => TITLE_BOX.down - 0.1 * tall(aspect);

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

let knightPromise: Promise<THREE.Object3D> | null = null;
/**
 * The model, stood on stage once, painted: scaled to STAGE_HEIGHT and
 * centred on the origin, every mesh casting and receiving shadow, every
 * material made steel. It resolves once the paint maps are on too, so it
 * never shows bare first.
 */
function loadKnight(anisotropy: number) {
  if (!knightPromise) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const textures = new THREE.TextureLoader();
    const maps = Promise.all(
      Object.entries(PAINT).map(async ([name, set]) => {
        const t = await textures.loadAsync(set.src);
        t.flipY = false; // the glTF UV convention
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = anisotropy;
        return [name, t] as const;
      }),
    );
    knightPromise = Promise.all([loader.loadAsync(HERO_MODEL), maps]).then(([gltf, painted]) => {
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

/** the clear space between neighbouring letters of the word, in ems */
const LETTER_GAP = 0.07;
/** the size the letters are measured at */
const SPACING_PX = 300;

type Spacing = { at: number[]; left: number; right: number; up: number; down: number };
const spacings = new Map<string, Spacing>();
/**
 * Where each letter of the word starts, in ems, so neighbours keep the same
 * clear space between them. The font's own kerning packs these blackletter
 * capitals so tight their outlines cross; instead each letter's ink is
 * traced row by row and the next one is set LETTER_GAP clear of it at its
 * nearest point (diagonals included), so even a swash such as the L's tail
 * runs under its neighbour without touching it. Also the ink's extent, in
 * ems from the first letter's origin and the baseline.
 */
function spaceLetters(text: string, family: string): Spacing {
  const key = `${family}|${text}`;
  const known = spacings.get(key);
  if (known) return known;
  const font = `400 ${SPACING_PX}px ${family}`;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const letters = [...text].map((ch) => {
    ctx.font = font;
    const m = ctx.measureText(ch);
    const pad = Math.ceil(SPACING_PX * 0.1);
    const ox = Math.round(pad + m.actualBoundingBoxLeft);
    const oy = Math.round(pad + m.actualBoundingBoxAscent);
    canvas.width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + pad * 2;
    canvas.height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + pad * 2;
    ctx.font = font; // resizing the canvas resets it
    ctx.fillText(ch, ox, oy);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // per pixel row (from the baseline): the ink's leftmost and rightmost edge (from the letter's origin)
    const rowLeft = new Map<number, number>();
    const rowRight = new Map<number, number>();
    for (let y = 0; y < height; y++) {
      let l = -1;
      let r = -1;
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 40) {
          if (l < 0) l = x;
          r = x;
        }
      }
      if (l >= 0) {
        rowLeft.set(y - oy, l - ox);
        rowRight.set(y - oy, r + 1 - ox);
      }
    }
    return { m, rowLeft, rowRight };
  });
  const gap = LETTER_GAP * SPACING_PX;
  const band = Math.ceil(gap);
  const at = [0];
  for (let i = 1; i < letters.length; i++) {
    const a = letters[i - 1];
    const b = letters[i];
    let need = a.m.width; // no ink rows in common (a space): the plain advance
    let found = false;
    for (const [y, r] of a.rowRight) {
      for (let dy = -band; dy <= band; dy++) {
        const l = b.rowLeft.get(y + dy);
        if (l === undefined) continue;
        const clear = r - l + Math.sqrt(Math.max(0, gap * gap - dy * dy));
        need = found ? Math.max(need, clear) : clear;
        found = true;
      }
    }
    at.push(at[i - 1] + need);
  }
  const first = letters[0].m;
  const last = letters[letters.length - 1].m;
  const spacing: Spacing = {
    at: at.map((x) => x / SPACING_PX),
    left: -first.actualBoundingBoxLeft / SPACING_PX,
    right: (at[at.length - 1] + last.actualBoundingBoxRight) / SPACING_PX,
    up: Math.max(...letters.map((l) => l.m.actualBoundingBoxAscent)) / SPACING_PX,
    down: Math.max(...letters.map((l) => l.m.actualBoundingBoxDescent)) / SPACING_PX,
  };
  spacings.set(key, spacing);
  return spacing;
}

/** The word as a red outline across the frame, drawn at the screen's resolution; returns where its ink landed. */
async function drawTitle(canvas: HTMLCanvasElement, text: string, family: string, size: Size): Promise<TitleRect> {
  await document.fonts.load(`400 ${SPACING_PX}px ${family}`, text);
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
  const share = titleDown(W / Math.max(1, H));
  const x0 = W / 2 - inkW / 2 - s.left * px;
  const baseline = H * share + ((s.up - s.down) * px) / 2;
  ctx.font = `400 ${px}px ${family}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.strokeStyle = TITLE_RED;
  ctx.lineWidth = TITLE_BOX.outline * W;
  ctx.lineJoin = "miter";
  ctx.miterLimit = 4;
  [...text].forEach((ch, i) => ctx.strokeText(ch, x0 + s.at[i] * px, baseline));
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

const startReveal = (motion: Motion, reducedMotion: boolean) => {
  if (motion.ready === 0) motion.ready = reducedMotion ? 1 : 0.0001;
};

type Cast = {
  camera: THREE.PerspectiveCamera;
  size: Size;
  pivot: THREE.Group | null;
  key: THREE.DirectionalLight | null;
  rim: THREE.PointLight | null;
  glow: THREE.RectAreaLight | null;
  title: TitleRect | null;
  titleCanvas: HTMLCanvasElement | null;
};
/** One frame: the reveal, the sway and the lean after the pointer, the drag and its coast. */
function act(motion: Motion, cast: Cast, dt: number, t: number, reducedMotion: boolean) {
  const { spin, pointer } = motion;
  if (motion.ready > 0 && motion.ready < 1) motion.ready = Math.min(1, motion.ready + dt / REVEAL_S);
  const ease = motion.ready * motion.ready * (3 - 2 * motion.ready);
  if (cast.key) cast.key.intensity = KEY_INTENSITY * ease;
  if (cast.rim) cast.rim.intensity = RIM_INTENSITY * ease;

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
  // the word drifts the other way, for depth
  if (cast.titleCanvas) cast.titleCanvas.style.transform = `translateX(${(-pointer.x * 0.3 * drift).toFixed(3)}vw)`;

  const aspect = cast.size.width / Math.max(1, cast.size.height);
  cast.camera.position.set(0, homeHeight(aspect), homeDistance(aspect));
  if (cast.glow) {
    cast.glow.intensity = cast.title ? GLOW_INTENSITY * ease : 0;
    if (cast.title) layGlow(cast.glow, cast.title, aspect);
  }
}

// ---------------------------------------------------------------- the components

function Stage({
  titleRect,
  titleCanvas,
  reducedMotion,
  compact,
  onReady,
}: {
  titleRect: RefObject<TitleRect | null>;
  titleCanvas: RefObject<HTMLCanvasElement | null>;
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
    if (!knight) return;
    startReveal(motion.current, reducedMotion);
    onReady();
  }, [knight, reducedMotion, onReady]);

  // priority 1: this draws the frame (through the picture chain) instead of the default render
  useFrame((state, delta) => {
    act(
      motion.current,
      {
        camera,
        size,
        pivot: pivot.current,
        key: key.current,
        rim: rim.current,
        glow: glow.current,
        title: titleRect.current,
        titleCanvas: titleCanvas.current,
      },
      Math.min(delta, 0.05),
      state.clock.elapsedTime,
      reducedMotion,
    );
    if (picture.current) picture.current.composer.render();
    else gl.render(scene, camera);
  }, 1);

  const shadowMap = compact ? 2048 : 4096;
  return (
    <>
      {/* the key fades in once the model is ready */}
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
  reducedMotion,
  running,
  onReady,
}: {
  /** the big word behind the figure */
  title: string;
  /** its font family, as CSS names it (the letters are set at regular weight) */
  titleFamily: string;
  reducedMotion: boolean;
  /** false while the hero is off screen: no frames are drawn */
  running: boolean;
  onReady: () => void;
}) {
  // phones: a lighter picture (smaller shadow map, lower pixel ratio)
  const compact = useMemo(() => window.matchMedia("(max-width: 767px), (pointer: coarse)").matches, []);
  const frame = useRef<HTMLDivElement>(null);
  const titleCanvas = useRef<HTMLCanvasElement>(null);
  const titleRect = useRef<TitleRect | null>(null);
  initAreaLights();

  // the word, redrawn whenever the frame changes size
  useEffect(() => {
    const el = frame.current;
    const canvas = titleCanvas.current;
    if (!el || !canvas) return;
    let live = true;
    let drawn = "";
    const draw = () => {
      const size = { width: el.clientWidth, height: el.clientHeight };
      const key = `${size.width}x${size.height}@${window.devicePixelRatio}`;
      if (!size.width || !size.height || key === drawn) return;
      drawn = key;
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
  }, [title, titleFamily]);

  return (
    <div ref={frame} className="absolute inset-0">
      <canvas ref={titleCanvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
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
        style={{ position: "absolute", inset: 0 }}
      >
        <Stage titleRect={titleRect} titleCanvas={titleCanvas} reducedMotion={reducedMotion} compact={compact} onReady={onReady} />
      </Canvas>
    </div>
  );
}
