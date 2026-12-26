// Snowcanyon depth round: ice-fishing minigame, aurora-storm event and
// lost-letter story collection. Pure logic classes (headless-testable)
// plus their meshes; main.js wires input, banners and the HUD.
import * as THREE from 'three';
import { groundHeight, PLACES } from './terrain.js';

// ------------------------------------------------------------ ice fishing
// At the glowing hole on Mirror Ice Lake: cast (E), wait for the bobber
// to dip, strike inside the bite window (E), then stop the sweeping
// needle in the green zone three times to land the fish. Five species,
// weighted, the aurora salmon is the one worth framing.
export const FISHING_SPOT = { x: PLACES.lake.x + 14, z: PLACES.lake.z - 18 };
export const FISH_SPECIES = [
  { id: 'perch',  name: '雪原鲈',   en: 'Snow Perch',    weight: 42, minCm: 18, maxCm: 34, color: 0x9fc6d8 },
  { id: 'trout',  name: '冰湖鳟',   en: 'Ice Trout',     weight: 30, minCm: 26, maxCm: 48, color: 0x7fb8a8 },
  { id: 'pike',   name: '长吻狗鱼', en: 'Long Pike',     weight: 16, minCm: 45, maxCm: 82, color: 0x6a9a72 },
  { id: 'gold',   name: '金鳞鱼',   en: 'Gilded Carp',   weight: 9,  minCm: 22, maxCm: 40, color: 0xffc94d },
  { id: 'aurora', name: '极光鲑',   en: 'Aurora Salmon', weight: 3,  minCm: 38, maxCm: 66, color: 0x5fe8c8 },
];

export class IceFishing {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.phase = 'idle'; // idle | waiting | bite | reel
    this.caught = [];    // { species, cm }
    this.speciesSeen = new Set();
    this.biteAt = 0; this.biteUntil = 0;
    this.reelRound = 0; this.reelStart = 0;
    this.pending = null;
  }
  get active() { return this.phase !== 'idle'; }
  nearSpot(pos, r = 9) {
    return Math.hypot(pos.x - FISHING_SPOT.x, pos.z - FISHING_SPOT.z) < r;
  }
  pickSpecies() {
    const total = FISH_SPECIES.reduce((s, f) => s + f.weight, 0);
    let roll = this.rng() * total;
    for (const f of FISH_SPECIES) { roll -= f.weight; if (roll <= 0) return f; }
    return FISH_SPECIES[0];
  }
  // E pressed. Returns an event for banners/toasts, or null.
  press(pos, now) {
    if (this.phase === 'idle') {
      if (!this.nearSpot(pos)) return null;
      this.phase = 'waiting';
      this.biteAt = now + 2 + this.rng() * 3.5;
      return { type: 'cast' };
    }
    if (this.phase === 'waiting') { // struck too early: fish spooked
      this.phase = 'idle';
      return { type: 'spooked' };
    }
    if (this.phase === 'bite') {
      this.phase = 'reel'; this.reelRound = 0; this.reelStart = now;
      this.pending = this.pickSpecies();
      return { type: 'hooked', species: this.pending };
    }
    if (this.phase === 'reel') {
      const n = this.needle(now);
      const zone = this.zone();
      if (n < zone.lo || n > zone.hi) {
        this.phase = 'idle'; this.pending = null;
        return { type: 'escaped' };
      }
      this.reelRound++;
      if (this.reelRound >= 3) {
        const sp = this.pending;
        const cm = Math.round(sp.minCm + this.rng() * (sp.maxCm - sp.minCm));
        const isNew = !this.speciesSeen.has(sp.id);
        this.speciesSeen.add(sp.id);
        this.caught.push({ species: sp, cm });
        this.phase = 'idle'; this.pending = null;
        return { type: 'caught', species: sp, cm, isNew,
          seen: this.speciesSeen.size, total: FISH_SPECIES.length,
          complete: this.speciesSeen.size === FISH_SPECIES.length };
      }
      this.reelStart = now;
      return { type: 'reel-progress', round: this.reelRound };
    }
    return null;
  }
  // Needle sweeps 0..1..0; each reel round is faster.
  needle(now) {
    const speed = 0.85 + this.reelRound * 0.45;
    const t = ((now - this.reelStart) * speed) % 2;
    return t < 1 ? t : 2 - t;
  }
  zone() { // green zone shrinks each round, centred near 0.5
    const half = [0.17, 0.12, 0.085][Math.min(this.reelRound, 2)];
    return { lo: 0.5 - half, hi: 0.5 + half };
  }
  update(now) {
    if (this.phase === 'waiting' && now >= this.biteAt) {
      this.phase = 'bite'; this.biteUntil = now + 0.95;
      return { type: 'bite' };
    }
    if (this.phase === 'bite' && now > this.biteUntil) {
      this.phase = 'idle';
      return { type: 'missed' };
    }
    return null;
  }
  label() {
    if (this.phase === 'waiting') return '🎣 等鱼咬钩…盯着浮漂';
    if (this.phase === 'bite') return '🎣 咬钩了！快按 E！';
    if (this.phase === 'reel') return `🎣 收线 ${this.reelRound + 1}/3 · 针到绿区按 E`;
    return this.caught.length
      ? `🎣 已钓 ${this.caught.length} 条 · 图鉴 ${this.speciesSeen.size}/${FISH_SPECIES.length}` : '';
  }
}

export function buildFishing(scene) {
  const y = groundHeight(FISHING_SPOT.x, FISHING_SPOT.z);
  const root = new THREE.Group();
  // Bobber: red-white ball that dips on the bite.
  const bobber = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8452e, roughness: 0.4 }));
  top.position.y = 0.12;
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.4 }));
  bot.position.y = -0.14;
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  tip.position.y = 0.55;
  bobber.add(top, bot, tip);
  bobber.position.set(FISHING_SPOT.x, y + 0.25, FISHING_SPOT.z);
  bobber.visible = false;
  root.add(bobber);
  // Expanding splash rings around the hole.
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 36),
      new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(FISHING_SPOT.x, y + 0.18, FISHING_SPOT.z);
    root.add(ring); rings.push(ring);
  }
  // The leaping fish shown on a catch (recoloured per species).
  const fish = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.0, 10),
    new THREE.MeshStandardMaterial({ color: 0x9fc6d8, roughness: 0.3, metalness: 0.55 }));
  body.rotation.z = Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 4),
    body.material);
  tail.position.x = -1.2; tail.rotation.z = -Math.PI / 2; tail.scale.z = 0.25;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x14202e }));
  eye.position.set(0.62, 0.18, 0.34);
  fish.add(body, tail, eye);
  fish.visible = false;
  root.add(fish);
  scene.add(root);
  return { root, bobber, rings, fish, fishBody: body, leapAt: -99, holeY: y };
}

export function animateFishing(fx, fishing, elapsed) {
  const on = fishing.active;
  fx.bobber.visible = on;
  if (on) {
    const dip = fishing.phase === 'bite' ? -0.42
      : Math.sin(elapsed * 2.4) * 0.09;
    fx.bobber.position.y = fx.holeY + 0.25 + dip;
    fx.bobber.rotation.z = fishing.phase === 'bite'
      ? Math.sin(elapsed * 22) * 0.3 : Math.sin(elapsed * 1.8) * 0.08;
  }
  fx.rings.forEach((ring, i) => {
    const t = ((elapsed * 0.55 + i / 3) % 1);
    const s = 1.6 + t * (fishing.phase === 'bite' ? 5.5 : 3.2);
    ring.scale.set(s, s, 1);
    ring.material.opacity = on ? (1 - t) * 0.55 : 0;
  });
  // Catch leap: parabolic arc out of the hole, spinning once.
  const lt = (elapsed - fx.leapAt) / 1.15;
  if (lt >= 0 && lt <= 1) {
    fx.fish.visible = true;
    fx.fish.position.set(FISHING_SPOT.x + lt * 4.5,
      fx.holeY + 0.4 + Math.sin(lt * Math.PI) * 5.2, FISHING_SPOT.z + lt * 2);
    fx.fish.rotation.z = (0.5 - lt) * 1.9;
    fx.fish.rotation.y = lt * Math.PI * 2;
  } else fx.fish.visible = false;
}

// ------------------------------------------------------------ aurora storm
// Every couple of minutes the sky erupts for ~35s: aurora curtains surge,
// a meteor shower streaks overhead, shards glow brighter. Witnessing one
// is a codex pursuit; the factor curve is smooth so lighting never pops.
export class AuroraStorm {
  constructor(period = 170, duration = 36, offset = 55) {
    this.period = period; this.duration = duration; this.offset = offset;
    this.witnessed = 0; this.wasActive = false;
  }
  phaseAt(now) {
    const t = ((now + this.offset) % this.period + this.period) % this.period;
    return t < this.duration ? t / this.duration : -1; // -1 = quiet sky
  }
  factor(now) { // 1 = normal sky, up to ~2.1 at storm peak
    const p = this.phaseAt(now);
    if (p < 0) return 1;
    return 1 + Math.sin(p * Math.PI) * 1.1;
  }
  update(now) {
    const active = this.phaseAt(now) >= 0;
    const started = active && !this.wasActive;
    if (started) this.witnessed++;
    this.wasActive = active;
    return started ? { type: 'storm-start' } : null;
  }
}

export function buildMeteors(scene, count = 46) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 6); // line segments (head, tail)
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xcfffe8, transparent: true,
    opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  scene.add(lines);
  const seeds = Array.from({ length: count }, (_, i) => ({
    x: -700 + ((i * 173) % 1400), y: 330 + ((i * 97) % 260),
    z: -650 + ((i * 211) % 900), speed: 190 + (i % 7) * 45,
    delay: (i * 0.37) % 3.2, len: 26 + (i % 5) * 9,
  }));
  return { lines, pos, seeds };
}

export function animateMeteors(m, storm, elapsed, center) {
  const f = storm.factor(elapsed);
  m.lines.material.opacity = Math.max(0, (f - 1.25)) * 0.95;
  if (m.lines.material.opacity <= 0.01) return;
  m.seeds.forEach((s, i) => {
    const t = ((elapsed + s.delay) % 3.2) / 3.2;
    const x = center.x + s.x - t * s.speed * 2.2;
    const y = s.y - t * s.speed * 1.15;
    const z = center.z + s.z - t * s.speed * 0.5;
    const o = i * 6;
    m.pos[o] = x; m.pos[o + 1] = y; m.pos[o + 2] = z;
    m.pos[o + 3] = x + s.len * 0.86; m.pos[o + 4] = y + s.len * 0.45;
    m.pos[o + 5] = z + s.len * 0.2;
  });
  m.lines.geometry.attributes.position.needsUpdate = true;
}

// ------------------------------------------------------------ lost letters
// Six letters the wind took, one per region. Each carries a two-line
// story; collecting all six completes the valley's little novel.
export const LOST_LETTERS = [
  { id: 'village', x: PLACES.village.x - 34, z: PLACES.village.z - 26,
    title: '给婆婆的信', from: '离乡的孙子',
    lines: ['「婆婆，城里的雪没有村里的甜。等极光最亮的那晚，我就沿着邮路走回来。」',
            '信封上沾着糖葫芦的糖渍——他写信时一定在偷吃。'] },
  { id: 'lake', x: PLACES.lake.x - 30, z: PLACES.lake.z + 34,
    title: '冰钓翁的情书', from: '年轻时的冰钓翁',
    lines: ['「今年冰湖的鱼都替我看着你。等冰化了，我带你去看瀑布。」',
            '六十年了，冰每年都化，他每年都来。'] },
  { id: 'falls', x: PLACES.waterfall.x + 26, z: PLACES.waterfall.z + 30,
    title: '瀑布边的道歉信', from: '缆车检修员',
    lines: ['「对不起，那天缆车停在半空，我光顾着修齿轮，忘了你怕高。」',
            '背面画着一颗歪歪扭扭的齿轮，和一颗心。'] },
  { id: 'cable', x: PLACES.cable.x - 28, z: PLACES.cable.z + 24,
    title: '站长的工作日志', from: '缆车站长',
    lines: ['「今日缆车往返四十趟，载过一位信使、一只猫，和满天极光。」',
            '最后一行小字：猫没有买票，记账。'] },
  { id: 'lighthouse', x: PLACES.lighthouse.x + 30, z: PLACES.lighthouse.z + 34,
    title: '守塔人的信', from: '灯塔守夜人',
    lines: ['「灯塔的光转一圈，我就想你一次。今晚它转了三百圈。」',
            '信纸被海风……不，被山风吹得微微发皱。'] },
  { id: 'grotto', x: PLACES.grotto.x - 36, z: PLACES.grotto.z - 30,
    title: '温泉的留言', from: '守汤人',
    lines: ['「泡汤的人啊，把烦恼留在池边，雪莲会替你收好。」',
            '字迹带着水汽，闻起来有淡淡的硫磺和花香。'] },
];

export class LostLetters {
  constructor() { this.found = new Set(); }
  get count() { return this.found.size; }
  update(pos, r = 7) {
    for (const letter of LOST_LETTERS) {
      if (this.found.has(letter.id)) continue;
      if (Math.hypot(pos.x - letter.x, pos.z - letter.z) < r) {
        this.found.add(letter.id);
        return { letter, count: this.count, total: LOST_LETTERS.length,
          complete: this.count === LOST_LETTERS.length };
      }
    }
    return null;
  }
  label() { return `✉ 遗失信件 ${this.count}/${LOST_LETTERS.length}`; }
}

export function buildLetters(scene) {
  const root = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color: 0xfff6e2, roughness: 0.6,
    emissive: 0xffb45e, emissiveIntensity: 0.35 });
  const seal = new THREE.MeshStandardMaterial({ color: 0xc93b4e, roughness: 0.45 });
  const meshes = LOST_LETTERS.map((letter, i) => {
    const g = new THREE.Group();
    const env = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.12), paper);
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.55, 4), paper);
    flap.rotation.set(Math.PI, Math.PI / 4, 0); flap.scale.z = 0.16;
    flap.position.y = 0.28;
    const stamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), seal);
    stamp.rotation.x = Math.PI / 2; stamp.position.set(0, 0.05, 0.1);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xffc97a, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(env, flap, stamp, glow);
    g.position.set(letter.x, groundHeight(letter.x, letter.z) + 2.2, letter.z);
    g.userData = { id: letter.id, baseY: g.position.y, phase: i * 1.37 };
    root.add(g);
    return g;
  });
  scene.add(root);
  return meshes;
}

export function animateLetters(meshes, letters, elapsed) {
  for (const g of meshes) {
    g.visible = !letters.found.has(g.userData.id);
    if (!g.visible) continue;
    g.position.y = g.userData.baseY + Math.sin(elapsed * 1.7 + g.userData.phase) * 0.35;
    g.rotation.y = elapsed * 0.9 + g.userData.phase;
  }
}
