// Low-poly jungle animals for the Junglewires Live plaza.
// Every model faces +z, stands on y = 0 and is roughly 1.4 units tall.
// The visitor's color is the main body color, so two Jaguars still look different.
import * as THREE from 'three';

export const SPECIES = ['Jaguar', 'Tiger', 'Monkey', 'Gorilla', 'Sloth', 'Tree Frog', 'Toucan', 'Parrot',
  'Capybara', 'Elephant', 'Turtle', 'Chameleon'];

const IVORY = 0xf3ead7, BLACK = 0x0a0f0c, WHITE = 0xffffff, BEAK = 0xff9f1c, BEAK2 = 0xffd23f;
const matCache = new Map();
function M(color, rough = 0.5) {
  const key = (color instanceof THREE.Color ? color.getHex() : color) + ':' + rough;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.03 }));
  return matCache.get(key);
}
const G = {
  sph: (r = 1) => new THREE.SphereGeometry(r, 20, 14),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 5, 12),
  cone: (r, h, s = 10) => new THREE.ConeGeometry(r, h, s),
  cyl: (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  torus: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 24, arc),
};
function mesh(geo, mat, p = [0, 0, 0], s = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.scale.set(...s); m.rotation.set(...rot);
  return m;
}
// A limb that swings from its top: returns the pivot group.
function limb(geo, mat, pivot, drop) {
  const g = new THREE.Group();
  g.position.set(...pivot);
  g.add(mesh(geo, mat, [0, -drop, 0]));
  return g;
}
function eyes(rig, x, y, z, r = 0.07, spread = 1) {
  for (const sx of [-x, x]) {
    rig.add(mesh(G.sph(r), M(WHITE, 0.3), [sx * spread, y, z]));
    rig.add(mesh(G.sph(r * 0.52), M(BLACK), [sx * spread, y, z + r * 0.75]));
  }
}

function quadruped(c, o) {
  const rig = new THREE.Group();
  const body = M(c, 0.55), light = M(c.clone().offsetHSL(0, -0.12, 0.16), 0.6), dark = M(c.clone().multiplyScalar(0.3), 0.6);
  rig.add(mesh(G.cap(o.bodyR, o.bodyL), body, [0, o.legH + o.bodyR * 0.9, 0], [1, o.bodyS ?? 1, 1], [Math.PI / 2, 0, 0]));
  const hy = o.legH + o.bodyR * 0.9 + o.headUp, hz = o.bodyL / 2 + o.bodyR * 0.7;
  rig.add(mesh(G.sph(o.headR), body, [0, hy, hz], o.headS ?? [1, 1, 1]));
  if (o.muzzle) rig.add(mesh(G.sph(o.headR * 0.5), light, [0, hy - o.headR * 0.25, hz + o.headR * 0.75], [1.1, 0.8, 0.9]));
  if (o.nose !== false) rig.add(mesh(G.sph(o.headR * 0.14), M(BLACK), [0, hy - o.headR * 0.08, hz + o.headR * 1.12]));
  eyes(rig, o.headR * 0.38, hy + o.headR * 0.25, hz + o.headR * 0.78, o.headR * 0.2);
  const legs = [];
  const lg = G.cap(o.legR, o.legH * 0.7);
  for (const [sx, sz, ph] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]]) {
    const L = limb(lg, body, [sx * o.bodyR * 0.62, o.legH + 0.02, sz * o.bodyL * 0.42], o.legH * 0.55);
    rig.add(L); legs.push({ g: L, phase: ph, amp: 0.55 });
  }
  return { rig, body, light, dark, legs, hy, hz, waveArm: legs[1].g, kind: 'quad' };
}

function biped(c, o) {
  const rig = new THREE.Group();
  const body = M(c, 0.6), light = M(c.clone().offsetHSL(0, -0.15, 0.18), 0.6), dark = M(c.clone().multiplyScalar(0.35), 0.6);
  rig.add(mesh(G.sph(o.bodyR), body, [0, o.legH + o.bodyR * 0.9, 0], o.bodyS ?? [1, 1.15, 0.9]));
  if (o.belly) rig.add(mesh(G.sph(o.bodyR * 0.7), light, [0, o.legH + o.bodyR * 0.85, o.bodyR * 0.4], [1, 1.15, 0.6]));
  const hy = o.legH + o.bodyR * 2.05 + o.headR * 0.6;
  rig.add(mesh(G.sph(o.headR), body, [0, hy, 0.02]));
  rig.add(mesh(G.sph(o.headR * 0.68), light, [0, hy - o.headR * 0.12, o.headR * 0.55], [1.05, 0.85, 0.6]));
  eyes(rig, o.headR * 0.3, hy + o.headR * 0.12, o.headR * 0.82, o.headR * 0.17);
  const ag = G.cap(o.armR, o.armL);
  const armL = limb(ag, body, [-o.bodyR * 0.95, o.legH + o.bodyR * 1.55, 0], o.armL * 0.6);
  const armR = limb(ag, body, [o.bodyR * 0.95, o.legH + o.bodyR * 1.55, 0], o.armL * 0.6);
  armL.rotation.z = 0.18; armR.rotation.z = -0.18;
  rig.add(armL, armR);
  const legs = [];
  const lg = G.cap(o.legR, o.legH * 0.6);
  for (const [sx, ph] of [[-1, 0], [1, Math.PI]]) {
    const L = limb(lg, body, [sx * o.bodyR * 0.45, o.legH + 0.04, 0], o.legH * 0.5);
    rig.add(L); legs.push({ g: L, phase: ph, amp: 0.6 });
  }
  return { rig, body, light, dark, legs, armL, armR, hy, kind: 'biped' };
}

function bird(c, o) {
  const rig = new THREE.Group();
  const body = M(c, 0.45), light = M(c.clone().offsetHSL(0, -0.1, 0.2), 0.5);
  rig.add(mesh(G.sph(0.34), body, [0, 0.62, 0], [0.95, 1.2, 1]));
  rig.add(mesh(G.sph(0.24), light, [0, 0.55, 0.16], [0.9, 1.1, 0.7]));
  const hy = 1.08;
  rig.add(mesh(G.sph(0.25), body, [0, hy, 0.06]));
  eyes(rig, 0.13, hy + 0.04, 0.24, 0.055);
  const wingGeo = G.sph(0.2);
  const armL = new THREE.Group(); armL.position.set(-0.3, 0.8, 0);
  armL.add(mesh(wingGeo, M(c.clone().offsetHSL(0, 0, -0.12), 0.5), [-0.04, -0.2, -0.02], [0.35, 1.15, 0.8]));
  const armR = new THREE.Group(); armR.position.set(0.3, 0.8, 0);
  armR.add(mesh(wingGeo, M(c.clone().offsetHSL(0, 0, -0.12), 0.5), [0.04, -0.2, -0.02], [0.35, 1.15, 0.8]));
  rig.add(armL, armR);
  const legs = [];
  for (const [sx, ph] of [[-1, 0], [1, Math.PI]]) {
    const L = limb(G.cyl(0.025, 0.025, 0.26, 6), M(BEAK, 0.6), [sx * 0.12, 0.3, 0.02], 0.13);
    L.add(mesh(G.box(0.1, 0.03, 0.14), M(BEAK, 0.6), [0, -0.27, 0.04]));
    rig.add(L); legs.push({ g: L, phase: ph, amp: 0.5 });
  }
  return { rig, body, light, legs, armL, armR, hy, kind: 'bird' };
}

const BUILD = {
  Jaguar(c) {
    const o = { bodyR: 0.26, bodyL: 0.78, legH: 0.32, legR: 0.07, headR: 0.23, headUp: 0.22, muzzle: true };
    const a = quadruped(c, o);
    const cy = o.legH + o.bodyR * 0.9, top = cy + o.bodyR * 0.88;
    a.rig.add(mesh(G.cone(0.075, 0.13, 8), a.body, [-0.14, a.hy + 0.21, a.hz - 0.04]), mesh(G.cone(0.075, 0.13, 8), a.body, [0.14, a.hy + 0.21, a.hz - 0.04]));
    for (const [x, z] of [[0.12, 0.3], [-0.14, 0.12], [0.06, -0.08], [-0.08, -0.32], [0.16, -0.26], [-0.18, 0.36], [0.0, 0.1], [0.14, 0.02]]) {
      a.rig.add(mesh(G.sph(0.055), a.dark, [x, top - 0.02 - Math.abs(x) * 0.35, z], [1, 0.45, 1]));
    }
    const tail = new THREE.Group(); tail.position.set(0, cy + 0.08, -(o.bodyL / 2 + o.bodyR * 0.6)); tail.rotation.x = -0.75;
    tail.add(mesh(G.cap(0.045, 0.55), a.body, [0, -0.32, 0])); a.rig.add(tail); a.tail = tail;
    a.label = 1.35; return a;
  },
  Tiger(c) {
    const o = { bodyR: 0.29, bodyL: 0.82, legH: 0.34, legR: 0.08, headR: 0.26, headUp: 0.22, muzzle: true };
    const a = quadruped(c, o);
    const cy = o.legH + o.bodyR * 0.9;
    a.rig.add(mesh(G.sph(0.075), a.body, [-0.16, a.hy + 0.21, a.hz - 0.02], [1, 1, 0.5]), mesh(G.sph(0.075), a.body, [0.16, a.hy + 0.21, a.hz - 0.02], [1, 1, 0.5]));
    for (let i = -3; i <= 3; i++) a.rig.add(mesh(G.torus(o.bodyR + 0.005, 0.028, Math.PI), a.dark, [0, cy, i * 0.13], [1, 1, 1]));
    for (const sx of [-1, 1]) a.rig.add(mesh(G.box(0.03, 0.04, 0.12), a.dark, [sx * 0.12, a.hy + 0.16, a.hz + 0.1], [1, 1, 1], [0, 0, sx * 0.5]));
    const tail = new THREE.Group(); tail.position.set(0, cy + 0.08, -(o.bodyL / 2 + o.bodyR * 0.6)); tail.rotation.x = -0.7;
    tail.add(mesh(G.cap(0.05, 0.6), a.body, [0, -0.35, 0])); a.rig.add(tail); a.tail = tail;
    a.label = 1.4; return a;
  },
  Capybara(c) {
    const a = quadruped(c, { bodyR: 0.34, bodyL: 0.45, legH: 0.22, legR: 0.08, headR: 0.24, headUp: 0.12, headS: [0.85, 0.85, 1.35], muzzle: false });
    a.rig.add(mesh(G.sph(0.05), a.dark, [-0.13, a.hy + 0.2, a.hz - 0.12]), mesh(G.sph(0.05), a.dark, [0.13, a.hy + 0.2, a.hz - 0.12]));
    a.label = 1.3; return a;
  },
  Elephant(c) {
    const a = quadruped(c, { bodyR: 0.4, bodyL: 0.4, legH: 0.42, legR: 0.12, headR: 0.32, headUp: 0.3, nose: false });
    for (const sx of [-1, 1]) a.rig.add(mesh(G.cyl(0.28, 0.28, 0.03, 18), a.light, [sx * 0.34, a.hy, a.hz - 0.1], [1, 1, 1.15], [0, 0, Math.PI / 2 - sx * 0.25]));
    const trunk = new THREE.Group(); trunk.position.set(0, a.hy - 0.08, a.hz + 0.27);
    trunk.add(mesh(G.cap(0.08, 0.3), a.body, [0, -0.16, 0.05], [1, 1, 1], [0.3, 0, 0]));
    trunk.add(mesh(G.cap(0.065, 0.16), a.body, [0, -0.36, 0.15], [1, 1, 1], [0.75, 0, 0]));
    a.rig.add(trunk); a.trunk = trunk;
    for (const sx of [-1, 1]) a.rig.add(mesh(G.cone(0.035, 0.22, 8), M(IVORY, 0.4), [sx * 0.12, a.hy - 0.18, a.hz + 0.24], [1, 1, 1], [2.2, 0, 0]));
    a.label = 1.8; return a;
  },
  Monkey(c) {
    const a = biped(c, { bodyR: 0.26, legH: 0.3, legR: 0.07, headR: 0.25, armR: 0.065, armL: 0.42 });
    for (const sx of [-1, 1]) a.rig.add(mesh(G.sph(0.1), a.light, [sx * 0.27, a.hy + 0.02, 0], [0.5, 1, 1]));
    const tail = mesh(G.torus(0.16, 0.035, Math.PI * 1.5), a.body, [0, 0.6, -0.3], [1, 1, 1], [0, Math.PI / 2, 0]);
    a.rig.add(tail); a.tail = tail;
    a.label = 1.7; return a;
  },
  Gorilla(c) {
    const a = biped(c, { bodyR: 0.36, bodyS: [1.15, 1.05, 0.95], legH: 0.26, legR: 0.1, headR: 0.24, armR: 0.11, armL: 0.55 });
    a.rig.add(mesh(G.box(0.36, 0.07, 0.12), a.dark, [0, a.hy + 0.1, 0.18]));
    a.rig.add(mesh(G.sph(0.16), a.dark, [0, a.hy + 0.02, -0.08], [1.2, 1.1, 1]));
    a.armL.rotation.z = 0.32; a.armR.rotation.z = -0.32;
    a.label = 1.8; return a;
  },
  Sloth(c) {
    const a = biped(c, { bodyR: 0.29, legH: 0.22, legR: 0.07, headR: 0.25, armR: 0.065, armL: 0.48, belly: true });
    for (const sx of [-1, 1]) a.rig.add(mesh(G.sph(0.085), a.dark, [sx * 0.085, a.hy + 0.03, 0.2], [1.5, 0.75, 0.6], [0, 0, sx * 0.4]));
    a.rig.add(mesh(G.sph(0.04), M(BLACK), [0, a.hy - 0.06, 0.25]));
    for (const arm of [a.armL, a.armR]) for (const dx of [-0.03, 0.03]) arm.add(mesh(G.cone(0.015, 0.1, 6), M(IVORY), [dx, -0.62, 0.02], [1, 1, 1], [Math.PI, 0, 0]));
    a.label = 1.6; return a;
  },
  'Tree Frog'(c) {
    const rig = new THREE.Group();
    const body = M(c, 0.35), light = M(c.clone().offsetHSL(0, -0.2, 0.22), 0.4);
    rig.add(mesh(G.sph(0.36), body, [0, 0.36, 0], [1.05, 0.72, 1.05]));
    rig.add(mesh(G.sph(0.3), light, [0, 0.3, 0.12], [0.95, 0.6, 0.8]));
    for (const sx of [-1, 1]) {
      rig.add(mesh(G.sph(0.13), body, [sx * 0.2, 0.6, 0.22]));
      rig.add(mesh(G.sph(0.105), M(0xff6a2c, 0.3), [sx * 0.2, 0.62, 0.29]));
      rig.add(mesh(G.sph(0.06), M(BLACK), [sx * 0.2, 0.63, 0.37], [0.6, 1, 0.6]));
    }
    rig.add(mesh(G.torus(0.13, 0.012, Math.PI), M(BLACK), [0, 0.38, 0.33], [1, 0.6, 1], [0, 0, Math.PI]));
    const legs = [];
    for (const [sx, sz, ph] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, 0], [1, -1, Math.PI]]) {
      const L = limb(G.cap(0.06, sz < 0 ? 0.26 : 0.14), body, [sx * 0.3, 0.26, sz * 0.18], 0.1);
      L.rotation.z = sx * 0.6;
      L.add(mesh(G.sph(0.06), light, [sx * 0.05, -0.24, 0.04], [1.3, 0.4, 1.3]));
      rig.add(L); legs.push({ g: L, phase: ph, amp: 0.25 });
    }
    return { rig, body, light, legs, waveArm: legs[1].g, kind: 'frog', hop: true, label: 1.05 };
  },
  Toucan(c) {
    const a = bird(c, {});
    a.rig.add(mesh(G.cone(0.13, 0.62, 12), M(BEAK, 0.35), [0, a.hy - 0.07, 0.52], [1, 1, 1.3], [Math.PI / 2 + 0.22, 0, 0]));
    a.rig.add(mesh(G.cone(0.075, 0.2, 10), M(0x111111, 0.35), [0, a.hy - 0.2, 0.86], [1, 1, 1], [Math.PI / 2 + 0.22, 0, 0]));
    a.rig.add(mesh(G.sph(0.11), M(BEAK2, 0.4), [0, a.hy - 0.05, 0.2], [1.3, 1, 0.5]));
    a.rig.add(mesh(G.box(0.18, 0.04, 0.34), a.body, [0, 0.45, -0.35], [1, 1, 1], [-0.6, 0, 0]));
    a.label = 1.6; return a;
  },
  Parrot(c) {
    const a = bird(c, {});
    a.rig.add(mesh(G.cone(0.075, 0.2, 10), M(0x2b2b2b, 0.4), [0, a.hy - 0.07, 0.3], [1, 1, 1], [2.2, 0, 0]));
    for (let i = 0; i < 3; i++) a.rig.add(mesh(G.cone(0.04, 0.2, 6), M(c.clone().offsetHSL(0.12, 0, 0.05), 0.5), [0, a.hy + 0.26, -0.04 - i * 0.07], [1, 1, 1], [-0.4 - i * 0.25, 0, 0]));
    const tailM = M(c.clone().offsetHSL(-0.1, 0, -0.05), 0.5);
    for (const [x, r] of [[-0.05, 0.08], [0.05, -0.08], [0, 0]]) a.rig.add(mesh(G.box(0.07, 0.02, 0.55), tailM, [x, 0.38, -0.45], [1, 1, 1], [-0.75, r, 0]));
    a.label = 1.6; return a;
  },
  Turtle(c) {
    const rig = new THREE.Group();
    const shell = M(c, 0.5), skin = M(0x8fbf6a, 0.6), dark = M(c.clone().multiplyScalar(0.45), 0.6);
    rig.add(mesh(new THREE.SphereGeometry(0.45, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), shell, [0, 0.2, 0], [1, 0.85, 1.15]));
    rig.add(mesh(G.torus(0.46, 0.05), dark, [0, 0.21, 0], [1, 1.15, 1], [Math.PI / 2, 0, 0]));
    for (const [x, z] of [[0, 0], [0.2, 0.18], [-0.2, 0.18], [0.2, -0.18], [-0.2, -0.18]]) rig.add(mesh(G.cyl(0.11, 0.11, 0.02, 6), dark, [x, 0.2 + 0.36 - Math.hypot(x, z) * 0.45, z], [1, 1, 1], [x * 0.9, 0, -z * 0.9]));
    const head = new THREE.Group(); head.position.set(0, 0.3, 0.52);
    head.add(mesh(G.sph(0.16), skin, [0, 0.04, 0.06], [1, 0.9, 1.15]));
    rig.add(head);
    eyes(head, 0.07, 0.1, 0.17, 0.045);
    const legs = [];
    for (const [sx, sz, ph] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]]) {
      const L = limb(G.cap(0.07, 0.1), skin, [sx * 0.33, 0.2, sz * 0.3], 0.1);
      rig.add(L); legs.push({ g: L, phase: ph, amp: 0.45 });
    }
    return { rig, body: shell, legs, waveArm: legs[1].g, kind: 'quad', label: 1.05, speed: 0.7 };
  },
  Chameleon(c) {
    const rig = new THREE.Group();
    const body = M(c, 0.4), light = M(c.clone().offsetHSL(0.08, 0, 0.12), 0.45);
    rig.add(mesh(G.cap(0.2, 0.45), body, [0, 0.4, 0], [0.85, 1.15, 1], [Math.PI / 2, 0, 0]));
    rig.add(mesh(G.box(0.03, 0.12, 0.55), light, [0, 0.64, 0]));
    rig.add(mesh(G.cone(0.19, 0.42, 10), body, [0, 0.47, 0.48], [0.9, 1, 1.1], [Math.PI / 2, 0, 0]));
    rig.add(mesh(G.cone(0.12, 0.2, 8), light, [0, 0.64, 0.3], [0.5, 1, 1], [-0.5, 0, 0]));
    for (const sx of [-1, 1]) {
      rig.add(mesh(G.sph(0.08), body, [sx * 0.14, 0.52, 0.42]));
      rig.add(mesh(G.sph(0.035), M(BLACK), [sx * 0.21, 0.52, 0.44]));
    }
    const tail = mesh(G.torus(0.13, 0.04, Math.PI * 1.6), body, [0, 0.34, -0.42], [1, 1, 1], [0, Math.PI / 2, 0]);
    rig.add(tail);
    const legs = [];
    for (const [sx, sz, ph] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]]) {
      const L = limb(G.cap(0.05, 0.14), body, [sx * 0.17, 0.3, sz * 0.2], 0.1);
      L.rotation.z = sx * 0.5;
      rig.add(L); legs.push({ g: L, phase: ph, amp: 0.45 });
    }
    return { rig, body, legs, waveArm: legs[1].g, kind: 'quad', label: 1.05, tail };
  },
};

export function speciesOf(name) {
  const base = String(name || '').replace(/\s+\d+$/, '');
  return BUILD[base] ? base : null;
}

// Returns { rig, legs:[{g,phase,amp}], armL?, armR?, waveArm?, kind, hop?, label, tail? }
export function buildAnimal(name, color) {
  const sp = speciesOf(name) || SPECIES[Math.abs([...String(name)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) % SPECIES.length];
  const a = BUILD[sp](color);
  a.species = sp;
  a.label = a.label || 1.6;
  return a;
}
