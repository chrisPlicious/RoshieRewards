/** Teddy bear: a chibi teddy sitting with its legs out, a felt muzzle, round ears, paw pads and a bow tie. */
import * as THREE from 'three';
import { mix, SPH, BEAD, vinyl, felt, plush, part, add, spot, stick, eye, arc, cheek, patch, fuzzBall } from './kit.js';

const SRGB = THREE.SRGBColorSpace;

/** Fur from the paint: warm paints turn caramel (calmer and a bit darker), the rest just soften. */
function furColor(paint) {
  const c = new THREE.Color(paint), f = {};
  c.getHSL(f, SRGB);
  const warm = Math.max(0, Math.cos((f.h - 30 / 360) * Math.PI * 2)) ** 4;
  return { fur: '#' + c.setHSL(f.h, f.s * (0.85 - 0.35 * warm), f.l * (1 - 0.2 * warm), SRGB).getHexString(SRGB), hue: f.h * 360 };
}

/** A bow-tie wing along +y, 1 long: thin at the knot, puffy at the end. */
function wingGeo() {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(Math.sin(Math.PI * t) ** 0.7 * (0.35 + 0.65 * t), t)); }
  return new THREE.LatheGeometry(pts, 24);
}

function teddy(k, paint) {
  const g = new THREE.Group();
  const { fur, hue } = furColor(paint);
  const coat = plush(fur), cream = felt(mix(fur, '#FFF3E2', 0.72));
  // a sky-blue bow tie, or a pink one on a bluish bear
  const bow = vinyl(hue > 165 && hue < 255 ? '#FF6F91' : '#47B5F0', { roughness: 0.3, clearcoat: 0.8 });
  const B = [0, -0.4, -0.02], BR = [0.5, 0.5, 0.46];
  const H = [0, 0.4, 0.04], HR = [0.62, 0.54, 0.53];
  const M = [0, 0.24, 0.45], MR = [0.23, 0.165, 0.21];
  add(g,
    part(fuzzBall(0.008, 18), coat, B, BR),
    part(fuzzBall(0.008, 18), coat, H, HR),
    patch(B, BR, 0, -0.1, 0.3, 0.3, 0.012, cream), // tummy
    part(SPH, cream, M, MR), // muzzle
    part(SPH, coat, [0, -0.72, -0.44], 0.11), // a little tail
  );
  // a glossy nose with a shine (lifted to sit on the nose, not the muzzle), and a ω mouth
  add(g,
    stick(part(SPH, k.ink, [0, 0, 0], [0.075, 0.055, 0.05]), spot(M, MR, 0, 0.42, -0.01)),
    stick(part(BEAD, k.white, [0, 0, 0], [0.022, 0.014, 0.01]), spot(M, MR, -0.12, 0.55, 0.032)),
  );
  for (const s of [-1, 1]) {
    g.add(stick(new THREE.Mesh(arc(0.042, 0.011), k.ink), spot(M, MR, s * 0.18, -0.2, 0.004)));
    const e = stick(eye(k, 0.115), spot(H, HR, s * 0.34, 0.16, 0.012));
    e.scale.z = 0.75; // a little flatter, so they don't bulge from the side
    g.add(e);
    g.add(stick(cheek(k, 0.085), spot(H, HR, s * 0.6, -0.08, 0.007)));
    // round ears with a lighter inside
    g.add(part(SPH, coat, [s * 0.43, 0.82, -0.02], [0.18, 0.18, 0.11]));
    g.add(part(SPH, cream, [s * 0.42, 0.8, 0.065], [0.11, 0.11, 0.05]));
    // stubby arms, paws forward
    g.add(part(new THREE.CapsuleGeometry(0.12, 0.16, 8, 18), coat, [s * 0.45, -0.37, 0.12], 1, [-0.55, 0, s * 0.45]));
    // legs sitting out front, splayed a little, soles up toward the kid
    const leg = new THREE.Group();
    const F = [0, 0.02, 0.4], FR = [0.19, 0.2, 0.13];
    add(leg,
      part(SPH, coat, [0, 0, 0.16], [0.19, 0.18, 0.3]),
      part(SPH, coat, F, FR),
      patch(F, FR, 0, -0.01, 0.12, 0.13, 0.008, cream),
    );
    leg.position.set(s * 0.27, -0.78, 0);
    leg.rotation.set(-0.2, s * 0.22, 0);
    g.add(leg);
    // bow tie wing
    g.add(part(wingGeo(), bow, [s * 0.02, -0.07, 0.35], [0.17, 0.22, 0.08], [0, s * 0.3, -s * (Math.PI / 2 - 0.12)]));
  }
  g.add(part(SPH, bow, [0, -0.07, 0.37], [0.065, 0.07, 0.055])); // the knot
  return g;
}

export default { yaw: 0.35, make: teddy };
