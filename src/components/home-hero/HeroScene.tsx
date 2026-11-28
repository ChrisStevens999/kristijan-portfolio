"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

/**
 * The homepage hero: the Rose Knight bust in polished steel on black, the
 * word "Portfolio" in red blackletter behind it. A port of the supplied
 * hero page (its "studio" light, the model's own materials) into the site:
 * the same studio of soft boxes for the steel to reflect, the same key
 * light, red rim, ambient-occlusion pass and filmic tone curve, the same
 * motion. Unlike the supplied page's three-quarter pose, the knight rests
 * facing the viewer square on, its helmet on the screen's centre line.
 *
 * Motion: the lights come up as the model arrives while it turns to face
 * the viewer; then it sways a little and leans after the pointer.
 * Drag spins it (it coasts when let go), double-click puts it back. The
 * wheel is the page's: there is no zoom, and on a touch screen a vertical
 * swipe scrolls the page while a sideways one spins the knight.
 *
 * three.js objects are mutable by design; everything that changes one lives
 * in the helpers below, outside the components.
 */

export const HERO_MODEL = "/home-hero/knight.glb";

const RED = 0xe0101c;
const BACKDROP = "#050505";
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
/** the middle of the model's bounding box is not the head's (the crown's spikes reach further on one side): moved across by this much so the helmet's ridge stands on the turning axis, the screen's centre line */
const HEAD_TO_AXIS = 0.14;
const TITLE_Z = -2.4;
const TITLE_NAME = "hero-title";
/** seconds for the lights to come up */
const REVEAL_S = 1.8;
const KEY_INTENSITY = 2.0;
const RIM_INTENSITY = 26;
const ROOM_INTENSITY = 0.8;
const ENV_ON_STEEL = 3.2;

type Size = { width: number; height: number };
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
/** …and looks from lower down, which lifts the head into the tall frame's upper half (the word is lifted with it, see layTitle) */
const homeHeight = (aspect: number) => CAMERA_Y - 0.45 * tall(aspect);

// ---------------------------------------------------------------- the knight

let knightPromise: Promise<THREE.Object3D> | null = null;
/**
 * The model, stood on stage once: scaled to STAGE_HEIGHT and centred on the
 * origin, every mesh casting and receiving shadow, the room's reflections
 * turned up on the steel (the supplied page's `raw` look: the file's own
 * materials, nothing re-shaded).
 */
function loadKnight(anisotropy: number) {
  if (!knightPromise) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    knightPromise = loader.loadAsync(HERO_MODEL).then((gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const k = STAGE_HEIGHT / size.y;
      model.scale.setScalar(k);
      model.position.copy(centre).multiplyScalar(-k);
      model.position.x += HEAD_TO_AXIS;
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        for (const map of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) if (map) map.anisotropy = anisotropy;
        mat.envMapIntensity = ENV_ON_STEEL;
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

// ---------------------------------------------------------------- the word

/** The word, drawn once into a texture sized to its ink, so tall or deep letters are never cut off. */
async function drawTitle(text: string, font: string, anisotropy: number) {
  await document.fonts.load(font, text);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  ctx.font = font;
  const m = ctx.measureText(text);
  const pad = 40;
  const up = Math.ceil(m.actualBoundingBoxAscent);
  const down = Math.ceil(m.actualBoundingBoxDescent);
  const left = Math.ceil(m.actualBoundingBoxLeft);
  const right = Math.ceil(m.actualBoundingBoxRight);
  canvas.width = Math.min(left + right + pad * 2, 8192);
  canvas.height = up + down + pad * 2;
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff1a26";
  ctx.fillText(text, pad + left, pad + up);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return { texture, aspect: canvas.width / canvas.height };
}

/** The word fills most of the frame's width behind the figure, a little above centre. */
function layTitle(mesh: THREE.Mesh, aspect: number, size: Size) {
  const frame = size.width / Math.max(1, size.height);
  const dist = homeDistance(frame) - TITLE_Z;
  const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist;
  const viewW = viewH * frame;
  const w = Math.min(viewW * 0.94, viewH * 0.62 * aspect);
  mesh.scale.set(w, w / aspect, 1);
  mesh.position.y = homeHeight(frame) + viewH * (0.17 + 0.1 * tall(frame));
}

// ---------------------------------------------------------------- the picture

type Picture = { composer: EffectComposer; gtao: GTAOPass };
/** Scene → ambient occlusion → tone curve, on a multisampled float target (the supplied page's chain). */
function makePicture(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, size: Size, dpr: number): Picture {
  const target = new THREE.WebGLRenderTarget(size.width, size.height, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(gl, target);
  composer.setPixelRatio(dpr);
  composer.setSize(size.width, size.height);
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, size.width, size.height);
  gtao.updateGtaoMaterial({ radius: 0.1, distanceExponent: 1.4, thickness: 1.2, scale: 1.3, samples: 16 });
  // no occlusion from the lettering: it is hidden while the pass reads the scene's depth
  const render = gtao.render.bind(gtao);
  gtao.render = (...args: Parameters<GTAOPass["render"]>) => {
    const title = scene.getObjectByName(TITLE_NAME);
    if (title) title.visible = false;
    render(...args);
    if (title) title.visible = true;
  };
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
  title: THREE.Mesh | null;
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
  }
  if (cast.title) cast.title.position.x = -pointer.x * 0.08 * (reducedMotion ? 0 : 1); // slight counter-move for depth

  const aspect = cast.size.width / Math.max(1, cast.size.height);
  cast.camera.position.set(0, homeHeight(aspect), homeDistance(aspect));
}

const showTitle = (mesh: THREE.Mesh, texture: THREE.Texture) => {
  const material = mesh.material as THREE.MeshBasicMaterial;
  material.map = texture;
  material.opacity = 1;
  material.needsUpdate = true;
};

// ---------------------------------------------------------------- the components

function Stage({
  title,
  titleFont,
  reducedMotion,
  compact,
  onReady,
}: {
  title: string;
  titleFont: string;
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
  const titleMesh = useRef<THREE.Mesh>(null);
  const motion = useRef<Motion>(newMotion());
  const picture = useRef<Picture | null>(null);

  useEffect(() => lightWithStudio(scene, gl), [scene, gl]);
  useEffect(() => listen(gl.domElement, motion.current), [gl]);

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
      if (!live) return;
      setKnight(model);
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

  // the word
  const [word, setWord] = useState<{ texture: THREE.Texture; aspect: number } | null>(null);
  useEffect(() => {
    let live = true;
    let made: THREE.Texture | null = null;
    drawTitle(title, titleFont, gl.capabilities.getMaxAnisotropy()).then((drawn) => {
      if (!live) {
        drawn.texture.dispose();
        return;
      }
      made = drawn.texture;
      setWord(drawn);
    });
    return () => {
      live = false;
      made?.dispose();
    };
  }, [title, titleFont, gl]);
  useEffect(() => {
    if (word && titleMesh.current) {
      showTitle(titleMesh.current, word.texture);
      layTitle(titleMesh.current, word.aspect, size);
    }
  }, [word, size]);

  // priority 1: this draws the frame (through the picture chain) instead of the default render
  useFrame((state, delta) => {
    act(
      motion.current,
      { camera, size, pivot: pivot.current, key: key.current, rim: rim.current, title: titleMesh.current },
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
      <color attach="background" args={[BACKDROP]} />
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

      {/* the big word, behind the figure */}
      <mesh ref={titleMesh} name={TITLE_NAME} position={[0, 0, TITLE_Z]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <group ref={pivot} position={[0, DROP, 0]}>
        {knight ? <primitive object={knight} /> : null}
      </group>
    </>
  );
}

export function HeroScene({
  title,
  titleFont,
  reducedMotion,
  running,
  onReady,
}: {
  /** the big word behind the figure */
  title: string;
  /** a canvas font shorthand for it, e.g. "400 620px 'Family'" */
  titleFont: string;
  reducedMotion: boolean;
  /** false while the hero is off screen: no frames are drawn */
  running: boolean;
  onReady: () => void;
}) {
  // phones: a lighter picture (smaller shadow map, lower pixel ratio)
  const compact = useMemo(() => window.matchMedia("(max-width: 767px), (pointer: coarse)").matches, []);
  return (
    <Canvas
      // the rotation is given so the camera keeps looking straight ahead (left out, it would be aimed at the origin)
      camera={{ position: [0, CAMERA_Y, HOME_DISTANCE], rotation: [0, 0, 0], fov: FOV, near: 0.1, far: 50 }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      shadows="percentage"
      dpr={compact ? [1, 1.5] : [1, 2]}
      frameloop={running ? "always" : "never"}
      style={{ background: BACKDROP }}
    >
      <Stage title={title} titleFont={titleFont} reducedMotion={reducedMotion} compact={compact} onReady={onReady} />
    </Canvas>
  );
}
