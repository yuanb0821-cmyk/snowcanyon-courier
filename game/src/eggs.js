// Hidden easter eggs scattered off the delivery route: discoverable by
// exploring, each with a proximity whisper, a found banner and a place
// in the HUD collection counter. Pure hunt logic (EggHunt) is separate
// from the meshes so it can be headless-tested.
import * as THREE from 'three';
import { groundHeight } from './terrain.js';

export const EGGS = [
  { id: 'snowmen', name: '雪人家族', en: 'Snowman Family', x: 208, z: 262,
    found: '村外空地上，一家三口雪人正对着极光许愿。',
    near: '附近有胡萝卜和围巾的味道…' },
  { id: 'whale', name: '冰下鲸影', en: 'Whale Under the Ice', x: -224, z: 76,
    found: '冰层下缓缓游过一个巨大的影子，它眨了眨眼。',
    near: '冰面下好像有什么在动…' },
  { id: 'cat', name: '缆车小猫', en: 'Cable-Car Cat', x: 210, z: -60, moving: true,
    found: '缆车顶上趴着一只橘猫，它是这条线的常客。',
    near: '头顶传来轻轻的呼噜声…' },
  { id: 'morse', name: '灯塔摩斯信号', en: 'Lighthouse Morse', x: -226, z: -266,
    found: '小灯一闪一闪：·−· −−− ···− · ，是「LOVE」。',
    near: '有节奏的闪光在雪地里跳动…' },
  { id: 'deck', name: '极光观景台', en: 'Aurora Lookout', x: -28, z: -288,
    found: '无名旅人搭的木台，望远镜还朝着极光的方向。',
    near: '山脊上有一点暖黄色的灯光…' },
];
export const EGG_FIND_RADIUS = 30;
export const EGG_NEAR_RADIUS = 95;

export class EggHunt {
  constructor() {
    this.found = new Set();
    this.whisped = new Set();
  }
  get count() { return this.found.size; }
  get total() { return EGGS.length; }
  get complete() { return this.found.size === EGGS.length; }
  label() {
    return this.complete
      ? `🥚 彩蛋 ${this.count}/${this.total} · 全部找到！`
      : `🥚 彩蛋 ${this.count}/${this.total}`;
  }
  // positions: optional {id:{x,z}} overrides for moving eggs (the cat).
  // Returns [{type:'found'|'near', egg}] events for this frame.
  update(pos, positions = {}) {
    const events = [];
    for (const egg of EGGS) {
      if (this.found.has(egg.id)) continue;
      const p = positions[egg.id] || egg;
      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d <= EGG_FIND_RADIUS) {
        this.found.add(egg.id);
        events.push({ type: 'found', egg, count: this.count, total: this.total });
      } else if (d <= EGG_NEAR_RADIUS && !this.whisped.has(egg.id)) {
        this.whisped.add(egg.id);
        events.push({ type: 'near', egg });
      }
    }
    return events;
  }
}

// ---------------------------------------------------------------- meshes
const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts });

function snowman(scale, scarfColor) {
  const g = new THREE.Group();
  const snow = mat(0xf4f7ff, { roughness: 0.55 });
  const base = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 14), snow);
  base.position.y = 1.15; base.scale.y = 0.85;
  const mid = new THREE.Mesh(new THREE.SphereGeometry(1.02, 18, 14), snow);
  mid.position.y = 2.75;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 14), snow);
  head.position.y = 4.05;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 10),
    mat(0xe8730c));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, 4.02, 0.85);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.17, 10, 22),
    mat(scarfColor));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 3.55;
  const eyeGeo = new THREE.SphereGeometry(0.075, 8, 8);
  const eyeMat = mat(0x1c2030);
  const e1 = new THREE.Mesh(eyeGeo, eyeMat); e1.position.set(-0.24, 4.22, 0.6);
  const e2 = e1.clone(); e2.position.x = 0.24;
  const armGeo = new THREE.CylinderGeometry(0.05, 0.09, 1.7, 6);
  const armMat = mat(0x5a4230);
  const a1 = new THREE.Mesh(armGeo, armMat);
  a1.position.set(-1.25, 3.1, 0); a1.rotation.z = 0.95;
  const a2 = a1.clone(); a2.position.x = 1.25; a2.rotation.z = -2.25; // waving
  g.add(base, mid, head, nose, scarf, e1, e2, a1, a2);
  g.scale.setScalar(scale);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildSnowmen(scene) {
  const egg = EGGS[0];
  const g = new THREE.Group();
  const dad = snowman(1.25, 0xc23b2e); dad.position.set(0, 0, 0);
  const mum = snowman(1.05, 0x2e6da4); mum.position.set(4.6, 0, 1.6);
  mum.rotation.y = -0.5;
  const kid = snowman(0.62, 0xf2b134); kid.position.set(2.2, 0, 4.4);
  kid.rotation.y = 0.4;
  // A tiny lantern between them so the family glows at dusk.
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc46b }));
  lamp.position.set(2.3, 0.55, 1.8);
  g.add(dad, mum, kid, lamp);
  g.position.set(egg.x, groundHeight(egg.x, egg.z), egg.z);
  g.rotation.y = -0.7;
  scene.add(g);
  return { group: g, lamp };
}

function buildWhale(scene) {
  const egg = EGGS[1];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({
    color: 0x16324e, transparent: true, opacity: 0.62, depthWrite: false });
  const body = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), bodyMat);
  body.scale.set(1.9, 0.32, 0.62);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(3.4, 8, 4), bodyMat);
  tail.rotation.z = Math.PI / 2; tail.scale.set(1, 1, 0.24);
  tail.position.x = -19;
  const fin = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5.5, 4), bodyMat);
  fin.rotation.x = Math.PI; fin.scale.z = 0.3; fin.position.set(2, 0, 6.5);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.9 }));
  eye.position.set(13.5, 0.4, 3.4);
  g.add(body, tail, fin, eye);
  g.position.set(egg.x, -5.05, egg.z); // just under the ice surface
  g.rotation.y = 0.55;
  scene.add(g);
  return { group: g, tail, eye };
}

export function buildCat() {
  const g = new THREE.Group();
  const fur = mat(0xe8913a), cream = mat(0xfff1dd);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), fur);
  body.scale.set(1.25, 0.72, 0.85); body.position.y = 0.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12), fur);
  head.position.set(0.78, 0.78, 0);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), cream);
  muzzle.position.set(1.08, 0.66, 0); muzzle.scale.set(0.8, 0.7, 0.9);
  const earGeo = new THREE.ConeGeometry(0.17, 0.36, 4);
  const ear1 = new THREE.Mesh(earGeo, fur); ear1.position.set(0.66, 1.2, -0.24);
  const ear2 = ear1.clone(); ear2.position.z = 0.24;
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.5, 8), fur);
  tail.position.set(-0.95, 0.55, 0.25); tail.rotation.z = 1.15;
  const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const eyeMat = mat(0x1c2030);
  const e1 = new THREE.Mesh(eyeGeo, eyeMat); e1.position.set(1.14, 0.86, -0.17);
  const e2 = e1.clone(); e2.position.z = 0.17;
  g.add(body, head, muzzle, ear1, ear2, tail, e1, e2);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.tail = tail;
  return g;
}

function buildMorse(scene) {
  const egg = EGGS[3];
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.4, 8),
    mat(0x4a3826));
  post.position.y = 1.7;
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), lampMat);
  lamp.position.y = 3.75;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.7, 10), mat(0x37415e));
  cap.position.y = 4.5;
  g.add(post, lamp, cap);
  g.position.set(egg.x, groundHeight(egg.x, egg.z), egg.z);
  scene.add(g);
  return { group: g, lampMat };
}
// Morse LOVE: .-.. --- ...- .  (dot=1 unit, dash=3, gaps 1/3/7)
const MORSE = [
  1,0,1,1,1,0,1,0,1, 0,0,0,          // L .-..
  1,1,1,0,1,1,1,0,1,1,1, 0,0,0,      // O ---
  1,0,1,0,1,0,1,1,1, 0,0,0,          // V ...-
  1, 0,0,0,0,0,0,0,                  // E . + word gap
];
export function morseOn(t) {
  const unit = 0.32;
  const idx = Math.floor(t / unit) % MORSE.length;
  return MORSE[idx] > 0;
}

function buildDeck(scene) {
  const egg = EGGS[4];
  const g = new THREE.Group();
  const wood = mat(0x7a5a3c), darkWood = mat(0x5a4230);
  for (let i = 0; i < 6; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(9, 0.32, 1.35), wood);
    plank.position.set(0, 1.6, -3.6 + i * 1.45);
    plank.castShadow = plank.receiveShadow = true;
    g.add(plank);
  }
  for (const [x, z] of [[-4, -3.6], [4, -3.6], [-4, 3.6], [4, 3.6]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.4, 8), darkWood);
    leg.position.set(x, 0, z); g.add(leg);
  }
  // Telescope on a tripod, aimed at the aurora.
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 3.4, 12),
    mat(0xb08a3e, { metalness: 0.55, roughness: 0.35 }));
  tube.position.set(1.6, 3.6, -1); tube.rotation.z = -0.85;
  g.add(tube);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), darkWood);
    leg.position.set(1.6 + Math.cos(a) * 0.8, 2.6, -1 + Math.sin(a) * 0.8);
    leg.rotation.z = Math.cos(a) * 0.42; leg.rotation.x = -Math.sin(a) * 0.42;
    g.add(leg);
  }
  // String of warm lanterns along the rail.
  const lanterns = [];
  const rail = new THREE.Mesh(new THREE.BoxGeometry(9, 0.16, 0.16), darkWood);
  rail.position.set(0, 3.1, -4.1); g.add(rail);
  for (let i = 0; i < 5; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc46b }));
    l.position.set(-3.6 + i * 1.8, 2.62, -4.1);
    g.add(l); lanterns.push(l);
  }
  g.position.set(egg.x, groundHeight(egg.x, egg.z), egg.z);
  g.rotation.y = 0.5;
  scene.add(g);
  return { group: g, lanterns };
}

export function buildEggs(scene) {
  return {
    snowmen: buildSnowmen(scene),
    whale: buildWhale(scene),
    morse: buildMorse(scene),
    deck: buildDeck(scene),
    cat: buildCat(), // caller attaches to a gondola
  };
}

export function animateEggs(eggs, t) {
  // Whale drifts in a slow circle under the ice, tail sweeping.
  const w = eggs.whale;
  const cx = EGGS[1].x + Math.cos(t * 0.05) * 26;
  const cz = EGGS[1].z + Math.sin(t * 0.05) * 26;
  w.group.position.set(cx, -5.05 + Math.sin(t * 0.4) * 0.12, cz);
  w.group.rotation.y = -t * 0.05 + 0.55;
  w.tail.rotation.y = Math.sin(t * 1.1) * 0.35;
  w.eye.material.opacity = (Math.sin(t * 0.7) > 0.92) ? 0.15 : 0.9; // blink
  // Morse lamp spells LOVE; snowman lantern and deck lanterns breathe.
  eggs.morse.lampMat.color.setHex(morseOn(t) ? 0xffe9a8 : 0x6b5a34);
  eggs.snowmen.lamp.material.color.setHSL(0.09, 0.85, 0.62 + Math.sin(t * 2.3) * 0.07);
  eggs.deck.lanterns.forEach((l, i) =>
    l.material.color.setHSL(0.09, 0.85, 0.6 + Math.sin(t * 2 + i * 1.3) * 0.08));
  if (eggs.cat.userData.tail) {
    eggs.cat.userData.tail.rotation.x = Math.sin(t * 1.8) * 0.4;
  }
  return { whale: { x: cx, z: cz } };
}
