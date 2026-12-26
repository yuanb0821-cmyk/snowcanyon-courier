// Final-round expansion: a sixth region (Crystal Grotto & Hot Spring),
// twelve collectible aurora shards with achievements, and a full
// dusk -> aurora night -> dawn day cycle that re-lights the whole world.
import * as THREE from 'three';
import { groundHeight, seededRandom, PLACES } from './terrain.js';
import { softDiscTexture } from './sky.js';

// ---------------------------------------------------------------- day cycle
// One 300s evening: golden dusk, deep aurora night, pale dawn, repeat.
// Pure logic (testable): phase, sun/aurora strengths, HUD label.
export const DAY_CYCLE_SECONDS = 300;
export class DayCycle {
  constructor(period = DAY_CYCLE_SECONDS, startAt = 0.10) {
    this.period = period;
    this.t = startAt * period; // open on golden dusk
  }
  update(dt) { this.t = (this.t + dt) % this.period; return this.phase; }
  get frac() { return this.t / this.period; }
  get phase() {
    const f = this.frac;
    return f < 0.34 ? 'dusk' : f < 0.74 ? 'night' : 'dawn';
  }
  // Smooth 0..1 curves across the cycle.
  get nightAmt() { // 0 at dusk/dawn, 1 deep night
    const f = this.frac;
    if (f < 0.30) return THREE.MathUtils.smoothstep(f, 0.14, 0.34);
    if (f < 0.74) return 1;
    return 1 - THREE.MathUtils.smoothstep(f, 0.74, 0.96);
  }
  get sunAmt() { return 1 - this.nightAmt * 0.82; }
  get auroraAmt() { return 0.55 + this.nightAmt * 0.9; }
  get label() {
    return { dusk: '🌇 黄昏', night: '🌌 极光夜', dawn: '🌄 黎明' }[this.phase];
  }
  // Interpolated lighting rig for main.js to apply each frame.
  lighting() {
    const n = this.nightAmt;
    return {
      sun: 3.35 * this.sunAmt,
      hemi: 0.98 - n * 0.38,
      ambient: 0.30 + n * 0.10,
      bounce: 0.68 * (1 - n * 0.75),
      auroraLight: 0.62 + n * 0.85,
      exposure: 1.20 - n * 0.07,
      fog: new THREE.Color(0x7d679f).lerp(new THREE.Color(0x2c2a55), n),
      aurora: this.auroraAmt,
    };
  }
}

// ------------------------------------------------------------- aurora shards
// Twelve shards hidden across all six regions; collecting 4/8/12 earns
// achievements. Pure logic (testable) + glowing crystal visuals.
export const SHARDS = [
  { x: 320, z: 110, h: 7,  name: '温泉之心' },   // grotto heart
  { x: 296, z: 84,  h: 16, name: '冰洞穹顶' },
  { x: 150, z: 186, h: 6,  name: '村口灯下' },
  { x: -190, z: 92, h: 5,  name: '冰湖鲸背' },
  { x: -70, z: -122, h: 14, name: '瀑布雾中' },
  { x: 210, z: -88, h: 18, name: '缆车云端' },
  { x: -260, z: -272, h: 20, name: '灯塔光里' },
  { x: -40, z: 30,  h: 9,  name: '峡谷河心' },
  { x: 60, z: -210, h: 12, name: '南岭松梢' },
  { x: -320, z: 230, h: 10, name: '西北雪原' },
  { x: 250, z: 300, h: 8,  name: '东南牧场' },
  { x: -120, z: -330, h: 15, name: '极光祭坛' },
];
export const SHARD_ACHIEVEMENTS = [
  { at: 4, title: '✦ 初窥极光', sub: '收集 4 枚极光碎片' },
  { at: 8, title: '✦ 雪峡寻光者', sub: '收集 8 枚极光碎片' },
  { at: 12, title: '✦ 极光信使', sub: '十二碎片集齐 · 雪峡的夜为你而亮' },
];
export class ShardHunt {
  constructor() { this.found = new Set(); }
  get count() { return this.found.size; }
  get total() { return SHARDS.length; }
  label() { return `✦ 碎片 ${this.count}/${this.total}`; }
  nearest(pos) {
    let best = null, bd = 1e9;
    SHARDS.forEach((s, i) => {
      if (this.found.has(i)) return;
      const d = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (d < bd) { bd = d; best = { ...s, dist: Math.round(d) }; }
    });
    return best;
  }
  update(pos) {
    for (let i = 0; i < SHARDS.length; i++) {
      if (this.found.has(i)) continue;
      const s = SHARDS[i];
      const y = groundHeight(s.x, s.z) + s.h;
      if (Math.hypot(pos.x - s.x, pos.z - s.z) < 11 && Math.abs(pos.y - y) < 16) {
        this.found.add(i);
        const ach = SHARD_ACHIEVEMENTS.find(a => a.at === this.count) || null;
        return { type: 'shard', name: s.name, count: this.count,
                 total: this.total, achievement: ach };
      }
    }
    return null;
  }
}

export function buildShards(scene) {
  const group = new THREE.Group();
  const disc = softDiscTexture();
  const meshes = SHARDS.map((s, i) => {
    const g = new THREE.Group();
    const y = groundHeight(s.x, s.z) + s.h;
    g.position.set(s.x, y, s.z);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15),
      new THREE.MeshStandardMaterial({
        color: 0x9fffe0, emissive: 0x2bff9e, emissiveIntensity: 1.6,
        roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }));
    core.scale.y = 1.9;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: disc, color: 0x54ffc0, transparent: true, opacity: 0.55,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(9);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.85, 46, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x54ffc0, transparent: true, opacity: 0.16,
        depthWrite: false, blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide }));
    beam.position.y = 20;
    g.add(core, halo, beam);
    g.userData = { core, halo, index: i, baseY: y };
    group.add(g);
    return g;
  });
  scene.add(group);
  return meshes;
}
export function animateShards(meshes, hunt, t) {
  for (const g of meshes) {
    const { core, halo, index, baseY } = g.userData;
    g.visible = !hunt.found.has(index);
    if (!g.visible) continue;
    g.position.y = baseY + Math.sin(t * 1.6 + index * 1.7) * 0.7;
    core.rotation.y = t * 1.4 + index;
    halo.material.opacity = 0.42 + Math.sin(t * 2.4 + index * 2.1) * 0.16;
  }
}

// ------------------------------------------------- crystal grotto & spring
// Sixth region on the east shelf: a crystal arch cave mouth, glowing
// crystal clusters, steaming turquoise hot-spring pools, a vermilion
// gate, stone lanterns and a small shrine — the courier's rest stop.
export function buildGrotto(scene) {
  const { x: cx, z: cz } = PLACES.grotto;
  const cy = groundHeight(cx, cz);
  const rand = seededRandom(20261226);
  const root = new THREE.Group();
  const disc = softDiscTexture();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x46506e, roughness: 0.95, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe8ecfa, roughness: 0.9, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4630, roughness: 0.85 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.6 });
  const crystalMats = [0x54ffc0, 0x4fd8ff, 0xb78bff].map(c =>
    new THREE.MeshStandardMaterial({
      color: c, emissive: c, emissiveIntensity: 0.85,
      roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88,
      flatShading: true }));
  const anim = { crystals: [], steam: [], lanterns: [], water: [] };

  // Cave mouth: two rock pillars + lintel arch, dark interior disc,
  // crystal teeth hanging inside, glow spilling out.
  const cave = new THREE.Group();
  cave.position.set(cx + 26, cy, cz - 18);
  cave.rotation.y = -0.9;
  for (const sx of [-11, 11]) {
    const pillar = new THREE.Mesh(new THREE.ConeGeometry(9, 34, 7), rockMat);
    pillar.position.set(sx, 15, 0); pillar.rotation.z = sx * 0.012;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(6.4, 9, 7), snowMat);
    cap.position.set(sx, 30, 0);
    cave.add(pillar, cap);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(34, 7, 13), rockMat);
  lintel.position.y = 30; lintel.rotation.z = 0.05;
  const lintelSnow = new THREE.Mesh(new THREE.BoxGeometry(35, 2.2, 14), snowMat);
  lintelSnow.position.y = 34.2;
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(10.5, 24),
    new THREE.MeshBasicMaterial({ color: 0x0a1626 }));
  mouth.position.set(0, 12, -3.4); mouth.scale.y = 1.25;
  cave.add(lintel, lintelSnow, mouth);
  for (let i = 0; i < 14; i++) { // crystal teeth + floor clusters in the mouth
    const m = crystalMats[i % 3];
    const tooth = new THREE.Mesh(new THREE.OctahedronGeometry(0.9 + rand() * 1.3), m);
    const hang = i < 7;
    tooth.position.set((rand() - 0.5) * 16, hang ? 21 - rand() * 3 : 1.5 + rand() * 2,
      -2.6 + rand() * 2);
    tooth.scale.y = 2.6 + rand() * 1.6;
    tooth.rotation.z = (rand() - 0.5) * 0.5 + (hang ? Math.PI : 0);
    cave.add(tooth); anim.crystals.push(tooth);
  }
  const caveGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: disc, color: 0x3fe8c8, transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending }));
  caveGlow.position.set(0, 11, 2); caveGlow.scale.set(30, 24, 1);
  cave.add(caveGlow); anim.lanterns.push(caveGlow);
  root.add(cave);

  // Hot-spring pools: turquoise discs in rock rims, steam sprites rising.
  const pools = [[cx - 8, cz + 14, 13], [cx + 12, cz + 26, 8.5], [cx - 24, cz - 4, 7]];
  for (const [px, pz, r] of pools) {
    const py = groundHeight(px, pz);
    const water = new THREE.Mesh(new THREE.CircleGeometry(r, 36),
      new THREE.MeshStandardMaterial({
        color: 0x2fd8c8, emissive: 0x128a80, emissiveIntensity: 0.55,
        roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.94 }));
    water.rotation.x = -Math.PI / 2; water.position.set(px, py + 0.55, pz);
    root.add(water); anim.water.push(water);
    for (let i = 0; i < 16; i++) { // rock rim
      const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + rand() * 1.6), rockMat);
      rock.position.set(px + Math.cos(a) * r, py + 0.5, pz + Math.sin(a) * r);
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      root.add(rock);
    }
    for (let i = 0; i < 7; i++) { // steam
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: disc, color: 0xeafffa, transparent: true, opacity: 0.30,
        depthWrite: false }));
      sp.position.set(px + (rand() - 0.5) * r, py + 3 + rand() * 7,
        pz + (rand() - 0.5) * r);
      sp.scale.setScalar(7 + rand() * 8);
      sp.userData = { baseY: sp.position.y, phase: rand() * 6.28, x: sp.position.x };
      root.add(sp); anim.steam.push(sp);
    }
  }

  // Crystal clusters scattered on the shelf.
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, d = 26 + rand() * 38;
    const px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
    if (pz > cz + 16 && px < cx + 14) continue; // keep the south approach clear
    const py = groundHeight(px, pz);
    const cluster = new THREE.Group(); cluster.position.set(px, py, pz);
    const n = 2 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 + rand() * 1.0),
        crystalMats[(i + j) % 3]);
      c.position.set((rand() - 0.5) * 3, 1.4 + rand() * 1.6, (rand() - 0.5) * 3);
      c.scale.y = 2.4 + rand() * 1.8;
      c.rotation.z = (rand() - 0.5) * 0.55;
      cluster.add(c); anim.crystals.push(c);
    }
    root.add(cluster);
  }

  // Vermilion gate on the approach path.
  const gate = new THREE.Group();
  gate.position.set(cx - 34, groundHeight(cx - 34, cz + 30), cz + 30);
  gate.rotation.y = 0.85;
  for (const sx of [-6, 6]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 15, 10), redMat);
    post.position.set(sx, 7.5, 0); gate.add(post);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(19, 1.5, 1.7), redMat);
  top.position.y = 15.4; top.rotation.z = 0.0;
  const topSnow = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.7, 2.0), snowMat);
  topSnow.position.y = 16.4;
  const mid = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.1, 1.3), redMat);
  mid.position.y = 12.2;
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.4, 0.5), woodMat);
  plaque.position.y = 13.7;
  gate.add(top, topSnow, mid, plaque);
  root.add(gate);

  // Stone lanterns with warm glow along the pools + a small shrine.
  const lanternAt = (lx, lz) => {
    const ly = groundHeight(lx, lz);
    const g = new THREE.Group(); g.position.set(lx, ly, lz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 3.4, 8), rockMat);
    base.position.y = 1.7;
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.7),
      new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xff9a2e,
        emissiveIntensity: 1.5, roughness: 0.4 }));
    box.position.y = 4.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), rockMat);
    roof.position.y = 5.5; roof.rotation.y = Math.PI / 4;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: disc, color: 0xffb85c, transparent: true, opacity: 0.55,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = 4.1; glow.scale.setScalar(8);
    g.add(base, box, roof, glow); root.add(g); anim.lanterns.push(glow);
  };
  lanternAt(cx - 20, cz + 24); lanternAt(cx + 4, cz + 4);
  lanternAt(cx + 22, cz + 14); lanternAt(cx - 14, cz - 16);
  const shrine = new THREE.Group();
  shrine.position.set(cx + 2, groundHeight(cx + 2, cz - 26), cz - 26);
  shrine.rotation.y = 2.6;
  const hut = new THREE.Mesh(new THREE.BoxGeometry(6, 4.6, 5), woodMat);
  hut.position.y = 2.3;
  const roofS = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3, 4), redMat);
  roofS.position.y = 6.1; roofS.rotation.y = Math.PI / 4;
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  doorGlow.position.set(0, 2.1, 2.53);
  shrine.add(hut, roofS, doorGlow);
  root.add(shrine);

  scene.add(root);
  return anim;
}
export function animateGrotto(anim, t) {
  anim.crystals.forEach((c, i) => {
    c.material.emissiveIntensity = 0.75 + Math.sin(t * 1.8 + i * 0.9) * 0.30;
  });
  for (const sp of anim.steam) {
    const k = ((t * 0.07 + sp.userData.phase) % 1);
    sp.position.y = sp.userData.baseY + k * 13;
    sp.position.x = sp.userData.x + Math.sin(t * 0.5 + sp.userData.phase) * 1.6;
    sp.material.opacity = 0.34 * (1 - k) * Math.min(1, k * 5);
  }
  anim.lanterns.forEach((g, i) => {
    g.material.opacity = 0.46 + Math.sin(t * 3.1 + i * 1.9) * 0.10;
  });
  anim.water.forEach((w, i) => {
    w.material.emissiveIntensity = 0.50 + Math.sin(t * 1.3 + i * 2.2) * 0.14;
  });
}
