// The courier: an articulated red-coated post carrier with a real face
// (eyes, brows, goggles pushed up on an ushanka), a fluttering scarf,
// mail satchel and a hip lantern. She walks with a stride, sits and
// grips the bars on the snowmobile, and hangs prone under the wing.
// Joints are returned so main.js can pose her per travel mode.
import * as THREE from 'three';
import { groundHeight } from './terrain.js';
import { softDiscTexture } from './sky.js';

// Per-mode feel: top speed, turn rate, how fast velocity builds toward
// the throttle (accel), how long she coasts when the key is released
// (coast, lower = longer glide-out), and body radius for collision.
export const MODES = {
  walk:       { label: 'On foot · 步行',        speed: 15, turn: 7.5, accel: 52, coast: 28, radius: 0.85 },
  snowmobile: { label: 'Snowmobile · 雪地摩托', speed: 46, turn: 2.1, accel: 34, coast: 15, radius: 1.5 },
  glide:      { label: 'Gliding · 滑翔翼',      speed: 42, turn: 1.65, accel: 15, coast: 6, radius: 1.1 },
};

// Wrap an angle to [-PI, PI].
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Camera-relative move direction: W heads away from the camera (screen
// forward), A/D strafe relative to the view, S comes back toward it.
// camYaw is the camera orbit angle used in main.js (camera sits at
// target + (sin,cos)(camYaw) * dist, looking back at the target), so
// screen forward on the ground is -(sin,cos)(camYaw) and screen right
// is (cos,-sin)(camYaw). Returns a normalized {x,z} plus input magnitude
// (diagonals are normalized, never faster than straight lines).
export function cameraRelativeDir(input, camYaw) {
  const f = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
  const r = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const mag = Math.hypot(f, r);
  if (mag < 1e-6) return { x: 0, z: 0, mag: 0 };
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  return {
    x: (fx * f + rx * r) / mag,
    z: (fz * f + rz * r) / mag,
    mag: Math.min(1, mag),
  };
}

const std = (color, roughness = 0.85, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const basic = (color) => new THREE.MeshBasicMaterial({ color });

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const capsule = (r, len, mat, x, y, z) =>
  mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat, x, y, z);
const ball = (r, mat, x, y, z) =>
  mesh(new THREE.SphereGeometry(r, 20, 16), mat, x, y, z);
const box = (w, h, d, mat, x, y, z) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

// Shared palette.
export const PAL = {
  skin: std(0xe8b088, 0.6),
  skinShade: std(0xe2a878, 0.65),
  hair: std(0x4a2c18, 0.95),
  fur: std(0xe6d7bc, 1.0),
  leather: std(0x4a3120, 0.88),
  boot: std(0x33241a, 0.82),
  navy: std(0x2c4470, 0.9),
  gold: basic(0xffd98a),
  cream: basic(0xfff6dd),
  dark: basic(0x201a24),
};

// A face that reads at mid distance: eyes with highlights, brows, nose,
// smiling mouth, blush. Head group origin at head centre, +z is forward.
export function buildFace(skinMat, opts = {}) {
  const g = new THREE.Group();
  const head = ball(0.5, skinMat, 0, 0, 0);
  head.scale.set(0.94, 1.04, 0.98);
  g.add(head);
  // Jaw / chin softness.
  const chin = ball(0.34, skinMat, 0, -0.3, 0.1);
  chin.scale.set(0.9, 0.8, 0.9); g.add(chin);
  for (const s of [-1, 1]) {
    const ear = ball(0.13, skinMat, 0.47 * s, -0.02, 0);
    ear.scale.set(0.45, 0.8, 0.65); g.add(ear);
    // Eye: white, iris, pupil, catchlight.
    const white = ball(0.105, basic(0xffffff), 0.185 * s, 0.06, 0.44);
    white.scale.set(1, 1.25, 0.55); white.castShadow = false; g.add(white);
    const iris = ball(0.062, basic(opts.eyeColor || 0x3a5a8c), 0.185 * s, 0.06, 0.5);
    iris.scale.set(1, 1.2, 0.5); iris.castShadow = false; g.add(iris);
    const pupil = ball(0.032, PAL.dark, 0.185 * s, 0.06, 0.535);
    pupil.scale.set(1, 1.2, 0.5); pupil.castShadow = false; g.add(pupil);
    const glint = ball(0.02, basic(0xffffff), 0.165 * s, 0.11, 0.555);
    glint.castShadow = false; g.add(glint);
    // Upper lid line + three lashes so the eyes read as drawn, not dots.
    const lid = box(0.19, 0.035, 0.04, PAL.dark, 0.185 * s, 0.185, 0.5);
    lid.rotation.z = 0.1 * s; lid.castShadow = false; g.add(lid);
    for (let i = 0; i < 3; i++) {
      const lash = box(0.03, 0.09, 0.03, PAL.dark,
        (0.13 + i * 0.055) * s, 0.22, 0.49);
      lash.rotation.z = (0.5 - i * 0.35) * s; lash.castShadow = false; g.add(lash);
    }
    // Brow.
    const brow = box(0.2, 0.045, 0.05, PAL.hair, 0.19 * s, 0.24, 0.47);
    brow.rotation.z = -0.14 * s; brow.castShadow = false; g.add(brow);
    // Blush.
    const cheek = ball(0.11, basic(0xf0a184), 0.31 * s, -0.14, 0.39);
    cheek.scale.set(1.15, 0.7, 0.4); cheek.castShadow = false; g.add(cheek);
  }
  const nose = ball(0.09, PAL.skinShade, 0, -0.08, 0.5);
  nose.scale.set(0.85, 1.05, 0.8); g.add(nose);
  // Smile: a flattened torus arc.
  const mouth = mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 18, Math.PI * 0.85),
    std(0xa8524a, 0.6), 0, -0.2, 0.45);
  mouth.rotation.z = Math.PI + Math.PI * 0.075;
  mouth.rotation.x = -0.25;
  mouth.castShadow = false;
  g.add(mouth);
  // Lip gloss highlight + a tiny beauty mark under the left eye.
  const gloss = ball(0.045, basic(0xe8a0a0), 0.05, -0.24, 0.5);
  gloss.scale.set(1.4, 0.55, 0.4); gloss.castShadow = false; g.add(gloss);
  const mole = ball(0.022, PAL.dark, -0.27, -0.06, 0.47);
  mole.castShadow = false; g.add(mole);
  if (opts.beard) {
    const beard = ball(0.42, std(opts.beard, 1), 0, -0.34, 0.14);
    beard.scale.set(1.0, 0.95, 0.9); g.add(beard);
    const moustache = capsule(0.07, 0.22, std(opts.beard, 1), 0, -0.22, 0.47);
    moustache.rotation.z = Math.PI / 2; g.add(moustache);
  }
  return g;
}

// Articulated arm: shoulder group -> upper arm -> elbow group -> forearm
// + mitten with thumb. Segment lengths suit a ~4.3-unit figure.
export function buildArm(coatMat, mittenMat, side) {
  const shoulder = new THREE.Group();
  const pad = ball(0.27, coatMat, 0, 0.02, 0);
  pad.scale.set(1, 0.9, 1); shoulder.add(pad);
  const upper = capsule(0.185, 0.52, coatMat, 0, -0.38, 0);
  shoulder.add(upper);
  const elbow = new THREE.Group();
  elbow.position.y = -0.78;
  shoulder.add(elbow);
  const fore = capsule(0.16, 0.46, coatMat, 0, -0.32, 0);
  elbow.add(fore);
  const cuff = mesh(new THREE.TorusGeometry(0.185, 0.085, 8, 16), PAL.fur, 0, -0.62, 0);
  cuff.rotation.x = Math.PI / 2; elbow.add(cuff);
  const mitten = ball(0.21, mittenMat, 0, -0.85, 0.02);
  mitten.scale.set(0.92, 1.12, 1.0); elbow.add(mitten);
  const thumb = ball(0.09, mittenMat, -0.16 * side, -0.78, 0.1);
  elbow.add(thumb);
  return { shoulder, elbow };
}

// Articulated leg: hip group -> thigh -> knee group -> shin + boot.
export function buildLeg(pantsMat, side) {
  const hip = new THREE.Group();
  const thigh = capsule(0.225, 0.55, pantsMat, 0, -0.42, 0);
  hip.add(thigh);
  const knee = new THREE.Group();
  knee.position.y = -0.88;
  hip.add(knee);
  const shin = capsule(0.185, 0.5, pantsMat, 0, -0.38, 0);
  knee.add(shin);
  const bootTrim = mesh(new THREE.TorusGeometry(0.21, 0.085, 8, 16), PAL.fur, 0, -0.72, 0);
  bootTrim.rotation.x = Math.PI / 2; knee.add(bootTrim);
  const boot = box(0.34, 0.3, 0.78, PAL.boot, 0, -0.95, 0.16);
  knee.add(boot);
  const toe = ball(0.19, PAL.boot, 0, -0.98, 0.52);
  toe.scale.set(0.9, 0.72, 1); knee.add(toe);
  const sole = box(0.38, 0.1, 0.92, std(0x1e150f, 0.95), 0, -1.12, 0.18);
  knee.add(sole);
  return { hip, knee };
}

function wingTexture() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const ctx = cv.getContext('2d');
  const stripes = ['#7e2018', '#93301f', '#b44a28', '#cf7434', '#e09a4e', '#eec27e', '#f4e3c2'];
  stripes.forEach((col, i) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, col); grad.addColorStop(1, '#8c2a20');
    ctx.fillStyle = grad;
    ctx.fillRect((i / stripes.length) * 1024, 0, 1024 / stripes.length + 1, 512);
  });
  // Panel seams + a pale chevron near the leading edge.
  ctx.strokeStyle = 'rgba(80,32,18,0.4)'; ctx.lineWidth = 4;
  for (let i = 0; i <= 14; i++) {
    ctx.beginPath(); ctx.moveTo(i * 73, 0); ctx.lineTo(i * 73, 512); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,241,214,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, 150); ctx.lineTo(512, 60); ctx.lineTo(1024, 150);
  ctx.lineTo(1024, 215); ctx.lineTo(512, 125); ctx.lineTo(0, 215);
  ctx.closePath(); ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function wingPanel(side, mat) {
  const geo = new THREE.PlaneGeometry(7.6, 3.1, 16, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = (x + 3.8) / 7.6;
    pos.setZ(i, Math.sin((y / 3.1 + 0.5) * Math.PI) * 0.5 - t * t * 0.7);
    pos.setY(i, y * (1 - t * 0.42) - t * t * 1.5);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.castShadow = true;
  const holder = new THREE.Group();
  holder.add(m);
  holder.rotation.z = side * 0.14;
  holder.position.x = side * 3.82;
  if (side < 0) holder.scale.x = -1;
  return holder;
}

export function buildCourier(scene) {
  const g = new THREE.Group();
  const body = new THREE.Group(); // posed per mode; sled/wing stay level
  g.add(body);
  const coat = std(0x8f241c, 0.78);
  const coatDk = std(0x6d1a14, 0.85);
  const pants = std(0x2c3550, 0.9);

  // Coat: flared skirt with fur hem, torso, chest panel, collar.
  const skirt = mesh(new THREE.CylinderGeometry(0.48, 0.58, 1.35, 22, 1, true), coat, 0, 1.55, 0);
  skirt.material = coat; body.add(skirt);
  const skirtIn = mesh(new THREE.CylinderGeometry(0.56, 0.98, 1.3, 22, 1, true),
    std(0x7e241b, 0.9, { side: THREE.BackSide }), 0, 1.55, 0);
  body.add(skirtIn);
  const hem = mesh(new THREE.TorusGeometry(0.56, 0.1, 10, 26), PAL.fur, 0, 0.9, 0);
  hem.rotation.x = Math.PI / 2; body.add(hem);
  // Gold piping above the hem + embroidered chest trim: the uniform
  // reads as a post service coat, not a plain red dress.
  const piping = mesh(new THREE.TorusGeometry(0.6, 0.035, 8, 26), PAL.gold, 0, 1.06, 0);
  piping.rotation.x = Math.PI / 2; piping.castShadow = false; body.add(piping);
  for (const s of [-1, 1]) {
    const trim = box(0.07, 0.85, 0.05, PAL.gold, 0.3 * s, 2.95, 0.58);
    trim.rotation.z = -0.28 * s; trim.castShadow = false; body.add(trim);
    const epaulette = box(0.42, 0.09, 0.3, PAL.gold, 0.68 * s, 3.42, 0);
    epaulette.rotation.z = 0.16 * s; body.add(epaulette);
  }
  const badge = ball(0.11, PAL.gold, -0.42, 3.18, 0.55);
  badge.scale.set(1, 1, 0.45); badge.castShadow = false; body.add(badge);
  const torso = capsule(0.62, 0.95, coat, 0, 2.55, 0);
  torso.scale.set(1.08, 1, 0.88); body.add(torso);
  const chest = ball(0.58, coat, 0, 2.95, 0.08);
  chest.scale.set(1.12, 0.92, 0.9); body.add(chest);
  const placket = box(0.16, 1.15, 0.1, coatDk, 0, 2.72, 0.56);
  body.add(placket);
  for (let i = 0; i < 4; i++) {
    const b = ball(0.075, PAL.gold, 0, 3.18 - i * 0.3, 0.62 - i * 0.015);
    b.castShadow = false; body.add(b);
  }
  const collar = mesh(new THREE.TorusGeometry(0.44, 0.2, 10, 22), PAL.fur, 0, 3.42, 0);
  collar.rotation.x = Math.PI / 2 - 0.18; body.add(collar);
  const belt = mesh(new THREE.TorusGeometry(0.64, 0.13, 10, 24), PAL.leather, 0, 2.18, 0);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1.05, 0.9, 1); body.add(belt);
  const buckle = box(0.36, 0.28, 0.1, PAL.gold, 0, 2.18, 0.6);
  body.add(buckle);
  // Fur-trimmed pockets.
  for (const s of [-1, 1]) {
    const pocket = box(0.42, 0.4, 0.12, coatDk, 0.42 * s, 1.78, 0.52);
    pocket.rotation.y = -0.35 * s; body.add(pocket);
    const trim = box(0.44, 0.1, 0.14, PAL.fur, 0.42 * s, 1.99, 0.53);
    trim.rotation.y = -0.35 * s; body.add(trim);
  }

  // Head with face, hair, ushanka and goggles pushed up.
  const headG = new THREE.Group();
  headG.position.y = 3.95;
  body.add(headG);
  headG.add(buildFace(PAL.skin, { eyeColor: 0x2e4a7a }));
  const hairBack = ball(0.52, PAL.hair, 0, 0.08, -0.14);
  hairBack.scale.set(0.96, 1.05, 0.95); headG.add(hairBack);
  // Re-add face features in front of hair mass: fringe strands instead.
  for (let i = -2; i <= 2; i++) {
    const strand = capsule(0.075, 0.22, PAL.hair, i * 0.17, 0.38, 0.42);
    strand.rotation.x = 0.35; strand.rotation.z = i * 0.12;
    headG.add(strand);
  }
  // Hair shine band over the fringe.
  const shine = mesh(new THREE.TorusGeometry(0.47, 0.05, 8, 20, Math.PI * 0.9),
    std(0x8a5a34, 0.55), 0, 0.34, 0.18);
  shine.rotation.set(0.5, 0, Math.PI * 0.05); shine.castShadow = false; headG.add(shine);
  for (const s of [-1, 1]) {
    const braid = capsule(0.11, 0.55, PAL.hair, 0.5 * s, -0.45, -0.05);
    braid.rotation.z = 0.1 * s; headG.add(braid);
    // Braid segment rings so the plaits read as woven hair.
    for (let i = 0; i < 3; i++) {
      const seg = mesh(new THREE.TorusGeometry(0.115, 0.035, 6, 12),
        std(0x5d3a20, 0.95), (0.5 + i * 0.018) * s, -0.28 - i * 0.24, -0.05);
      seg.rotation.x = Math.PI / 2; seg.castShadow = false; headG.add(seg);
    }
    const tie = ball(0.09, basic(0xffd98a), 0.53 * s, -0.82, -0.05);
    headG.add(tie);
  }
  const hatCrown = mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.55, 20), PAL.navy, 0, 0.52, -0.02);
  headG.add(hatCrown);
  const hatTop = ball(0.5, PAL.navy, 0, 0.78, -0.02);
  hatTop.scale.set(1, 0.45, 1); headG.add(hatTop);
  const hatBand = mesh(new THREE.TorusGeometry(0.57, 0.16, 10, 24), PAL.fur, 0, 0.3, -0.02);
  hatBand.rotation.x = Math.PI / 2; headG.add(hatBand);
  for (const s of [-1, 1]) {
    const flap = box(0.16, 0.66, 0.56, PAL.navy, 0.54 * s, -0.05, 0);
    headG.add(flap);
    const flapFur = box(0.1, 0.6, 0.5, PAL.fur, 0.6 * s, -0.05, 0);
    headG.add(flapFur);
  }
  const pom = ball(0.2, PAL.fur, 0, 1.02, -0.02);
  headG.add(pom);
  // Goggles resting on the hat band: strap + amber lenses.
  const strap = mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 24), PAL.leather, 0, 0.44, -0.02);
  strap.rotation.x = Math.PI / 2 - 0.22; headG.add(strap);
  for (const s of [-1, 1]) {
    const rim = mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 18), PAL.leather, 0.22 * s, 0.52, 0.52);
    rim.rotation.x = -0.35; headG.add(rim);
    const lens = ball(0.15, std(0xffa64d, 0.18, { metalness: 0.35, emissive: 0x5a2c08 }),
      0.22 * s, 0.52, 0.52);
    lens.scale.set(1, 1, 0.45); lens.rotation.x = -0.35; headG.add(lens);
  }

  // Scarf: double wrap, knot, two-segment fluttering tail.
  const scarfMat = std(0xffd98a, 0.92);
  const wrap1 = mesh(new THREE.TorusGeometry(0.46, 0.2, 10, 24), scarfMat, 0, 3.52, 0.02);
  wrap1.rotation.x = Math.PI / 2; body.add(wrap1);
  const wrap2 = mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 24), std(0xf2c264, 0.92), 0, 3.66, 0.02);
  wrap2.rotation.x = Math.PI / 2; body.add(wrap2);
  const knot = ball(0.2, scarfMat, 0.34, 3.5, 0.38);
  body.add(knot);
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.3, 3.52, -0.42);
  const tailA = box(0.42, 1.05, 0.1, scarfMat, 0, -0.5, 0);
  scarfTail.add(tailA);
  // Woven red stripes across the tail so the flutter catches the eye.
  for (let i = 0; i < 3; i++) {
    const stripe = box(0.44, 0.13, 0.11, std(0xc23b2e, 0.92), 0, -0.28 - i * 0.3, 0);
    stripe.castShadow = false; scarfTail.add(stripe);
  }
  const tailB = new THREE.Group();
  tailB.position.y = -1.02;
  tailB.add(box(0.4, 0.88, 0.09, std(0xf2c264, 0.92), 0, -0.42, 0));
  for (let i = 0; i < 2; i++) {
    const stripe = box(0.42, 0.12, 0.1, std(0xc23b2e, 0.92), 0, -0.3 - i * 0.34, 0);
    stripe.castShadow = false; tailB.add(stripe);
  }
  for (let i = 0; i < 5; i++) {
    tailB.add(box(0.055, 0.34, 0.045, scarfMat, -0.16 + i * 0.08, -1.02, 0));
  }
  scarfTail.add(tailB);
  body.add(scarfTail);

  // Mail satchel on the left hip, diagonal strap, letters poking out.
  const satchel = new THREE.Group();
  satchel.position.set(-0.82, 1.95, 0.18);
  satchel.rotation.z = 0.08;
  satchel.add(box(0.95, 0.85, 0.42, std(0x7a5230, 0.88), 0, 0, 0));
  satchel.add(box(1.0, 0.4, 0.47, coatDk, 0, 0.36, 0));
  const clasp = ball(0.09, PAL.gold, 0, 0.18, 0.26); satchel.add(clasp);
  // Enamel post emblem on the flap.
  const emblem = ball(0.17, basic(0x2c5a8c), 0.3, 0.34, 0.26);
  emblem.scale.set(1, 1, 0.35); emblem.castShadow = false; satchel.add(emblem);
  const emblemDot = ball(0.07, PAL.cream, 0.3, 0.34, 0.3);
  emblemDot.scale.set(1, 1, 0.4); emblemDot.castShadow = false; satchel.add(emblemDot);
  const letter = box(0.66, 0.5, 0.05, PAL.cream, -0.1, 0.62, -0.05);
  letter.rotation.z = 0.18; satchel.add(letter);
  const stamp = box(0.18, 0.22, 0.06, basic(0xc23b2e), 0.08, 0.72, -0.05);
  stamp.rotation.z = 0.18; satchel.add(stamp);
  const letter2 = box(0.55, 0.42, 0.05, PAL.cream, 0.22, 0.56, 0.08);
  letter2.rotation.z = -0.24; satchel.add(letter2);
  body.add(satchel);
  const diagStrap = box(0.17, 2.5, 0.07, PAL.leather, -0.08, 2.85, 0.52);
  diagStrap.rotation.z = 0.62; body.add(diagStrap);
  // Parcel backpack.
  const pack = box(0.95, 1.05, 0.55, std(0xb98a56, 0.9), 0, 2.8, -0.72);
  body.add(pack);
  body.add(box(0.98, 0.14, 0.58, coatDk, 0, 2.8, -0.72));
  body.add(box(0.14, 1.08, 0.58, coatDk, 0, 2.8, -0.72));
  const packLabel = box(0.5, 0.34, 0.04, PAL.cream, 0, 2.95, -1.02);
  body.add(packLabel);

  // Hip lantern with warm glow (right side, swings as she moves).
  const lantern = new THREE.Group();
  lantern.position.set(0.95, 2.0, 0.34);
  lantern.add(box(0.34, 0.08, 0.34, PAL.leather, 0, 0.26, 0));
  lantern.add(box(0.38, 0.08, 0.38, PAL.leather, 0, -0.3, 0));
  const lampGlass = mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.44, 10),
    basic(0xffc46b), 0, -0.02, 0);
  lampGlass.castShadow = false; lantern.add(lampGlass);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    lantern.add(box(0.05, 0.56, 0.05, PAL.leather, Math.cos(a) * 0.19, -0.02, Math.sin(a) * 0.19));
  }
  const handle = mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 14, Math.PI), PAL.leather, 0, 0.3, 0);
  lantern.add(handle);
  const lampHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDiscTexture('rgba(255,200,110,0.85)', 'rgba(255,200,110,0)'),
    transparent: true, opacity: 0.75, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  lampHalo.scale.setScalar(2.4); lantern.add(lampHalo);
  const lampLight = new THREE.PointLight(0xffbe6e, 12, 30, 1.9);
  lantern.add(lampLight);
  body.add(lantern);

  // Arms and legs (articulated).
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const arm = buildArm(coat, PAL.navy, s);
    arm.shoulder.position.set(0.72 * s, 3.18, 0);
    arm.shoulder.rotation.z = 0.16 * s;
    body.add(arm.shoulder); arms.push(arm);
    const leg = buildLeg(pants, s);
    leg.hip.position.set(0.3 * s, 1.95, 0);
    body.add(leg.hip); legs.push(leg);
  }

  // ---- Snowmobile ----
  const sled = new THREE.Group();
  const sledRed = std(0xd94f30, 0.34, { metalness: 0.32 });
  const sledDark = std(0x22242e, 0.6);
  const hull = box(1.55, 0.72, 3.9, sledRed, 0, 0.78, 0);
  sled.add(hull);
  const cowl = ball(0.85, sledRed, 0, 1.0, 1.55);
  cowl.scale.set(0.92, 0.72, 1.5); sled.add(cowl);
  const nose = mesh(new THREE.ConeGeometry(0.8, 1.8, 4), sledRed, 0, 0.82, 2.65);
  nose.rotation.x = Math.PI / 2; nose.rotation.y = Math.PI / 4; sled.add(nose);
  sled.add(box(1.6, 0.18, 2.4, basic(0xffe9b8), 0, 1.06, 0.55));
  const seat = box(1.05, 0.42, 2.1, std(0x2c2f3a, 0.85), 0, 1.34, -0.8);
  sled.add(seat);
  const seatBack = box(1.05, 0.85, 0.3, std(0x2c2f3a, 0.85), 0, 1.75, -1.85);
  seatBack.rotation.x = -0.16; sled.add(seatBack);
  sled.add(box(1.3, 0.14, 0.9, sledDark, 0, 1.2, -2.35));
  const mailBox = box(1.05, 0.8, 0.8, std(0xb98a56, 0.9), 0, 1.68, -2.35);
  sled.add(mailBox);
  sled.add(box(1.08, 0.13, 0.83, coatDk, 0, 1.68, -2.35));
  const shield = mesh(new THREE.PlaneGeometry(1.5, 1.15),
    std(0xbfe6ff, 0.14, { transparent: true, opacity: 0.45, metalness: 0.2, side: THREE.DoubleSide }),
    0, 1.95, 1.55);
  shield.rotation.x = -0.48; sled.add(shield);
  const column = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8), sledDark, 0, 1.65, 1.18);
  column.rotation.x = 0.35; sled.add(column);
  const bars = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 8), sledDark, 0, 2.1, 1.0);
  bars.rotation.z = Math.PI / 2; sled.add(bars);
  for (const s of [-1, 1]) {
    const grip = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.46, 8), sledDark, 0.78 * s, 2.1, 1.0);
    grip.rotation.z = Math.PI / 2; sled.add(grip);
    const mirror = ball(0.14, sledDark, 0.72 * s, 2.45, 1.05);
    mirror.scale.set(1.2, 0.8, 0.4); sled.add(mirror);
    const stalk = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 6), sledDark, 0.7 * s, 2.28, 1.02);
    stalk.rotation.z = -0.3 * s; sled.add(stalk);
    const ski = box(0.28, 0.1, 2.4, sledDark, 0.7 * s, 0.16, 1.8);
    sled.add(ski);
    const tip = box(0.28, 0.1, 0.75, sledRed, 0.7 * s, 0.36, 3.15);
    tip.rotation.x = -0.65; sled.add(tip);
    const strut = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), sledDark, 0.64 * s, 0.58, 1.85);
    strut.rotation.z = s * 0.25; sled.add(strut);
    const board = box(0.5, 0.09, 1.7, sledDark, 0.82 * s, 0.52, -0.35);
    sled.add(board);
  }
  sled.add(box(0.95, 0.62, 2.3, sledDark, 0, 0.42, -1.15));
  for (let i = 0; i < 7; i++) {
    sled.add(box(1.02, 0.14, 0.2, std(0x3a3e52, 0.7), 0, 0.16, -2.05 + i * 0.32));
  }
  const flapRear = box(1.1, 0.75, 0.12, sledDark, 0, 0.62, -2.45);
  flapRear.rotation.x = 0.25; sled.add(flapRear);
  const exhaust = mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.7, 8),
    std(0x8a8f9e, 0.4, { metalness: 0.7 }), 0.55, 0.72, -2.3);
  exhaust.rotation.x = Math.PI / 2 - 0.2; sled.add(exhaust);
  const lampDot = ball(0.21, basic(0xfff2c0), 0, 1.08, 3.1);
  lampDot.castShadow = false; sled.add(lampDot);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDiscTexture('rgba(255,226,160,0.9)', 'rgba(255,226,160,0)'),
    transparent: true, opacity: 0.85, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(2.8); halo.position.copy(lampDot.position); sled.add(halo);
  const headlamp = new THREE.PointLight(0xffe2a8, 42, 60, 1.8);
  headlamp.position.set(0, 1.25, 3.5); sled.add(headlamp);
  const cone = mesh(new THREE.ConeGeometry(3.6, 18, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe2a8, transparent: true, opacity: 0.055,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }), 0, 0.85, 11.8);
  cone.rotation.x = -Math.PI / 2 - 0.06;
  cone.renderOrder = 4; cone.castShadow = false;
  sled.add(cone);
  sled.visible = false; g.add(sled);

  // ---- Glider wing with hang frame and control bar ----
  const wing = new THREE.Group();
  const wingMat = std(0xffffff, 0.55, {
    map: wingTexture(), side: THREE.DoubleSide, emissive: 0x7a3418, emissiveIntensity: 0.55,
  });
  wing.add(wingPanel(1, wingMat), wingPanel(-1, wingMat));
  const keel = mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.0, 8), PAL.leather, 0, -0.14, -0.4);
  keel.rotation.x = Math.PI / 2; wing.add(keel);
  const strutMat = std(0x33364a, 0.45, { metalness: 0.55 });
  for (const s of [-1, 1]) {
    const strut = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 6), strutMat, 1.35 * s, -0.85, -0.2);
    strut.rotation.z = s * 1.02; wing.add(strut);
    const downTube = mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 6), strutMat, 1.05 * s, -1.25, 0.55);
    downTube.rotation.z = s * 0.42; downTube.rotation.x = 0.18; wing.add(downTube);
    const tipLight = ball(0.14, basic(s > 0 ? 0xff5a4a : 0x4aff8a), 7.35 * s, 0.85, -2.0);
    tipLight.castShadow = false; wing.add(tipLight);
  }
  const controlBar = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), strutMat, 0, -2.25, 0.78);
  controlBar.rotation.z = Math.PI / 2; wing.add(controlBar);
  for (const s of [-1, 1]) {
    const grip = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), PAL.leather, 1.05 * s, -2.25, 0.78);
    grip.rotation.z = Math.PI / 2; wing.add(grip);
    // Hang straps from wing centre down to the harness.
    const strapM = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), PAL.leather, 0.3 * s, -1.1, 0.1);
    strapM.rotation.z = s * 0.16; wing.add(strapM);
  }
  wing.position.y = 5.6; wing.visible = false; g.add(wing);

  scene.add(g);
  return { group: g, body, head: headG, legs, arms, scarfTail, tailB, lantern, sled, wing };
}

// Smooth, camera-relative movement: WASD is read against the camera
// (W = screen forward, A/D = strafe, S = back toward the camera) and
// the courier smoothly turns to face where she is going, so rotating
// the view while holding a key bends her path with it. On foot she
// turns fast and runs in the input direction; the snowmobile steers
// like a vehicle (turn radius grows with speed, throttle builds as
// the nose lines up with the desired direction); the wing banks
// toward the view-guided direction and keeps its airflow. Velocity
// accelerates toward the target and coasts out when released, steep
// slopes resist climbing and slide her downhill, and jumps use a
// rise/fall gravity curve with landing squash. Passing camYaw=null
// keeps the legacy heading-relative steering (headless tests).
// state carries velX/velZ, turnVel, vy, grounded, landTimer, airTime.
export function moveCourier(state, input, dt, speedScale = 1, camYaw = null) {
  const mode = MODES[state.mode];
  if (state.velX === undefined) { state.velX = 0; state.velZ = 0; state.turnVel = 0; }
  let wantX = 0, wantZ = 0, hasInput = false;

  if (camYaw !== null && camYaw !== undefined) {
    const dir = cameraRelativeDir(input, camYaw);
    hasInput = dir.mag > 0;
    if (hasInput) {
      const desired = Math.atan2(dir.x, dir.z); // heading convention
      const diff = wrapAngle(desired - state.heading);
      // Max turn rate per mode; the sled's radius grows with speed.
      let maxTurn = mode.turn;
      if (state.mode === 'snowmobile') {
        const v = Math.hypot(state.velX, state.velZ);
        maxTurn = mode.turn * (14 / (14 + v * 0.55)) + 0.55;
      }
      // Critically-damped-ish approach: quick to face the move
      // direction, easing in as she lines up, never snapping.
      const targetTurn = THREE.MathUtils.clamp(diff * 9, -maxTurn, maxTurn);
      state.turnVel += (targetTurn - state.turnVel) * (1 - Math.exp(-dt * 11));
      state.heading = wrapAngle(state.heading + state.turnVel * dt);
      const top = mode.speed * (input.hurry ? 1.5 : 1) * speedScale * dir.mag;
      if (state.mode === 'walk') {
        // Run straight in the input direction while the body turns.
        wantX = dir.x * top; wantZ = dir.z * top;
      } else {
        // Vehicle / wing: thrust along the nose, scaled by how well
        // it lines up with where the player is pointing the view.
        const align = Math.max(0, Math.cos(diff));
        const thrust = state.mode === 'glide'
          ? Math.max(17, top * (0.45 + 0.55 * align))
          : top * align * align;
        wantX = Math.sin(state.heading) * thrust;
        wantZ = Math.cos(state.heading) * thrust;
      }
    } else {
      state.turnVel *= Math.exp(-dt * 9);
      if (state.mode === 'glide') { // wing needs airflow even hands-off
        wantX = Math.sin(state.heading) * 17;
        wantZ = Math.cos(state.heading) * 17;
      }
    }
  } else {
    // Legacy heading-relative steering (A/D turn, W along heading).
    const turnInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const turnRate = (state.mode === 'walk' ? 2.7 : mode.turn)
      * (state.mode === 'snowmobile'
        ? 0.55 + 0.45 * Math.min(1, Math.abs(state.speed) / 26) : 1);
    const targetTurn = turnInput * turnRate;
    state.turnVel += (targetTurn - state.turnVel)
      * (1 - Math.exp(-dt * (turnInput ? 7 : 9)));
    state.heading += state.turnVel * dt;
    const throttle = (input.forward ? 1 : 0) - (input.back ? 0.42 : 0);
    hasInput = throttle !== 0;
    let targetSpeed = throttle * mode.speed * (input.hurry ? 1.5 : 1) * speedScale;
    if (state.mode === 'glide') targetSpeed = Math.max(targetSpeed, 17);
    wantX = Math.sin(state.heading) * targetSpeed;
    wantZ = Math.cos(state.heading) * targetSpeed;
  }
  const dirX = Math.sin(state.heading), dirZ = Math.cos(state.heading);
  const dvx = wantX - state.velX, dvz = wantZ - state.velZ;
  const dv = Math.hypot(dvx, dvz);
  const rate = (hasInput ? mode.accel : mode.coast) * (state.grounded === false && state.mode !== 'glide' ? 0.35 : 1);
  if (dv > 1e-4) {
    const step = Math.min(dv, rate * dt);
    state.velX += (dvx / dv) * step;
    state.velZ += (dvz / dv) * step;
  }

  // --- Slope feel: steep ground resists climbing, slides her downhill. ---
  const groundHere = groundHeight(state.pos.x, state.pos.z);
  if (state.mode !== 'glide' && state.pos.y <= groundHere + 0.6) {
    const e = 2.2;
    const gx = (groundHeight(state.pos.x + e, state.pos.z) - groundHeight(state.pos.x - e, state.pos.z)) / (2 * e);
    const gz = (groundHeight(state.pos.x, state.pos.z + e) - groundHeight(state.pos.x, state.pos.z - e)) / (2 * e);
    const slope = Math.hypot(gx, gz);
    if (slope > 0.85) { // ~40 degrees: gravity wins over boots and tracks
      const slide = (slope - 0.85) * 34 * dt;
      state.velX -= (gx / slope) * slide;
      state.velZ -= (gz / slope) * slide;
    }
  }

  // --- Integrate, with a step-up limit so cliffs act as walls. ---
  const nextX = THREE.MathUtils.clamp(state.pos.x + state.velX * dt, -432, 432);
  const nextZ = THREE.MathUtils.clamp(state.pos.z + state.velZ * dt, -432, 432);
  const nextGround = groundHeight(nextX, nextZ);
  const airborne = state.pos.y > groundHere + 1.2;
  if (state.mode !== 'glide' && !airborne && nextGround - state.pos.y > 3.4) {
    // Too steep to climb: slide along the face instead of entering it.
    const tryX = groundHeight(nextX, state.pos.z);
    const tryZ = groundHeight(state.pos.x, nextZ);
    if (tryX - state.pos.y <= 3.4) state.pos.x = nextX;
    else if (tryZ - state.pos.y <= 3.4) state.pos.z = nextZ;
    else { state.velX *= 0.4; state.velZ *= 0.4; }
  } else {
    state.pos.x = nextX;
    state.pos.z = nextZ;
  }
  const ground = groundHeight(state.pos.x, state.pos.z);
  state.speed = state.velX * dirX + state.velZ * dirZ; // signed, for animation

  // --- Vertical: glide lift/sink easing, jump curve, landing squash. ---
  state.landTimer = Math.max(0, (state.landTimer || 0) - dt);
  if (state.mode === 'glide') {
    const targetVy = input.jump ? 8.5 : -3.4;
    state.vy += (targetVy - state.vy) * (1 - Math.exp(-dt * 2.2));
    state.pos.y += state.vy * dt;
    const floor = ground + 2.1;
    if (state.pos.y < floor) { // ground-effect skim: ease up, no snap
      state.pos.y += Math.min(floor - state.pos.y, dt * 10);
      if (state.pos.y < ground + 0.25) state.pos.y = ground + 0.25;
      if (state.vy < 0) state.vy *= 0.4;
    }
    if (state.pos.y > ground + 135) { state.pos.y = ground + 135; state.vy = Math.min(state.vy, 0); }
    state.grounded = false;
  } else {
    const wasGrounded = state.grounded;
    if (input.jump && state.pos.y <= ground + 0.08 && state.vy <= 0.5) {
      state.vy = state.mode === 'snowmobile' ? 7.5 : 10.5;
      state.grounded = false;
    }
    if (state.pos.y > ground + 0.02 || state.vy > 0) {
      // Floatier rise, snappier fall: the classic jump curve.
      state.vy -= (state.vy > 0 ? 27 : 44) * dt;
      state.pos.y += state.vy * dt;
      state.airTime = (state.airTime || 0) + dt;
    }
    if (state.pos.y <= ground) {
      if (!wasGrounded && state.vy < -6) state.landTimer = 0.28; // squash cue
      state.pos.y = ground;
      state.vy = 0;
      state.grounded = true;
      state.airTime = 0;
    } else {
      state.grounded = state.pos.y <= ground + 0.08;
      if (state.grounded) { state.pos.y = ground; state.vy = Math.max(state.vy, 0); }
    }
  }
  return state;
}
