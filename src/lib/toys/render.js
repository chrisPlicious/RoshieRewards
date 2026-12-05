/**
 * Drawing toys: a soft photo-studio scene, a live spinning stage for the prize reveal, and still pictures.
 * Works on toy definitions ({ make(k, paint), yaw }) so it never needs the toy list itself (that's ../toy3d.js).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { V, glossy, vinyl, felt } from './kit.js';

/** Make a toy from its { make, yaw } and a '#rrggbb' paint, then center it and scale it to about 2 units tall. */
export function pose(def, paint) {
  const k = { ink: glossy('#22183A'), white: vinyl('#FFFFFF', { roughness: 0.2 }), blush: felt('#FF8DB5') };
  const toy = def.make(k, paint);
  const box = new THREE.Box3().setFromObject(toy), size = box.getSize(V()), mid = box.getCenter(V());
  toy.position.sub(mid);
  const holder = new THREE.Group();
  holder.scale.setScalar(Math.min(2 / size.y, 2.2 / Math.max(size.x, size.z)));
  holder.add(toy);
  const pivot = new THREE.Group();
  pivot.add(holder);
  pivot.userData.yaw = def.yaw;
  pivot.rotation.y = def.yaw;
  return pivot;
}

function disposeTree(root) {
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.userData.keep) seen.add(o.geometry);
    for (const m of [].concat(o.material)) { seen.add(m); if (m.map) seen.add(m.map); if (m.bumpMap) seen.add(m.bumpMap); }
  });
  seen.forEach(x => x.dispose());
}

/* ---------- rendering ---------- */

function makeRenderer(canvas, keepPixels) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: keepPixels, powerPreference: 'low-power' });
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
}
/** A soft photo-studio: a room environment for reflections, a warm key light and a cool rim. */
function makeScene(renderer, distance) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pm.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.8;
  room.dispose?.(); pm.dispose();
  const key = new THREE.DirectionalLight('#FFF6E8', 1.7); key.position.set(2.5, 4, 3.5);
  const rim = new THREE.DirectionalLight('#DDE8FF', 1.1); rim.position.set(-3, 2.5, -3);
  scene.add(key, rim, new THREE.HemisphereLight('#FFFFFF', '#C8D2FF', 0.45));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.5, distance);
  camera.lookAt(0, 0, 0);
  return { scene, camera };
}

/**
 * A live toy on `canvas`. `play()` makes it jump into a full spin, then sway and bob;
 * with `still` (reduced motion) it just stands there. `stop()` frees everything, the WebGL context too.
 */
export function mountStage(canvas, def, paint, { still = false } = {}) {
  const renderer = makeRenderer(canvas, false);
  const { scene, camera } = makeScene(renderer, 4.7);
  const toy = pose(def, paint);
  scene.add(toy);
  const yaw = toy.userData.yaw;
  let raf = 0, t0 = 0, playing = false, stopped = false;

  const draw = now => {
    raf = 0;
    if (stopped) return;
    if (playing && !still) {
      const t = (now - t0) / 1000, e = Math.min(t / 1.3, 1), out = 1 - (1 - e) ** 3;
      toy.rotation.y = yaw + (out - 1) * Math.PI * 2 + Math.sin(t * 1.25) * 0.38 * out;
      toy.position.y = Math.sin(t * 2.4) * 0.05 * out;
      toy.rotation.z = Math.sin(t * 1.25 + 0.6) * 0.04 * out;
    }
    renderer.render(scene, camera);
    if (playing && !still) raf = requestAnimationFrame(draw);
  };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!raf) draw(performance.now());
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  return {
    play() {
      if (playing || stopped) return;
      playing = true; t0 = performance.now();
      if (!raf) raf = requestAnimationFrame(draw);
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      disposeTree(toy);
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

/* One hidden renderer draws every still picture, so pictures never use up WebGL contexts. */
const SNAP = 192;
let shooter = null;
function getShooter() {
  if (shooter) return shooter;
  const canvas = document.createElement('canvas');
  const renderer = makeRenderer(canvas, true);
  renderer.setPixelRatio(1);
  renderer.setSize(SNAP, SNAP, false);
  const { scene, camera } = makeScene(renderer, 4.4);
  canvas.addEventListener('webglcontextlost', () => { shooter = null; });
  return (shooter = { renderer, scene, camera, canvas });
}

function shoot(toy, size) {
  const { renderer, scene, camera, canvas } = getShooter();
  if (canvas.width !== size) renderer.setSize(size, size, false);
  scene.add(toy);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  scene.remove(toy);
  disposeTree(toy);
  return url;
}

/** A still picture (PNG data URL) of a toy, turned `turn` radians past its resting turn. */
export function picture(def, paint, { turn = 0, size = SNAP } = {}) {
  const toy = pose(def, paint);
  toy.rotation.y += turn;
  return shoot(toy, size);
}
