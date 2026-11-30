"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * The Nike exploration's opening: the redesigned Air Jordan 1 in 3D, alone in
 * the dark, turning slowly; drag to turn it yourself (no zoom, so the page
 * still scrolls). Lit like the shoot: a soft studio light on the leather, a
 * hot pink rim from one side and a teal one from the other.
 *
 * The model (built by scripts/build-creative-nike-shoe.mjs) is centred and
 * scaled to length 1 on load, and fades in once it is up.
 */
const MODEL = "/creative-exploration/nike/shoe.glb";
const FOV = 26;
/** the pair's longest side, as a share of the screen's width or height, whichever is tighter (more on a phone, where width is short) */
const FILL = 0.62;
const FILL_PHONE = 0.86;
/** OrbitControls' units: 2 is a turn every 30 s; this is a turn every 40 s */
const AUTO_ROTATE_SPEED = 1.5;
const PINK = "#ea007c";
const TEAL = "#00f3e9";

let modelPromise: Promise<THREE.Object3D> | null = null;
function loadShoe() {
  if (!modelPromise) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    modelPromise = loader.loadAsync(MODEL).then((gltf) => {
      const shoe = gltf.scene;
      shoe.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(shoe);
      const size = box.getSize(new THREE.Vector3());
      shoe.position.sub(box.getCenter(new THREE.Vector3()));
      const holder = new THREE.Group();
      holder.add(shoe);
      holder.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
      return holder;
    });
  }
  return modelPromise;
}

/** three.js objects are mutable by design; kept out of the components */
function lightWithRoom(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(gl);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  return () => {
    scene.environment = null;
    env.dispose();
  };
}
function show(holder: THREE.Group, object: THREE.Object3D) {
  holder.clear();
  holder.add(object);
}

function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => lightWithRoom(scene, gl), [gl, scene]);
  return null;
}

function Shoe({ onReady }: { onReady: () => void }) {
  const holder = useRef<THREE.Group>(null);
  useEffect(() => {
    let cancelled = false;
    loadShoe().then((object) => {
      if (cancelled || !holder.current) return;
      show(holder.current, object);
      onReady();
    });
    return () => {
      cancelled = true;
    };
  }, [onReady]);
  return <group ref={holder} />;
}

/** frames the shoe's length to FILL of the tighter of the screen's width and height */
function CameraFit() {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    const viewHeight = 1 / (aspect < 1 ? FILL_PHONE : FILL) / Math.min(1, aspect);
    camera.position.setLength(viewHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  }, [camera, aspect]);
  return null;
}

/**
 * The orbit controls claim every touch on the canvas (touch-action: none),
 * and on a phone the canvas is the whole first screen: the page could not
 * be scrolled past it. Vertical swipes go back to the page; sideways drags
 * still turn the shoe.
 */
function ScrollThrough() {
  const canvas = useThree((s) => s.gl.domElement);
  const controls = useThree((s) => s.controls);
  useEffect(() => letPageScroll(canvas), [canvas, controls]);
  return null;
}
function letPageScroll(canvas: HTMLCanvasElement) {
  canvas.style.touchAction = "pan-y";
}

export function ShoeScene({ running, reducedMotion }: { running: boolean; reducedMotion: boolean }) {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  return (
    <Canvas
      camera={{ position: [0, 0.18, 3], fov: FOV, near: 0.05, far: 50 }}
      gl={{ antialias: true, alpha: true }}
      dpr={[1, 2]}
      frameloop={running ? "always" : "never"}
      style={{ background: "transparent", opacity: ready ? 1 : 0, transition: "opacity 900ms ease-out" }}
    >
      <hemisphereLight args={["#ffffff", "#101010", 0.35]} />
      <directionalLight position={[1.5, 3, 2.5]} intensity={2.2} />
      <directionalLight position={[-3, 0.6, -1.5]} intensity={2.2} color={PINK} />
      <directionalLight position={[3, 0.4, -1.8]} intensity={1.6} color={TEAL} />
      <Studio />
      <CameraFit />
      <Shoe onReady={onReady} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={false}
        enableDamping
        autoRotate={!reducedMotion}
        autoRotateSpeed={AUTO_ROTATE_SPEED}
        minPolarAngle={Math.PI / 2 - 0.6}
        maxPolarAngle={Math.PI / 2 + 0.3}
      />
      <ScrollThrough />
    </Canvas>
  );
}
