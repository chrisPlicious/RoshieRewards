/** Boba tea: a chunky see-through cup of milk tea in the prize's paint, with tapioca pearls, a sealed lid, a striped straw and a happy face. */
import * as THREE from 'three';
import { V, UP, mix, rng, smooth, vinyl, glossy, part, add, spot, stand, stick, eye, arc, cheek } from './kit.js';

const P = (x, y) => new THREE.Vector2(x, y);

/**
 * A lathe profile: out from the axis at y0, round the bottom corner (radius c0), up along r(y),
 * round the top corner (c1) back to the axis. c1 = 0 leaves the top open.
 */
function profile(r, y0, y1, c0, c1, n = 24) {
  const q = 8, pts = [P(0, y0)], a0 = r(y0 + c0);
  for (let i = 0; i <= q; i++) { const a = (i / q) * Math.PI / 2; pts.push(P(a0 - c0 + c0 * Math.sin(a), y0 + c0 - c0 * Math.cos(a))); }
  for (let i = 1; i < n; i++) { const y = y0 + c0 + (y1 - c1 - y0 - c0) * i / n; pts.push(P(r(y), y)); }
  if (!c1) return [...pts, P(r(y1), y1)];
  const a1 = r(y1 - c1);
  for (let i = 0; i <= q; i++) { const a = (i / q) * Math.PI / 2; pts.push(P(a1 - c1 + c1 * Math.cos(a), y1 - c1 + c1 * Math.sin(a))); }
  return [...pts, P(0, y1)];
}

/** A straw of length L standing on y = 0, pink with two white spiral stripes (vertex colors). */
function strawGeo(r, L) {
  const g = new THREE.CylinderGeometry(r, r, L, 40, 120, true).translate(0, L / 2, 0);
  const pos = g.attributes.position, cols = [], c = new THREE.Color();
  const pink = new THREE.Color('#FF6FAE'), white = new THREE.Color('#FFFFFF');
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) * 7 + Math.atan2(pos.getX(i), pos.getZ(i)) / Math.PI, f = t - Math.floor(t);
    c.copy(pink).lerp(white, smooth(0, 0.07, f) * (1 - smooth(0.36, 0.43, f)));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return g;
}

export default {
  yaw: -0.32,
  make(k, paint) {
    const g = new THREE.Group();
    const Y0 = -1, Y1 = 0.3, RB = 0.48, RT = 0.6, TAPER = (RT - RB) / (Y1 - Y0);
    const R = y => RB + (y - Y0) * TAPER; // the cup's outside wall
    const F = 0.12, PR = 0.095, TEA = 0.16, LH = 0.15;

    // tapioca pearls in two rings around the bottom, just inside the cup wall
    const cx = R(Y0 + F) - F, d = (F - PR - 0.008) / Math.SQRT2;
    const y2 = Y0 + F - d + PR * 1.74;
    const rings = [[cx + d, Y0 + F - d], [R(y2) - PR - 0.008, y2]];
    const bead = new THREE.SphereGeometry(1, 24, 18), pearl = glossy('#22120A'), rand = rng(5);
    rings.forEach(([rho, y], j) => {
      const n = Math.floor(Math.PI * rho / PR);
      for (let i = 0; i < n; i++) {
        const a = (i + j * 0.5) / n * Math.PI * 2 + (rand() - 0.5) * 0.05;
        g.add(part(bead, pearl, [Math.sin(a) * rho, y, Math.cos(a) * rho], PR * (0.92 + rand() * 0.08)));
      }
    });

    // the tea: narrow behind the pearls, swelling out to just inside the wall above them, creamier toward the top
    const wall = y => R(y) - 0.03, core = y => R(y) - PR * 1.35 - 0.008;
    const tea = y => core(y) + (wall(y) - core(y)) * smooth(y2 + PR * 0.2, y2 + PR + 0.05, y);
    const tg = new THREE.LatheGeometry(profile(tea, Y0 + 0.02, TEA, 0.04, 0.035, 40), 72);
    const deep = new THREE.Color(mix(paint, '#FFF6E0', 0.18)), milk = new THREE.Color(mix(paint, '#FFF6E0', 0.44)), c = new THREE.Color();
    const tp = tg.attributes.position, cols = [];
    for (let i = 0; i < tp.count; i++) { c.copy(deep).lerp(milk, smooth(y2, TEA, tp.getY(i))); cols.push(c.r, c.g, c.b); }
    tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const shell = part(new THREE.LatheGeometry(profile(R, Y0, Y1, F, 0, 30), 72), new THREE.MeshPhysicalMaterial({
      color: '#F4FBFF', transparent: true, opacity: 0.22, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04,
      depthWrite: false, side: THREE.DoubleSide,
    }));
    shell.renderOrder = 1; // after everything opaque, so the tea and pearls show through
    add(g, part(tg, vinyl('#FFFFFF', { vertexColors: true, roughness: 0.3, clearcoat: 0.5 })), shell);

    // the sealed lid: a fat rim and a low dome
    const lid = vinyl('#FFFFFF', { roughness: 0.25, clearcoat: 0.8 });
    add(g,
      part(new THREE.TorusGeometry(RT, 0.05, 16, 72), lid, [0, Y1, 0], 1, [Math.PI / 2, 0, 0]),
      part(new THREE.SphereGeometry(1, 64, 16, 0, Math.PI * 2, 0, Math.PI / 2), lid, [0, Y1, 0], [RT, LH, RT]),
    );

    // a fat striped straw poking through the lid at a jaunty angle
    const SR = 0.075, IN = 0.45, L = IN + 0.55;
    const hole = spot([0, Y1, 0], [RT, LH, RT], 2.0, 1.25);
    const dir = V(0.42, 0.9, -0.12).normalize();
    const straw = add(new THREE.Group(),
      part(strawGeo(SR, L), vinyl('#FFFFFF', { vertexColors: true, roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide })),
      part(new THREE.TorusGeometry(SR, 0.02, 10, 40), vinyl('#FF6FAE', { roughness: 0.3, clearcoat: 0.8 }), [0, L, 0], 1, [Math.PI / 2, 0, 0]),
      part(new THREE.CircleGeometry(SR, 32), vinyl('#9E2F5F'), [0, L - 0.05, 0], 1, [-Math.PI / 2, 0, 0]),
    );
    straw.position.copy(hole.p).addScaledVector(dir, -IN);
    straw.quaternion.setFromUnitVectors(UP, dir);
    add(g, straw, stand(new THREE.Mesh(new THREE.TorusGeometry(SR + 0.012, 0.026, 12, 40).rotateX(Math.PI / 2), lid), hole));

    // the face, on the outside of the cup
    const on = (y, a, lift = 0) => {
      const n = V(Math.sin(a), -TAPER, Math.cos(a)).normalize();
      return { p: V(Math.sin(a) * R(y), y, Math.cos(a) * R(y)).addScaledVector(n, lift), n };
    };
    for (const s of [-1, 1]) {
      g.add(stick(eye(k, 0.12), on(-0.15, s * 0.41, 0.01)));
      g.add(stick(cheek(k, 0.085), on(-0.33, s * 0.7, 0.006)));
    }
    g.add(stick(new THREE.Mesh(arc(0.07, 0.018), k.ink), on(-0.31, 0, 0.012)));

    // a cartoon shine on the plastic: a long streak and a short one
    const shine = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.6, depthWrite: false });
    const A = 1.15, along = V(Math.sin(A) * TAPER, 1, Math.cos(A) * TAPER).normalize();
    for (const [y, len] of [[-0.1, 0.4], [-0.43, 0.06]]) {
      const m = stand(new THREE.Mesh(new THREE.CapsuleGeometry(0.011, len, 4, 8), shine), { p: on(y, A, 0.006).p }, along);
      m.renderOrder = 2; // over the cup
      g.add(m);
    }
    return g;
  },
};
