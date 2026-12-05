/** Golden trophy: a chubby gold cup with a happy face and loop handles, on a two-step stand in the prize's paint. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, mix, SPH, vinyl, glossy, part, add, stick, eye, arc, cheek } from './kit.js';

const C = 0.42, R = 0.58, RY = 0.52, LIP = 0.95, RL = 0.64; // the bowl's widest height and radius, its depth below that, the lip

/** The cup's outer radius at height y: a round bowl that narrows a little, then flares out into the lip. */
function cupR(y) {
  if (y <= C) return R * Math.sqrt(Math.max(1 - ((C - y) / RY) ** 2, 0));
  const t = (y - C) / (LIP - C);
  return R - 0.1 * t * t + (RL - R + 0.1) * t ** 6;
}
/** A spot on the cup at angle a (0 faces the kid) and height y, lifted off the skin, with the skin's normal. */
function onCup(a, y, lift = 0) {
  const r = cupR(y), dr = (cupR(y + 0.001) - cupR(y - 0.001)) / 0.002;
  const n = V(Math.sin(a), -dr, Math.cos(a)).normalize();
  return { p: V(Math.sin(a) * r, y, Math.cos(a) * r).addScaledVector(n, lift), n };
}
/** The cup as one lathe: round bottom, up and out to the lip, then down the inside wall to a floor. */
function cupGeo() {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const f = i / 20 * Math.PI / 2; pts.push(new THREE.Vector2(R * Math.sin(f), C - RY * Math.cos(f))); }
  for (let i = 1; i <= 24; i++) { const y = C + (LIP - C) * i / 24; pts.push(new THREE.Vector2(cupR(y), y)); }
  for (let i = 0; i <= 10; i++) { const y = LIP - 0.34 * i / 10; pts.push(new THREE.Vector2(cupR(y) - 0.09, y)); }
  pts.push(new THREE.Vector2(0, LIP - 0.36));
  return new THREE.LatheGeometry(pts, 72);
}
/** The stem: a round foot and a slim neck flaring up into the bowl (a ball knob sits on the neck). */
function stemGeo() {
  const s = new THREE.SplineCurve([
    [0, -0.5], [0.23, -0.5], [0.27, -0.47], [0.24, -0.43], [0.13, -0.39], [0.08, -0.34],
    [0.075, -0.27], [0.08, -0.2], [0.1, -0.14], [0.16, -0.07], [0.24, -0.02],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.LatheGeometry(s.getPoints(64), 48);
}
/** A puffy star with rounded tips, for the plate. */
function starGeo() {
  const P = i => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.5 : 1; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); };
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i += 2) {
    const t = P(i), a = t.clone().lerp(P(i - 1), 0.24), b = t.clone().lerp(P(i + 1), 0.24);
    if (i) { s.lineTo(P(i - 1).x, P(i - 1).y); s.lineTo(a.x, a.y); } else s.moveTo(a.x, a.y);
    s.quadraticCurveTo(t.x, t.y, b.x, b.y);
  }
  s.lineTo(P(9).x, P(9).y);
  return new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.12, bevelSegments: 6, curveSegments: 8 }).center();
}

export default {
  yaw: 0.35,
  make(k, paint) {
    const g = new THREE.Group();
    const gold = new THREE.MeshPhysicalMaterial({
      color: '#FFC93C', metalness: 0.75, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#6B4300', emissiveIntensity: 0.35,
    });
    const base = vinyl(paint, { roughness: 0.35 }), top = vinyl(mix(paint, '#ffffff', 0.16), { roughness: 0.35 });
    add(g,
      part(cupGeo(), gold),
      part(new THREE.TorusGeometry(RL - 0.04, 0.066, 16, 72), gold, [0, LIP, 0], 1, [Math.PI / 2, 0, 0]), // rolled rim
      part(stemGeo(), gold),
      part(SPH, gold, [0, -0.27, 0], [0.135, 0.1, 0.135]), // knob
      part(new RoundedBoxGeometry(0.86, 0.22, 0.68, 5, 0.075), top, [0, -0.6, 0]),
      part(new RoundedBoxGeometry(1.16, 0.3, 0.92, 5, 0.1), base, [0, -0.85, 0]),
      part(new RoundedBoxGeometry(0.48, 0.17, 0.04, 3, 0.02), gold, [0, -0.85, 0.47]), // name plate
      part(starGeo(), glossy(mix(paint, '#ffffff', 0.1)), [0, -0.85, 0.5], 0.064),
    );
    const handle = new THREE.TorusGeometry(0.2, 0.055, 14, 40, 1.3 * Math.PI).rotateZ(-0.65 * Math.PI);
    for (const s of [-1, 1]) {
      g.add(part(handle, gold, [s * 0.6, C + 0.08, 0], [1, 1.12, 1], [0, s < 0 ? Math.PI : 0, 0]));
      g.add(stick(eye(k, 0.112), onCup(s * 0.31, C + 0.1)));
      g.add(stick(cheek(k, 0.075), onCup(s * 0.56, C - 0.02, 0.006)));
    }
    g.add(stick(new THREE.Mesh(arc(0.075, 0.019), k.ink), onCup(0, C - 0.03, 0.012)));
    // a cartoon glint on the upper left of the cup
    g.add(stick(part(SPH, k.white, [0, 0, 0], [0.028, 0.09, 0.012]), onCup(-0.62, C + 0.3, 0.002)).rotateZ(-0.35));
    g.add(stick(part(SPH, k.white, [0, 0, 0], [0.022, 0.022, 0.01]), onCup(-0.72, C + 0.13, 0.002)));
    return g;
  },
};
