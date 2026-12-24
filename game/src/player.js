// The courier: a red-coated post carrier who walks, rides a snowmobile
// and glides on a striped wing, switching with the 1 / 2 / 3 keys.
// Modelled with a belted coat, fur-trimmed hat, fluttering scarf, mail
// satchel, a detailed sled (seat, handlebars, track, skis, headlamp cone)
// and a curved two-panel wing with struts.
import * as THREE from 'three';
import { groundHeight } from './terrain.js';
import { softDiscTexture } from './sky.js';

export const MODES = {
  walk:       { label: 'On foot · 步行',        speed: 15, turn: 2.6 },
  snowmobile: { label: 'Snowmobile · 雪地摩托', speed: 46, turn: 1.7 },
  glide:      { label: 'Gliding · 滑翔翼',      speed: 40, turn: 1.35 },
};

function wingTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  const stripes = ['#c23b2e', '#e85d3d', '#ff8a4a', '#ffb347', '#fff1d6'];
  stripes.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect((i / stripes.length) * 512, 0, 512 / stripes.length + 1, 256);
  });
  ctx.fillStyle = 'rgba(255,241,214,0.9)';
  ctx.fillRect(0, 104, 512, 48); // pale centre band along the chord
  ctx.strokeStyle = 'rgba(90,40,20,0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 256); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Curved wing panel: a shaped plane swept back with camber.
function wingPanel(side, mat) {
  const geo = new THREE.PlaneGeometry(6.0, 2.7, 12, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);           // -2.7..2.7 along span
    const y = pos.getY(i);           // chord
    const t = (x + 3.0) / 6.0;       // 0 root .. 1 tip (before mirroring)
    pos.setZ(i, Math.sin((y / 2.7 + 0.5) * Math.PI) * 0.4 - t * t * 0.55);
    pos.setY(i, y * (1 - t * 0.38) - t * t * 1.15); // taper + sweep back
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;      // lay the panel flat, chord fore-aft
  mesh.castShadow = true;
  const holder = new THREE.Group();
  holder.add(mesh);
  holder.rotation.z = side * 0.13;     // dihedral
  holder.position.x = side * 3.02;
  if (side < 0) holder.scale.x = -1;
  return holder;
}

export function buildCourier(scene) {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.78 });
  const coatDk = new THREE.MeshStandardMaterial({ color: 0x9e2c22, roughness: 0.85 });
  const fur = new THREE.MeshStandardMaterial({ color: 0xf6ead8, roughness: 1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2c49b, roughness: 0.62 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x2e4a7a, roughness: 0.9 });

  // Belted coat with a flared skirt and fur hem.
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.55, 18), coat);
  skirt.position.y = 0.92; skirt.castShadow = true; g.add(skirt);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.14, 8, 22), fur);
  hem.position.y = 0.22; hem.rotation.x = Math.PI / 2; g.add(hem);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.64, 1.05, 6, 16), coat);
  body.position.y = 2.0; body.castShadow = true; g.add(body);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.13, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.9 }));
  belt.position.y = 1.68; belt.rotation.x = Math.PI / 2; g.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  buckle.position.set(0, 1.68, 0.66); g.add(buckle);
  // Coat buttons.
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe9b8 }));
    b.position.set(0, 2.45 - i * 0.34, 0.64 - i * 0.03);
    g.add(b);
  }

  // Head, hair, fur-trimmed hat with ear flaps and pom.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 22, 18), skin);
  head.position.y = 3.12; head.castShadow = true; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 14, 0, Math.PI * 2, 0, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.95 }));
  hair.position.set(0, 3.16, -0.05); g.add(hair);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf2a18a }));
    cheek.position.set(0.3 * side, 3.02, 0.4); cheek.scale.z = 0.4; g.add(cheek);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.5), navy);
    flap.position.set(0.5 * side, 3.08, 0); g.add(flap);
  }
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.52, 18), navy);
  hat.position.y = 3.58; hat.castShadow = true; g.add(hat);
  const hatTrim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 8, 22), fur);
  hatTrim.position.y = 3.36; hatTrim.rotation.x = Math.PI / 2; g.add(hatTrim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), fur);
  pom.position.y = 3.95; g.add(pom);

  // Scarf with a fluttering tail.
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.9 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.19, 8, 22), scarfMat);
  scarf.position.y = 2.72; scarf.rotation.x = Math.PI / 2; g.add(scarf);
  const scarfTail = new THREE.Group();
  const tailCloth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 0.09), scarfMat);
  tailCloth.position.y = -0.6; scarfTail.add(tailCloth);
  for (let i = 0; i < 4; i++) {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.05), scarfMat);
    fringe.position.set(-0.14 + i * 0.09, -1.35, 0);
    scarfTail.add(fringe);
  }
  scarfTail.position.set(0.28, 2.66, -0.5);
  scarfTail.rotation.x = 0.4;
  g.add(scarfTail);

  // Mail satchel with flap, strap and a glowing letter poking out.
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.88 }));
  satchel.position.set(0, 1.72, -0.74); satchel.castShadow = true; g.add(satchel);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.42, 0.54), coatDk);
  flap.position.set(0, 2.08, -0.74); g.add(flap);
  const letter = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.52, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xfff6dd }));
  letter.position.set(-0.12, 2.34, -0.78); letter.rotation.z = 0.16; g.add(letter);
  const stamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.07), redStampMat());
  stamp.position.set(0.08, 2.44, -0.78); stamp.rotation.z = 0.16; g.add(stamp);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.09, 6, 24),
    new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.9 }));
  strap.position.y = 2.25; strap.rotation.set(0.5, 0.35, 0.9); strap.scale.set(1, 1.25, 1);
  g.add(strap);

  // Arms with mittens, legs with boots.
  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.75, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c3550, roughness: 0.9 }));
    thigh.position.y = -0.45; thigh.castShadow = true; leg.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.85 }));
    boot.position.set(0, -0.98, 0.14); leg.add(boot);
    const bootTrim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 6, 14), fur);
    bootTrim.position.y = -0.82; bootTrim.rotation.x = Math.PI / 2; leg.add(bootTrim);
    leg.position.set(0.3 * side, 1.05, 0);
    g.add(leg); legs.push(leg);
    const arm = new THREE.Group();
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.8, 4, 10), coat);
    sleeve.position.y = -0.45; sleeve.castShadow = true; arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.09, 6, 14), fur);
    cuff.position.y = -0.88; cuff.rotation.x = Math.PI / 2; arm.add(cuff);
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), navy);
    mitten.position.y = -1.08; arm.add(mitten);
    arm.position.set(0.74 * side, 2.42, 0);
    arm.rotation.z = 0.32 * side;
    g.add(arm); arms.push(arm);
  }

  // ---- Snowmobile: sculpted body, seat, bars, track, skis, lamp cone. ----
  const sled = new THREE.Group();
  const sledRed = new THREE.MeshStandardMaterial({
    color: 0xd94f30, roughness: 0.38, metalness: 0.3,
  });
  const sledDark = new THREE.MeshStandardMaterial({ color: 0x22242e, roughness: 0.6 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 3.9), sledRed);
  hull.position.y = 0.78; hull.castShadow = true; sled.add(hull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.7, 4), sledRed);
  nose.position.set(0, 0.82, 2.6); nose.rotation.x = Math.PI / 2;
  nose.rotation.y = Math.PI / 4; nose.scale.y = 1; nose.castShadow = true; sled.add(nose);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 2.6),
    new THREE.MeshBasicMaterial({ color: 0xffe9b8 }));
  stripe.position.set(0, 1.02, 0.7); sled.add(stripe);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x2c2f3a, roughness: 0.85 }));
  seat.position.set(0, 1.32, -0.75); seat.castShadow = true; sled.add(seat);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.9), sledDark);
  rack.position.set(0, 1.18, -2.05); sled.add(rack);
  const mailBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.8, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xb98a56, roughness: 0.9 }));
  mailBox.position.set(0, 1.66, -2.05); mailBox.castShadow = true; sled.add(mailBox);
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.05),
    new THREE.MeshStandardMaterial({
      color: 0xbfe6ff, transparent: true, opacity: 0.5,
      roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide,
    }));
  shield.position.set(0, 1.78, 1.5); shield.rotation.x = -0.45; sled.add(shield);
  // Handlebars with grips.
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8), sledDark);
  column.position.set(0, 1.55, 1.15); column.rotation.x = 0.35; sled.add(column);
  const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 8), sledDark);
  bars.rotation.z = Math.PI / 2; bars.position.set(0, 1.98, 0.98); sled.add(bars);
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 8), sledDark);
    grip.rotation.z = Math.PI / 2; grip.position.set(0.72 * side, 1.98, 0.98); sled.add(grip);
  }
  // Track with tread bars and rear flap.
  const track = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 2.3), sledDark);
  track.position.set(0, 0.42, -1.15); sled.add(track);
  for (let i = 0; i < 7; i++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x3a3e52, roughness: 0.7 }));
    tread.position.set(0, 0.16, -2.05 + i * 0.32);
    sled.add(tread);
  }
  const flapRear = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.12), sledDark);
  flapRear.position.set(0, 0.62, -2.42); flapRear.rotation.x = 0.25; sled.add(flapRear);
  // Skis with upturned tips and struts.
  for (const side of [-1, 1]) {
    const ski = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 2.3), sledDark);
    ski.position.set(0.68 * side, 0.16, 1.75); ski.castShadow = true; sled.add(ski);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.7), sledRed);
    tip.position.set(0.68 * side, 0.34, 3.05); tip.rotation.x = -0.65; sled.add(tip);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), sledDark);
    strut.position.set(0.62 * side, 0.55, 1.8); strut.rotation.z = side * 0.25; sled.add(strut);
  }
  // Headlamp: bulb, halo, light pool and volumetric-ish cone.
  const lampDot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
  lampDot.position.set(0, 1.05, 3.05); sled.add(lampDot);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDiscTexture('rgba(255,226,160,0.9)', 'rgba(255,226,160,0)'),
    transparent: true, opacity: 0.85, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(2.6); halo.position.copy(lampDot.position); sled.add(halo);
  const headlamp = new THREE.PointLight(0xffe2a8, 380, 78, 1.8);
  headlamp.position.set(0, 1.2, 3.4); sled.add(headlamp);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 17, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe2a8, transparent: true, opacity: 0.10,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
  cone.rotation.x = -Math.PI / 2 - 0.06;
  cone.position.set(0, 0.85, 11.2);
  cone.renderOrder = 4;
  sled.add(cone);
  sled.visible = false; g.add(sled);

  // ---- Glider wing: curved striped panels, keel and struts. ----
  const wing = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTexture(), roughness: 0.55, side: THREE.DoubleSide,
    emissive: 0x2a1006,
  });
  wing.add(wingPanel(1, wingMat), wingPanel(-1, wingMat));
  const keel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.85 }));
  keel.rotation.x = Math.PI / 2; keel.position.set(0, -0.12, -0.35); wing.add(keel);
  const strutMat = new THREE.MeshStandardMaterial({
    color: 0x33364a, roughness: 0.45, metalness: 0.55,
  });
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), strutMat);
    strut.position.set(1.15 * side, -0.75, -0.2);
    strut.rotation.z = side * 1.05;
    wing.add(strut);
    const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshBasicMaterial({ color: side > 0 ? 0xff5a4a : 0x4aff8a }));
    tipLight.position.set(5.95 * side, 0.72, -1.6);
    wing.add(tipLight);
  }
  wing.position.y = 4.35; wing.visible = false; g.add(wing);

  scene.add(g);
  return { group: g, legs, arms, scarfTail, sled, wing };
}

function redStampMat() {
  return new THREE.MeshBasicMaterial({ color: 0xc23b2e });
}

// Advance the courier one frame. Returns the new state for the HUD.
export function moveCourier(state, input, dt) {
  const mode = MODES[state.mode];
  if (input.left) state.heading += mode.turn * dt;
  if (input.right) state.heading -= mode.turn * dt;
  const throttle = (input.forward ? 1 : 0) - (input.back ? 0.45 : 0);
  const target = throttle * mode.speed * (input.hurry ? 1.55 : 1);
  state.speed += (target - state.speed) * Math.min(1, dt * (state.mode === 'glide' ? 0.9 : 2.4));
  if (state.mode === 'glide' && state.speed < 16) state.speed = 16; // wing keeps flying
  const vx = Math.sin(state.heading) * state.speed;
  const vz = Math.cos(state.heading) * state.speed;
  state.pos.x = THREE.MathUtils.clamp(state.pos.x + vx * dt, -430, 430);
  state.pos.z = THREE.MathUtils.clamp(state.pos.z + vz * dt, -430, 430);
  const ground = groundHeight(state.pos.x, state.pos.z);
  if (state.mode === 'glide') {
    const climb = input.jump ? 9 : 0;
    state.pos.y += (climb - 3.2) * dt;
    if (state.pos.y < ground + 2.2) state.pos.y = ground + 2.2;
    if (state.pos.y > ground + 130) state.pos.y = ground + 130;
  } else {
    if (input.jump && state.pos.y <= ground + 0.05) state.vy = 8.5;
    state.vy -= 26 * dt;
    state.pos.y += state.vy * dt;
    if (state.pos.y < ground) { state.pos.y = ground; state.vy = 0; }
  }
  return state;
}
