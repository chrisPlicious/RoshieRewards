/** Gold medal: a chunky smiling gold coin on a little ring, hung from a puffy star clasp on a striped V ribbon in the prize's paint. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mix, SPH, vinyl, metal, part, add, stick, eye, arc, cheek } from './kit.js';

const R = 0.62, RF = 0.435; // the coin's radius and its face's
const F = 0.085, DOME = 0.035; // the face's edge sits F in front of the middle and bulges DOME more at its center
const YS = 0.88, YT = 1.42; // the star clasp's height and the ribbon's top
const BEND = 0.09;          // how far the ribbon's tops lean back

/** ExtrudeGeometry comes out faceted: weld it and smooth its normals. */
function smoothed(g) {
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g);
  g.dispose();
  m.computeVertexNormals();
  return m;
}

/** The coin's gently domed face: height off the middle at (x, y), and the way it faces there. */
const domeZ = (x, y) => F + DOME * Math.max(1 - (x * x + y * y) / RF ** 2, 0) ** 2;
function face(x, y, lift = 0) {
  const k = 4 * DOME * Math.max(1 - (x * x + y * y) / RF ** 2, 0) / RF ** 2, n = V(k * x, k * y, 1).normalize();
  return { p: V(x, y, domeZ(x, y)).addScaledVector(n, lift), n };
}

/** The coin: a lathe from the middle of the back, over the domed face, round a rolled rim and a beveled edge, to the middle of the front. */
function coinGeo() {
  const h = [];
  for (let i = 0; i < 10; i++) h.push([RF * i / 10, domeZ(RF * i / 10, 0)]);
  const arcTo = (cx, cy, r, a0, a1, n, from = 0) => {
    for (let i = from; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; h.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  };
  arcTo(RF, F + 0.025, 0.025, -Math.PI / 2, 0, 5);              // a fillet up from the face...
  arcTo(RF + 0.07, F + 0.025, 0.045, Math.PI, Math.PI / 4, 12, 1); // ...over the rolled rim...
  arcTo(R - 0.03, 0.047, 0.03, Math.PI / 4, 0, 5);               // ...and down a bevel to the edge
  const back = h.map(([r, z]) => [r, -z]);
  const pts = [...back, ...h.slice().reverse()].map(([r, z]) => new THREE.Vector2(r, z));
  return new THREE.LatheGeometry(pts, 96).rotateX(Math.PI / 2);
}

/** A chubby five-point star with rounded tips, puffed up with a soft bevel. */
function starGeo() {
  const s = new THREE.Shape(), c = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.5 : 1;
    c.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  c.forEach((p, i) => {
    const f = i % 2 ? 0.28 : 0.32, a = p.clone().lerp(c[(i + 9) % 10], f), b = p.clone().lerp(c[(i + 1) % 10], f);
    if (i) s.lineTo(a.x, a.y); else s.moveTo(a.x, a.y);
    s.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.24, bevelSize: 0.16, bevelSegments: 6, curveSegments: 8 });
  return smoothed(g.center());
}

/**
 * One arm of the ribbon (s = -1 left, 1 right): a soft flat band from inside the clasp up and out, widening as it goes,
 * cut level at the top and leaning back as it rises, with a pale stripe down the middle of both sides (vertex colors).
 */
function armGeo(s, ribbon, stripe) {
  const P0 = new THREE.Vector2(0, YS), P1 = new THREE.Vector2(s * 0.26, YS + 0.3), P2 = new THREE.Vector2(s * 0.42, YT);
  const w0 = 0.14, w1 = 0.31, H = 0.02, W = 0.3; // widths at the clasp and the top, half-thickness, stripe share
  const bez = t => P0.clone().multiplyScalar((1 - t) ** 2).addScaledVector(P1, 2 * (1 - t) * t).addScaledVector(P2, t * t);
  const edge = (t, e) => {
    const d = P1.clone().sub(P0).multiplyScalar(2 * (1 - t)).addScaledVector(P2.clone().sub(P1), 2 * t).normalize();
    return bez(t).add(new THREE.Vector2(-d.y, d.x).multiplyScalar(e * (w0 + (w1 - w0) * t) / 2));
  };
  const reach = e => { let a = 0.3, b = 1.6; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (edge(m, e).y < YT) a = m; else b = m; } return a; };
  const tl = reach(-1), tr = reach(1);

  // the cross-section: across the front from edge to edge (u = -1..1), then back across the back;
  // the stripe's edges are doubled so its color stops crisply
  const front = [];
  for (let j = 6; j >= 0; j--) front.push([-(W + (1 - W) * Math.sin(j / 12 * Math.PI)), ribbon]);
  for (let j = 0; j <= 4; j++) front.push([W * (j / 2 - 1), stripe]);
  for (let j = 0; j <= 6; j++) front.push([W + (1 - W) * Math.sin(j / 12 * Math.PI), ribbon]);
  const cols = [...front.map(([u, c]) => [u, 1, c]), ...front.slice(1, -1).reverse().map(([u, c]) => [u, -1, c])];
  const M = cols.length, N = 24, pos = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = edge(tl * i / N, -1), b = edge(tr * i / N, 1);
    for (const [u, side, c] of cols) {
      const p = a.clone().lerp(b, (u + 1) / 2), v = Math.min(Math.max((p.y - YS) / (YT - YS), 0), 1);
      pos.push(p.x, p.y, side * H * (1 - Math.abs(u) ** 6) ** (1 / 6) - BEND * v * v);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = a + M, c = i * M + (j + 1) % M, d = c + M;
    idx.push(a, b, c, b, d, c);
  }
  // a flat cap on the top end (the bottom end hides inside the star)
  const first = pos.length / 3, mid = V();
  for (let j = 0; j < M; j++) {
    const at = (N * M + j) * 3;
    pos.push(pos[at], pos[at + 1], pos[at + 2]);
    col.push(ribbon.r, ribbon.g, ribbon.b);
    mid.add(V(pos[at], pos[at + 1], pos[at + 2]));
  }
  mid.divideScalar(M);
  pos.push(mid.x, mid.y, mid.z); col.push(ribbon.r, ribbon.g, ribbon.b);
  for (let j = 0; j < M; j++) idx.push(first + M, first + (j + 1) % M, first + j);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export default {
  yaw: 0.36,
  make(k, paint) {
    const g = new THREE.Group();
    const gold = Object.assign(metal('#FFC93C'), { clearcoat: 0.5, clearcoatRoughness: 0.08 }); // with a crisp clear shine
    const cloth = vinyl('#FFFFFF', { vertexColors: true, roughness: 0.5, clearcoat: 0.25 });
    const ribbon = new THREE.Color(paint), stripe = new THREE.Color(mix(paint, '#FFFFFF', 0.86));
    const star = starGeo();
    add(g,
      part(coinGeo(), gold),
      part(SPH, gold, [0, R - 0.02, 0], 0.062), // the nub the ring hangs from
      part(new THREE.TorusGeometry(0.085, 0.033, 16, 48), gold, [0, 0.71, 0]),
      part(star, gold, [0, YS, 0], 0.144),
      part(star, gold, [0, 0, -F - DOME], [0.17, 0.17, 0.09], [0, Math.PI, 0]), // a little star on the back
    );
    for (const s of [-1, 1]) {
      g.add(part(armGeo(s, ribbon, stripe), cloth));
      g.add(stick(eye(k, 0.11), face(s * 0.17, 0.045)));
      g.add(stick(cheek(k, 0.08), face(s * 0.29, -0.065, 0.002)));
    }
    g.add(stick(new THREE.Mesh(arc(0.065, 0.018), k.ink), face(0, -0.055, 0.004)));
    return g;
  },
};
