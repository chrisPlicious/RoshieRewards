/** Lucky star: a puffy five-point star, plump as a squishy toy, with a big happy face and two twinkles. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, keep, vinyl, part, stick, eye, arc, cheek } from './kit.js';

/*
 * The star as a distance field: five round cones (fat at the middle, round at the tips) melted together
 * around a plump middle, then squashed front to back. Negative inside.
 */
const TIP = 0.76, R0 = 0.54, R1 = 0.21, SZ = 0.84, MELT = 0.14;
const ARMS = [0, 1, 2, 3, 4].map(i => [Math.cos(Math.PI / 2 + i * 0.4 * Math.PI), Math.sin(Math.PI / 2 + i * 0.4 * Math.PI)]);
const B = (R0 - R1) / TIP, A = Math.sqrt(1 - B * B);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
function field(x, y, z) {
  const belly = (Math.hypot(x / 0.4, y / 0.4, z / 0.47) - 1) * 0.4;
  z /= SZ;
  const rr = x * x + y * y + z * z;
  let d = Infinity;
  for (const [ax, ay] of ARMS) {
    const u = x * ax + y * ay, q = Math.sqrt(Math.max(rr - u * u, 0)), k = A * u - B * q;
    d = smin(d, k < 0 ? Math.sqrt(rr) - R0 : k > A * TIP ? Math.hypot(q, u - TIP) - R1 : A * q + B * u - R0, MELT);
  }
  return smin(d, belly, 0.25);
}

/** The star's skin: a ball whose every point slides along its ray until it meets the field. Made once. */
let skin = null;
function starGeo() {
  if (skin) return skin;
  let g = new THREE.IcosahedronGeometry(1, 52);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const pos = g.attributes.position, d = V();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i);
    let lo = 0, hi = 1.3;
    for (let j = 0; j < 24; j++) { const m = (lo + hi) / 2; if (field(d.x * m, d.y * m, d.z * m) < 0) lo = m; else hi = m; }
    pos.setXYZ(i, d.x * lo, d.y * lo, d.z * lo);
  }
  g.computeVertexNormals();
  return (skin = keep(g));
}

/** A spot on the star's front at (x, y), lifted `lift` off the skin, with the skin's outward normal there. */
function front(x, y, lift = 0) {
  let lo = 0, hi = 1;
  for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (field(x, y, m) < 0) lo = m; else hi = m; }
  const e = 1e-4, f = (a, b, c) => field(x + a, y + b, lo + c);
  const n = V(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).normalize();
  return { p: V(x, y, lo).addScaledVector(n, lift), n };
}

/** A little four-point twinkle, puffed like the robot's heart. */
function twinkleGeo() {
  const s = new THREE.Shape(), c = 0.14;
  s.moveTo(0, 1);
  s.quadraticCurveTo(c, c, 1, 0);
  s.quadraticCurveTo(c, -c, 0, -1);
  s.quadraticCurveTo(-c, -c, -1, 0);
  s.quadraticCurveTo(-c, c, 0, 1);
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 5, curveSegments: 10 }).center();
}

export default {
  yaw: 0.42,
  make(k, paint) {
    const g = new THREE.Group();
    const body = vinyl(paint, { roughness: 0.26, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
    g.add(part(starGeo(), body));
    for (const s of [-1, 1]) {
      g.add(stick(eye(k, 0.13), front(s * 0.21, 0.07, -0.004)));
      g.add(stick(cheek(k, 0.085), front(s * 0.37, -0.09, 0.002)));
    }
    g.add(stick(new THREE.Mesh(arc(0.068, 0.019), k.ink), front(0, -0.1, 0.01)));
    // two twinkles on the top point, like a hair clip (sunk a little so their tips meet the curve)
    const tw = twinkleGeo();
    g.add(stick(part(tw, k.white, [0, 0, 0], 0.075), front(0.06, 0.58, -0.004)));
    g.add(stick(part(tw, k.white, [0, 0, 0], 0.045), front(-0.08, 0.46, -0.001)));
    return g;
  },
};
