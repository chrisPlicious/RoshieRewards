/**
 * The toy-making kit: shared shapes, materials and placement helpers for every 3D toy (see ../toy3d.js).
 * A toy is a function (k, paint) => THREE.Group, built facing +z and about 2 units tall.
 * `k` holds the shared face materials { ink, white, blush }; `paint` is the prize's color as '#rrggbb'.
 * Geometries and materials made inside a toy are freed automatically when it goes away;
 * shapes made once at module level must be wrapped in keep() so they are never freed.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);

/* ---------- small helpers ---------- */

/** Mix two #rrggbb colors in sRGB (so "a bit lighter" looks a bit lighter). */
export function mix(a, b, w) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = s => Math.round(((x >> s) & 255) * (1 - w) + ((y >> s) & 255) * w);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}
/** Seeded random numbers, so every toy comes out the same each time (sprinkles stay put). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/* Unit shapes shared by every toy (never disposed). */
export const keep = g => { g.userData.keep = true; return g; };
export const SPH = keep(new THREE.SphereGeometry(1, 48, 32));
export const BEAD = keep(new THREE.SphereGeometry(1, 16, 12));
export const SPRINKLE = keep(new THREE.CapsuleGeometry(0.021, 0.06, 4, 8));

/* Materials: soft vinyl for most toys, plush for the monster, glossy for eyes and cherries. */
export const vinyl = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.3, ...o });
export const glossy = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
export const felt = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') });
export const plush = color => new THREE.MeshPhysicalMaterial({ color, roughness: 1, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(mix(color, '#ffffff', 0.6)) });
export const glow = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
export const metal = color => new THREE.MeshPhysicalMaterial({ color, metalness: 0.75, roughness: 0.28 });

/** One mesh: shape, material, position, size (a number or [x,y,z]) and optional rotation. */
export function part(geo, mat, at = [0, 0, 0], size = 1, rot) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at);
  if (Array.isArray(size)) m.scale.set(...size); else m.scale.setScalar(size);
  if (rot) m.rotation.set(...rot);
  return m;
}
export const add = (g, ...parts) => { parts.forEach(p => g.add(p)); return g; };

/**
 * A spot on an egg shape (center `c`, radii `r`), seen from yaw/pitch (radians; 0,0 is straight ahead),
 * lifted `lift` off the skin, with the skin's outward normal there.
 */
export function spot(c, r, yaw, pitch, lift = 0) {
  const p = V(Math.sin(yaw) * Math.cos(pitch) * r[0], Math.sin(pitch) * r[1], Math.cos(yaw) * Math.cos(pitch) * r[2]);
  const n = V(p.x / r[0] ** 2, p.y / r[1] ** 2, p.z / r[2] ** 2).normalize();
  return { p: p.addScaledVector(n, lift).add(V(...c)), n };
}
/** Put a part on a spot, its face (+z) looking out of the skin. Call before adding it to a group. */
export function stick(obj, s) { obj.position.copy(s.p); obj.lookAt(s.p.clone().add(s.n)); return obj; }
/** Stand a part on a spot, its top (+y) pointing out of the skin. */
export function stand(obj, s, n = s.n) { obj.position.copy(s.p); obj.quaternion.setFromUnitVectors(UP, n.clone().normalize()); return obj; }

/** A glossy cartoon eye with two catch-lights, facing +z. */
export function eye(k, r) {
  return add(new THREE.Group(),
    part(SPH, k.ink, [0, 0, 0], [r, r * 1.15, r * 0.6]),
    part(BEAD, k.white, [r * 0.34, r * 0.44, r * 0.48], [r * 0.3, r * 0.3, r * 0.14]),
    part(BEAD, k.white, [-r * 0.3, -r * 0.42, r * 0.5], [r * 0.13, r * 0.13, r * 0.07]),
  );
}
/** A smile (or a frown-turned-up happy eye with `up`): half a ring facing +z. */
export function arc(r, tube, up = false) {
  const g = new THREE.TorusGeometry(r, tube, 10, 32, Math.PI);
  if (!up) g.rotateZ(Math.PI);
  return g;
}
/** Rosy cheek: a soft flat oval on the skin. */
export const cheek = (k, w) => part(SPH, k.blush, [0, 0, 0], [w, w * 0.62, w * 0.22]);

/** A flat patch (a felt face, a belly) pressed onto the front of an egg shape. */
export function patch(c, r, cx, cy, a, b, lift, mat) {
  const g = new THREE.RingGeometry(0.0001, 1, 72, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = cx + pos.getX(i) * a, y = cy + pos.getY(i) * b;
    const z = r[2] * Math.sqrt(Math.max(1 - (x / r[0]) ** 2 - (y / r[1]) ** 2, 0));
    const n = V(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2).normalize();
    pos.setXYZ(i, x + n.x * lift, y + n.y * lift, z + n.z * lift);
  }
  g.computeVertexNormals();
  return part(g, mat, c);
}

/** A ball with soft tufts, for plush fur. */
export function fuzzBall(amp, f) {
  let g = new THREE.SphereGeometry(1, 128, 96);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const pos = g.attributes.position, v = V();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * f + 1.7) * Math.sin(v.y * f * 1.13 + 0.3) * Math.sin(v.z * f * 0.91 + 2.2)
      + 0.5 * Math.sin(v.x * f * 2.3 - v.z * 1.9 + 0.8) * Math.sin(v.y * f * 2.1 + v.x * 1.3);
    v.multiplyScalar(1 + amp * n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** A rounded spike or horn: a lathe from a soft profile. */
export function spikeGeo(h, w) {
  const pts = [[1, -0.25], [1, 0], [0.92, 0.3], [0.7, 0.58], [0.4, 0.84], [0.15, 0.98], [0, 1]].map(([x, y]) => new THREE.Vector2(x * w, y * h));
  return new THREE.LatheGeometry(pts, 28);
}
/** Sprinkles scattered over a surface. `at(rand)` returns a spot or null to skip. */
export function sprinkle(g, count, seed, mats, at) {
  const rand = rng(seed), t = V(), q = V();
  for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
    const s = at(rand);
    if (!s) continue;
    q.set(rand() - 0.5, rand() - 0.5, rand() - 0.5);
    t.crossVectors(s.n, q).normalize();
    const m = new THREE.Mesh(SPRINKLE, mats[i % mats.length]);
    m.position.copy(s.p);
    m.quaternion.setFromUnitVectors(UP, t);
    g.add(m); i++;
  }
}
export const sprinkleMats = colors => colors.map(c => vinyl(c, { roughness: 0.3 }));
