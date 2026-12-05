/** The first six toys: Fuzzle, Triple scoop, Sprinkle donut, Robo buddy, Baby dino and Rubber ducky. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  V, mix, smooth, SPH, BEAD, vinyl, glossy, felt, plush, glow, metal,
  part, add, spot, stick, stand, eye, arc, cheek, patch, fuzzBall, spikeGeo, sprinkle, sprinkleMats,
} from './kit.js';

/** Fuzzle: a fuzzy blind-box monster with a felt face, big eyes, two little horns and one tooth. */
function fuzzle(k, paint) {
  const g = new THREE.Group();
  const fur = plush(mix(paint, '#ffffff', 0.14));
  const face = felt('#FFF2E0'), horn = vinyl('#FFE09A', { roughness: 0.5 });
  const C = [0, 0, 0], R = [1, 0.94, 0.9];
  add(g,
    part(fuzzBall(0.03, 16), fur, C, R),
    patch(C, R, 0, -0.07, 0.66, 0.52, 0.05, face),
    part(SPH, fur, [0, -0.55, -0.82], 0.15), // a little tail
  );
  const hg = spikeGeo(0.34, 0.15);
  for (const s of [-1, 1]) {
    g.add(stick(eye(k, 0.155), spot(C, R, s * 0.3, 0.04, 0.075)));
    g.add(stick(cheek(k, 0.1), spot(C, R, s * 0.53, -0.16, 0.06)));
    const h = spot(C, R, s * 0.75, 1.05, -0.03);
    g.add(stand(new THREE.Mesh(hg, horn), h, h.n.clone().add(V(s * 0.25, 0.1, 0))));
    g.add(part(new THREE.CapsuleGeometry(0.12, 0.16, 6, 16), fur, [s * 0.92, -0.26, 0.12], 1, [-0.25, 0, s * 0.6])); // arms
    g.add(part(SPH, fur, [s * 0.36, -0.86, 0.22], [0.22, 0.15, 0.28])); // feet
  }
  g.add(stick(new THREE.Mesh(arc(0.075, 0.019), k.ink), spot(C, R, 0, -0.24, 0.064)));
  const tooth = new THREE.ConeGeometry(0.03, 0.075, 14).rotateX(Math.PI);
  g.add(stick(new THREE.Mesh(tooth, k.white), spot(C, R, 0.05, -0.275, 0.066)));
  return g;
}

/** A waffle-cone pattern, drawn once per cone. */
function waffle() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = '#EBAF62'; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#B9732F'; x.lineWidth = 9; x.lineCap = 'square';
  x.beginPath();
  for (let i = -128; i <= 128; i += 64) { x.moveTo(i, 0); x.lineTo(i + 128, 128); x.moveTo(i + 128, 0); x.lineTo(i, 128); }
  x.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** The frilly melting rim under an ice cream scoop. */
function frill(R, t) {
  const g = new THREE.TorusGeometry(R, t, 14, 144);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const u = Math.atan2(y, x), k = 1 + 0.06 * Math.sin(u * 9);
    pos.setXYZ(i, x * k, y * k, z + 0.4 * t * Math.cos(u * 9));
  }
  g.computeVertexNormals();
  return g.rotateX(Math.PI / 2);
}

/** Triple scoop: chocolate, smiley vanilla and a top scoop in the prize's paint, with sprinkles and a cherry. */
function scoops(k, paint) {
  const g = new THREE.Group();
  const tex = waffle();
  const cone = new THREE.MeshPhysicalMaterial({ map: tex, bumpMap: tex, bumpScale: 3, roughness: 0.78 });
  const pts = [new THREE.Vector2(0, -1.06)];
  for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(0.04 + 0.445 * t, -1.03 + 1.03 * t)); }
  add(g,
    part(new THREE.LatheGeometry(pts, 56), cone),
    part(new THREE.TorusGeometry(0.48, 0.07, 14, 64), vinyl('#F3C27D', { roughness: 0.75, clearcoat: 0 }), [0, 0.01, 0], 1, [Math.PI / 2, 0, 0]),
  );
  const balls = [
    { c: [0, 0.27, 0], r: 0.47, color: '#8B5A3C' },
    { c: [0.03, 0.67, 0.01], r: 0.44, color: '#FFF0CC' },
    { c: [-0.02, 1.05, 0], r: 0.41, color: mix(paint, '#ffffff', 0.3) },
  ];
  for (const b of balls) {
    const m = vinyl(b.color, { roughness: 0.55, clearcoat: 0.3 });
    g.add(part(SPH, m, b.c, [b.r, b.r * 0.86, b.r]));
    g.add(part(frill(b.r * 0.92, b.r * 0.2), m, [b.c[0], b.c[1] - b.r * 0.42, b.c[2]]));
    b.mat = m;
  }
  g.add(part(new THREE.CapsuleGeometry(0.055, 0.12, 6, 12), balls[0].mat, [-0.22, -0.08, 0.41], 1, [0.15, 0, 0.1])); // a drip

  // a happy face on the vanilla scoop
  const mid = balls[1], MR = [mid.r, mid.r * 0.86, mid.r];
  for (const s of [-1, 1]) {
    g.add(stick(eye(k, 0.075), spot(mid.c, MR, s * 0.3, 0.06, 0.012)));
    g.add(stick(cheek(k, 0.06), spot(mid.c, MR, s * 0.56, -0.08, 0.01)));
  }
  g.add(stick(new THREE.Mesh(arc(0.05, 0.013), k.ink), spot(mid.c, MR, 0, -0.14, 0.014)));

  const top = balls[2], TR = [top.r, top.r * 0.86, top.r];
  sprinkle(g, 30, 7, sprinkleMats(['#FFFFFF', '#FFD23F', '#47B5F0', '#9BCB2E', '#F0609E', '#7A4CC2', '#F7801E']),
    rand => spot(top.c, TR, rand() * Math.PI * 2, 0.3 + rand() * 1.15, 0.006));
  const stem = new THREE.QuadraticBezierCurve3(V(-0.02, 1.6, 0.02), V(0, 1.78, 0), V(0.13, 1.86, -0.04));
  add(g,
    part(SPH, glossy('#E2213A'), [-0.02, 1.51, 0.02], 0.135),
    part(new THREE.TubeGeometry(stem, 16, 0.016, 8), vinyl('#6B3B1F')),
  );
  return g;
}

/** Sprinkle donut: a golden donut with drippy frosting in the prize's paint, sprinkles and a little face. */
function donut(k, paint) {
  const outer = new THREE.Group(), t = new THREE.Group();
  outer.add(t);
  t.rotation.x = -Math.PI / 2; // lay it flat...
  outer.rotation.x = 0.95;    // ...then tip it toward the kid
  const R = 0.62, r = 0.33;
  const edge = u => -0.08 + 0.16 * Math.sin(5 * u + 0.7) + 0.09 * Math.sin(11 * u + 2.1) + 0.05 * Math.sin(17 * u);

  // the dough, with a paler band around its middle
  const dg = new THREE.TorusGeometry(R, r, 48, 120);
  const dp = dg.attributes.position, cols = [];
  const base = new THREE.Color('#D4924D'), pale = new THREE.Color('#F7DCAA'), c = new THREE.Color();
  for (let i = 0; i < dp.count; i++) {
    const sinv = dp.getZ(i) / r, outside = Math.hypot(dp.getX(i), dp.getY(i)) > R;
    c.copy(base).lerp(pale, Math.exp(-((sinv / 0.3) ** 2)) * (outside ? 0.9 : 0.55));
    cols.push(c.r, c.g, c.b);
  }
  dg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  t.add(new THREE.Mesh(dg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.82, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color('#FFE3B5') })));

  // the frosting: a fatter torus that tucks inside the dough below a wavy, drippy line
  let fg = new THREE.TorusGeometry(R, r, 48, 180);
  fg.deleteAttribute('normal'); fg.deleteAttribute('uv');
  fg = mergeVertices(fg);
  const fp = fg.attributes.position, d = V();
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), y = fp.getY(i), u = Math.atan2(y, x);
    const cx = R * Math.cos(u), cy = R * Math.sin(u);
    d.set(x - cx, y - cy, fp.getZ(i)).normalize();
    const rr = r * (0.9 + 0.19 * smooth(edge(u) - 0.15, edge(u) + 0.04, d.z));
    fp.setXYZ(i, cx + d.x * rr, cy + d.y * rr, d.z * rr);
  }
  fg.computeVertexNormals();
  t.add(new THREE.Mesh(fg, vinyl(mix(paint, '#ffffff', 0.22), { roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.1 })));

  // a spot on the frosting, by angle around the ring (u) and around the tube (v)
  const RF = r * 1.09;
  const on = (u, v, lift = 0) => {
    const n = V(Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v));
    const p = V((R + RF * Math.cos(v)) * Math.cos(u), (R + RF * Math.cos(v)) * Math.sin(u), RF * Math.sin(v));
    return { p: p.addScaledVector(n, lift), n };
  };
  const F = -Math.PI / 2; // the side facing the kid
  for (const s of [-1, 1]) {
    t.add(stick(eye(k, 0.1), on(F + s * 0.2, 1.12, 0.01)));
    t.add(stick(cheek(k, 0.065), on(F + s * 0.36, 0.86, 0.006)));
  }
  t.add(stick(new THREE.Mesh(arc(0.06, 0.016), k.ink), on(F, 0.84, 0.012)));
  sprinkle(t, 52, 11, sprinkleMats(['#FFFFFF', '#FFD23F', '#47B5F0', '#9BCB2E', '#7A4CC2', '#F7801E', '#DC3B26']), rand => {
    const u = rand() * Math.PI * 2, v = 0.15 + rand() * (Math.PI - 0.3);
    const du = Math.abs(Math.atan2(Math.sin(u - F), Math.cos(u - F)));
    if (Math.sin(v) < edge(u) + 0.22 || (du < 0.55 && v > 0.55 && v < 1.5)) return null; // on the icing, off the face
    return on(u, v, 0.004);
  });
  return outer;
}

/** A puffy heart, for the robot's chest. */
function heartGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(-0.12, -0.3, -0.5, -0.08, -0.5, 0.16);
  s.bezierCurveTo(-0.5, 0.42, -0.16, 0.5, 0, 0.26);
  s.bezierCurveTo(0.16, 0.5, 0.5, 0.42, 0.5, 0.16);
  s.bezierCurveTo(0.5, -0.08, 0.12, -0.3, 0, -0.42);
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 32 }).center();
}

/** Robo buddy: a chunky toy robot with a glowing happy face, an antenna and a heart. */
function robot(k, paint) {
  const g = new THREE.Group();
  const body = vinyl(paint, { roughness: 0.35 });
  const trim = vinyl('#FF8A2A'), white = vinyl('#F1F5FA', { roughness: 0.3 }), steel = metal('#C9D3E0');
  const face = glow('#7DF9FF', 1.7);
  add(g,
    part(new RoundedBoxGeometry(1.12, 0.8, 0.84, 6, 0.2), body, [0, 0.5, 0]),
    part(new RoundedBoxGeometry(0.88, 0.5, 0.12, 5, 0.05), glossy('#1E2547'), [0, 0.5, 0.39]),
    part(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 12), steel, [0, 1.02, 0]),
    part(SPH, vinyl('#FF5A5A', { emissive: '#FF3B3B', emissiveIntensity: 0.35 }), [0, 1.19, 0], 0.085),
    part(new THREE.CylinderGeometry(0.16, 0.17, 0.12, 24), steel, [0, 0.06, 0]),
    part(new RoundedBoxGeometry(0.86, 0.66, 0.64, 6, 0.18), body, [0, -0.3, 0]),
    part(new RoundedBoxGeometry(0.5, 0.34, 0.06, 4, 0.025), white, [0, -0.28, 0.32]),
    part(heartGeo(), glossy('#FF4D7A'), [0, -0.27, 0.37], 0.2),
    part(new THREE.TorusGeometry(0.06, 0.02, 10, 28, Math.PI).rotateZ(Math.PI), face, [0, 0.37, 0.455]),
  );
  for (const s of [-1, 1]) {
    add(g,
      part(new THREE.TorusGeometry(0.085, 0.026, 12, 28, Math.PI), face, [s * 0.2, 0.53, 0.455]), // ^ ^ happy eyes
      part(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), glow('#FF7FB0', 0.9), [s * 0.34, 0.4, 0.455], 1, [Math.PI / 2, 0, 0]),
      part(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 28), trim, [s * 0.6, 0.5, 0], 1, [0, 0, Math.PI / 2]),
      part(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 16), steel, [s * 0.62, 0.5, 0], 1, [0, 0, Math.PI / 2]),
      part(new THREE.CapsuleGeometry(0.095, 0.24, 6, 16), body, [s * 0.55, -0.3, 0], 1, [0, 0, s * 0.3]),
      part(SPH, white, [s * 0.63, -0.54, 0], 0.12),
      part(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 20), steel, [s * 0.2, -0.7, 0]),
      part(new RoundedBoxGeometry(0.28, 0.14, 0.38, 4, 0.06), trim, [s * 0.2, -0.84, 0.05]),
    );
  }
  return g;
}

/** A tail that tapers along a curve: a tube whose rings shrink toward the tip. */
function tailGeo(curve, r0, r1) {
  const N = 40, M = 20, g = new THREE.TubeGeometry(curve, N, 1, M);
  const pos = g.attributes.position, p = V(), v = V();
  for (let i = 0; i <= N; i++) {
    curve.getPointAt(i / N, p);
    const f = r0 + (r1 - r0) * Math.pow(i / N, 0.9);
    for (let j = 0; j <= M; j++) {
      const at = i * (M + 1) + j;
      v.fromBufferAttribute(pos, at).sub(p).multiplyScalar(f).add(p);
      pos.setXYZ(at, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Baby dino: a round little dinosaur sitting down, with a cream belly, orange back spikes and a big smile. */
function dino(k, paint) {
  const g = new THREE.Group();
  const skin = vinyl(paint, { roughness: 0.45 });
  const belly = vinyl('#FFF1B8', { roughness: 0.6, clearcoat: 0.2 }), spikes = vinyl('#FF9F2E', { roughness: 0.45 });
  const B = [0, -0.28, 0], BR = [0.58, 0.58, 0.6];
  const H = [0, 0.47, 0.1], HR = [0.5, 0.46, 0.47];
  const S = [0, 0.35, 0.4], SR = [0.29, 0.19, 0.2];
  const curve = new THREE.CatmullRomCurve3([V(0, -0.48, -0.36), V(0.06, -0.64, -0.76), V(0.32, -0.74, -1.02), V(0.62, -0.72, -1.12)]);
  add(g,
    part(SPH, skin, B, BR), part(SPH, skin, H, HR), part(SPH, skin, S, SR),
    patch(B, BR, 0, -0.08, 0.38, 0.42, 0.02, belly),
    part(tailGeo(curve, 0.27, 0.055), skin), part(SPH, skin, curve.getPointAt(1).toArray(), 0.055),
  );
  for (const s of [-1, 1]) {
    g.add(stick(eye(k, 0.12), spot(H, HR, s * 0.42, 0.45, 0)));
    g.add(stick(cheek(k, 0.08), spot(H, HR, s * 0.76, 0.12, 0.008)));
    g.add(stick(part(BEAD, k.ink, [0, 0, 0], [0.026, 0.02, 0.01]), spot(S, SR, s * 0.24, 0.32, 0.004))); // nostrils
    g.add(part(new THREE.CapsuleGeometry(0.085, 0.1, 6, 12), skin, [s * 0.33, -0.1, 0.45], 1, [1.9, 0, -s * 0.35])); // arms
    g.add(part(SPH, skin, [s * 0.32, -0.8, 0.24], [0.2, 0.14, 0.27])); // feet
    for (const c of [-1, 0, 1]) g.add(part(BEAD, k.white, [s * 0.32 + c * 0.085, -0.82, 0.49], 0.036)); // toes
  }
  g.add(stick(new THREE.Mesh(arc(0.1, 0.016), k.ink), spot(S, SR, 0, -0.2, 0.004)));
  // darker spots on the back and head
  const dots = vinyl(mix(paint, '#0F3B1A', 0.3), { roughness: 0.5 });
  for (const [c, r, yaw, pitch, w] of [
    [B, BR, 2.3, 0.2, 0.09], [B, BR, 2.75, 0.55, 0.07], [B, BR, 3.6, 0.3, 0.08], [B, BR, 4.0, -0.1, 0.06], [B, BR, 2.5, -0.25, 0.06],
    [H, HR, 2.2, 0.55, 0.06], [H, HR, 3.9, 0.45, 0.07], [H, HR, 1.75, 0.9, 0.05],
  ]) g.add(stick(part(SPH, dots, [0, 0, 0], [w, w * 0.8, 0.02]), spot(c, r, yaw, pitch, 0.004)));
  // spikes down the head, back and tail
  const spike = spikeGeo(0.22, 0.12);
  const along = [
    [spot(H, HR, 0, 1.3, -0.02), 0.85], [spot(H, HR, Math.PI, 0.95, -0.02), 1], [spot(H, HR, Math.PI, 0.5, -0.03), 0.85],
    [spot(B, BR, Math.PI, 0.85, -0.02), 1.05], [spot(B, BR, Math.PI, 0.45, -0.02), 1],
  ];
  for (const [t, size] of [[0.32, 0.85], [0.56, 0.7], [0.8, 0.52]]) {
    const p = curve.getPointAt(t), f = 0.27 + (0.055 - 0.27) * Math.pow(t, 0.9);
    along.push([{ p: p.add(V(0, f * 0.8, 0)), n: V(0, 1, -0.25) }, size]);
  }
  for (const [at, size] of along) g.add(stand(part(spike, spikes, [0, 0, 0], size), at));
  return g;
}

/** Rubber ducky: a glossy squeaky duck with an orange bill, wings and a curl on its head. */
function duck(k, paint) {
  const g = new THREE.Group();
  const rubber = vinyl(paint, { roughness: 0.26, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const bill = vinyl('#FF8A1F', { roughness: 0.3, clearcoat: 0.8 }), billLo = vinyl('#F06F12', { roughness: 0.35 });
  const H = [0, 0.38, 0.28], HR = [0.42, 0.4, 0.4];
  add(g,
    part(SPH, rubber, [0, -0.32, -0.02], [0.62, 0.48, 0.76]),
    part(SPH, rubber, [0, -0.08, -0.72], [0.2, 0.15, 0.3], [0.8, 0, 0]), // tail
    part(SPH, rubber, H, HR),
    part(SPH, bill, [0, 0.3, 0.68], [0.2, 0.075, 0.2], [-0.12, 0, 0]),
    part(SPH, billLo, [0, 0.235, 0.63], [0.155, 0.05, 0.15]),
    part(new THREE.TorusGeometry(0.065, 0.024, 10, 24, Math.PI * 1.5), rubber, [0.01, 0.82, 0.24], 1, [0, 0, 0.6]), // curl
  );
  for (const s of [-1, 1]) {
    g.add(stick(eye(k, 0.088), spot(H, HR, s * 0.4, 0.24, 0)));
    g.add(stick(cheek(k, 0.07), spot(H, HR, s * 0.8, -0.02, 0.008)));
    g.add(part(SPH, rubber, [s * 0.57, -0.22, -0.12], [0.08, 0.2, 0.34], [0.3, 0, s * 0.12])); // wings
  }
  return g;
}

/** Each builder and the turn it rests at, so its face and its best side show. */
export default {
  'toy-fuzzle': { make: fuzzle, yaw: 0.28 },
  'toy-scoops': { make: scoops, yaw: -0.2 },
  'toy-donut': { make: donut, yaw: 0.25 },
  'toy-robot': { make: robot, yaw: -0.38 },
  'toy-dino': { make: dino, yaw: -0.5 },
  'toy-duck': { make: duck, yaw: -0.55 },
};
