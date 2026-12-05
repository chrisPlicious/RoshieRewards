/** Berry cupcake: a smiley cupcake in a pleated paper cup, with a soft-serve swirl in the prize's paint, sprinkles and a strawberry. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mix, smooth, SPH, BEAD, vinyl, glossy, part, add, stick, eye, arc, cheek, sprinkle, sprinkleMats } from './kit.js';

const N = 18, A = 0.03, P = Math.PI * 2 / N;              // pleats around the cup, how deep they ripple, one pleat's turn
const pleat = u => 2 * Math.abs(Math.cos(N * u / 2)) - 1; // +1 on a fold, -1 in a crease; u = 0 faces the kid
const side = y => 0.474 + (y + 0.9) * 0.19;               // the cup's radius up its flared side

/** A spot on the cup's side, on the pleated skin, looking straight out (ignoring the pleats). */
function on(u, y, lift = 0) {
  const r = side(y) * (1 + A * pleat(u)), n = V(Math.sin(u), -0.19, Math.cos(u)).normalize();
  return { p: V(Math.sin(u) * r, y, Math.cos(u) * r).addScaledVector(n, lift), n };
}

/** The paper cup: a closed lathe (bottom, flared side, rolled rim, flat top) rippled into pleats, cream with a `tint` stripe in each crease. */
function cupGeo(tint) {
  const prof = [[0, -1, 0], [0.24, -1, 0.2], [0.37, -0.996, 0.6], [0.43, -0.985, 1], [0.458, -0.965, 1], [0.471, -0.935, 1]];
  for (let i = 0; i <= 14; i++) { const y = -0.9 + 0.68 * i / 14; prof.push([side(y), y, 1]); }
  prof.push([0.614, -0.198, 1], [0.62, -0.178, 1], [0.613, -0.16, 1], [0.594, -0.153, 1], [0.57, -0.16, 1], [0.5, -0.17, 0.7], [0.25, -0.172, 0.2], [0, -0.172, 0]);
  const S = N * 20, pos = [], col = [], idx = [];
  const cream = new THREE.Color('#FFF7E8'), stripe = new THREE.Color(tint), c = new THREE.Color();
  for (const [r, y, w] of prof) for (let j = 0; j < S; j++) {
    const u = (j / S - 0.5) * Math.PI * 2, p = pleat(u), k = r * (1 + w * A * p);
    pos.push(Math.sin(u) * k, y, Math.cos(u) * k);
    c.copy(cream).lerp(stripe, w * smooth(-0.3, -0.75, p));
    col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < S; j++) {
    const a = i * S + j, b = i * S + (j + 1) % S;
    idx.push(a, b, a + S, b, b + S, a + S);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Soft-serve frosting: a fat tube spiralling up and in, thinning as it climbs, rounded at both ends. Returns the shape and its rings (for sprinkles). */
function swirlGeo() {
  const T = 3.3, D = 400;
  const up = t => Math.min(Math.max((t * T - 1) / (T - 1), 0), 1); // 0 along the bottom ring, then 0..1 as it climbs
  const rt = t => 0.07 + 0.12 * (1 - up(t)) ** 1.1;
  // the bottom ring lies flat and closes over its own start; after that each turn climbs 1.4x its thickness
  const H = [0.03];
  for (let i = 0; i < D; i++) { const t = (i + 0.5) / D; H.push(H[i] + 1.4 * T * rt(t) * smooth(0.7, 1.15, t * T) / D); }
  const rise = t => { const x = t * D, i = Math.min(Math.floor(x), D - 1); return H[i] + (H[i + 1] - H[i]) * (x - i); };
  const curve = new THREE.Curve();
  curve.getPoint = (t, out = V()) => {
    const a = Math.PI + t * T * Math.PI * 2, R = 0.39 - 0.31 * up(t) ** 1.15;
    return out.set(Math.sin(a) * R, rise(t), Math.cos(a) * R);
  };
  const S = 400, M = 24;
  let g = new THREE.TubeGeometry(curve, S, 1, M);
  const pos = g.attributes.position, c = V(), v = V(), rings = [];
  for (let i = 0; i <= S; i++) {
    const t = curve.getUtoTmapping(i / S), e = 1 - Math.min(t / 0.05, (1 - t) / 0.03, 1);
    const r = rt(t) * Math.sqrt(1 - e * e);
    curve.getPoint(t, c);
    rings.push({ c: c.clone(), r });
    for (let j = 0; j <= M; j++) {
      const at = i * (M + 1) + j;
      v.fromBufferAttribute(pos, at).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(at, v.x, v.y, v.z);
    }
  }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  g.computeVertexNormals();
  return { g, rings };
}

/** A glossy strawberry, point down (its tip at the origin), with yellow seeds and a leafy cap. */
function berry() {
  const b = new THREE.Group();
  const prof = [[0, 0], [0.03, 0.006], [0.062, 0.026], [0.092, 0.062], [0.117, 0.105], [0.136, 0.155], [0.146, 0.205],
    [0.146, 0.245], [0.136, 0.28], [0.112, 0.306], [0.072, 0.322], [0.03, 0.328], [0, 0.329]];
  b.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 40), glossy('#E8263B')));
  const seed = vinyl('#FFE27A', { roughness: 0.3 });
  for (let i = 3; i <= 8; i++) {
    const [x0, y0] = prof[i - 1], [x, y] = prof[i], [x1, y1] = prof[i + 1], count = Math.round(x * 42);
    for (let j = 0; j < count; j++) {
      const a = (j + (i % 2) / 2) / count * Math.PI * 2;
      const n = V(Math.sin(a) * (y1 - y0), x0 - x1, Math.cos(a) * (y1 - y0)).normalize();
      b.add(stick(part(BEAD, seed, [0, 0, 0], [0.01, 0.014, 0.005]), { p: V(Math.sin(a) * x, y, Math.cos(a) * x).addScaledVector(n, 0.002), n }));
    }
  }
  const leaf = vinyl('#4FB64A', { roughness: 0.45 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3;
    b.add(part(SPH, leaf, [Math.sin(a) * 0.075, 0.318, Math.cos(a) * 0.075], [0.045, 0.014, 0.085], [0.38, a, 0, 'YXZ']));
  }
  b.add(part(new THREE.CapsuleGeometry(0.02, 0.05, 4, 10), vinyl('#3E9C3A', { roughness: 0.45 }), [0.005, 0.36, 0], 1, [0, 0, -0.25]));
  return b;
}

export default {
  yaw: -0.35,
  make(k, paint) {
    const g = new THREE.Group();
    const frost = vinyl(mix(paint, '#ffffff', 0.45), { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const { g: fg, rings } = swirlGeo();
    add(g,
      part(cupGeo(mix(paint, '#ffffff', 0.55)), vinyl('#ffffff', { vertexColors: true, roughness: 0.5, clearcoat: 0.3 })),
      part(SPH, vinyl('#F2C27B', { roughness: 0.7, clearcoat: 0.15 }), [0, -0.17, 0], [0.575, 0.17, 0.575]), // the cake
      part(fg, frost),
      part(SPH, frost, [0, 0.18, 0], [0.3, 0.32, 0.3]), // fills the middle of the swirl
    );
    const b = berry();
    b.position.set(0, 0.45, 0);
    b.rotation.z = 0.15;
    b.scale.setScalar(1.12);
    g.add(b);

    // the face sits on the folds: eyes one pleat out, cheeks two
    for (const s of [-1, 1]) {
      g.add(stick(eye(k, 0.11), on(s * P, -0.5, -0.01)));
      const c = cheek(k, 0.09);
      c.scale.z *= 2.2; // deep enough to hug the creases on either side
      g.add(stick(c, on(s * 2 * P, -0.61, -0.025)));
    }
    g.add(stick(new THREE.Mesh(arc(0.065, 0.018), k.ink), on(0, -0.63, -0.004)));

    // sprinkles on the frosting where it faces up, clear of the strawberry and not tucked under the next coil
    const fp = fg.attributes.position, fn = fg.attributes.normal, spots = [];
    for (let i = 0; i < fp.count; i++) {
      const p = V().fromBufferAttribute(fp, i), n = V().fromBufferAttribute(fn, i);
      if (n.y < 0.25 || (Math.hypot(p.x, p.z) < 0.18 && p.y > 0.36) || rings.some(q => q.c.distanceTo(p) < q.r - 0.01)) continue;
      spots.push({ p: p.addScaledVector(n, 0.006), n });
    }
    sprinkle(g, 28, 5, sprinkleMats(['#FFFFFF', '#FFD23F', '#47B5F0', '#9BCB2E', '#7A4CC2', '#F7801E']), rand => spots[Math.floor(rand() * spots.length)]);
    return g;
  },
};
