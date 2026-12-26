// Gameplay depth systems layered on the delivery route:
//  1) Aurora Ring Race — eight glowing checkpoint rings strung across
//     the canyon (ground gates for the sled, sky rings for the wing).
//     Thread them in order against the clock for a graded finish and a
//     persistent best time; the next ring is always lit and beamed.
//  2) Living weather — clear dusk, snowfall and blizzard fronts roll
//     through on a cycle. Blizzards close the fog in, thicken the snow,
//     shove the glider sideways and roar in the wind mix; clear spells
//     open the aurora back up.
//  3) Reindeer herd — six deer graze and wander the flats. Walk up
//     gently and press F to hand-feed one: hearts, a befriended count,
//     and a 12-second "deer-blessing" speed surge for the next leg.
// Pure logic (race / weather / herd) is exported for headless tests;
// the build* functions make the visible meshes.
import * as THREE from 'three';
import { groundHeight } from './terrain.js';

// ---------------------------------------------------------------- rings
// Ordered course: village gate -> lake ice -> falls sky ring -> cable
// ridge -> lighthouse approach -> back down to the village arch.
export const RINGS = [
  { x: 118, z: 168, h: 7,  name: '村口星环' },
  { x: 20,  z: 150, h: 9,  name: '河湾星环' },
  { x: -120, z: 118, h: 8, name: '冰湖星环' },
  { x: -96, z: -52, h: 26, name: '峡谷天环' },
  { x: -40, z: -168, h: 34, name: '瀑布天环' },
  { x: 96,  z: -132, h: 24, name: '山脊天环' },
  { x: 196, z: -38, h: 10, name: '缆车星环' },
  { x: -196, z: -238, h: 40, name: '灯塔天环' },
];
export const RING_RADIUS = 11;

export function ringGrade(seconds) {
  if (seconds <= 150) return 'S';
  if (seconds <= 210) return 'A';
  if (seconds <= 300) return 'B';
  return 'C';
}

export class RingRace {
  constructor(best = null) {
    this.best = best;          // seconds, persisted by caller
    this.next = 0;             // index of the ring to thread
    this.startedAt = null;
    this.finishedAt = null;
    this.active = false;
  }
  reset() { this.next = 0; this.startedAt = null; this.finishedAt = null; this.active = false; }
  get done() { return this.finishedAt !== null; }
  elapsed(now) {
    if (this.startedAt === null) return null;
    return (this.finishedAt ?? now) - this.startedAt;
  }
  label(now) {
    if (this.done) {
      const t = this.elapsed(now);
      return `🏁 星环竞速 ${ringGrade(t)} 级 ${t.toFixed(1)}s`
        + (this.best ? ` · 最佳 ${this.best.toFixed(1)}s` : '');
    }
    if (!this.active) return `◎ 星环竞速 0/${RINGS.length} · 穿过发光星环开跑`;
    return `◎ 星环竞速 ${this.next}/${RINGS.length} · ${this.elapsed(now).toFixed(1)}s`
      + (this.best ? ` · 最佳 ${this.best.toFixed(1)}s` : '');
  }
  // pos: {x,y,z}. Returns event or null.
  update(pos, now) {
    if (this.done) return null;
    const r = RINGS[this.next];
    const cy = groundHeight(r.x, r.z) + r.h;
    const d = Math.hypot(pos.x - r.x, pos.y + 2 - cy, pos.z - r.z);
    if (d > RING_RADIUS) return null;
    if (!this.active) { this.active = true; this.startedAt = now; }
    this.next += 1;
    if (this.next >= RINGS.length) {
      this.finishedAt = now;
      const t = this.elapsed(now);
      const isBest = this.best === null || t < this.best;
      if (isBest) this.best = t;
      return { type: 'race-finish', seconds: t, grade: ringGrade(t), isBest };
    }
    return { type: 'ring', index: this.next, total: RINGS.length, name: RINGS[this.next - 1].name };
  }
}

export function buildRings(scene) {
  const group = new THREE.Group();
  const meshes = RINGS.map((r, i) => {
    const y = groundHeight(r.x, r.z) + r.h;
    const mat = new THREE.MeshBasicMaterial({
      color: 0x53f2d4, transparent: true, opacity: 0.85, fog: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS - 2.5, 0.55, 10, 40), mat);
    ring.position.set(r.x, y, r.z);
    // Face along the course direction so threading reads naturally.
    const nxt = RINGS[(i + 1) % RINGS.length];
    ring.rotation.y = Math.atan2(nxt.x - r.x, nxt.z - r.z);
    const glow = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS - 2.5, 1.5, 10, 40),
      new THREE.MeshBasicMaterial({
        color: 0x53f2d4, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
    glow.position.copy(ring.position); glow.rotation.copy(ring.rotation);
    // Light beam on the next ring only (moved in animate).
    group.add(ring, glow);
    return { ring, glow, baseY: y };
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 4.5, 130, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x53f2d4, transparent: true, opacity: 0.20,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
  group.add(beam);
  scene.add(group);
  return { group, meshes, beam };
}

export function animateRings(built, race, t) {
  built.meshes.forEach((m, i) => {
    const isNext = i === race.next && !race.done;
    const cleared = i < race.next || race.done;
    const pulse = isNext ? 1 + Math.sin(t * 4.2) * 0.07 : 1;
    m.ring.scale.setScalar(pulse);
    m.glow.scale.setScalar(pulse);
    m.ring.rotation.z = t * (isNext ? 0.9 : 0.25);
    m.ring.position.y = m.baseY + Math.sin(t * 1.3 + i * 1.7) * 0.8;
    m.glow.position.y = m.ring.position.y;
    const col = cleared ? 0xffd24a : isNext ? 0x53f2d4 : 0x2e7f9e;
    m.ring.material.color.setHex(col);
    m.ring.material.opacity = cleared ? 0.45 : isNext ? 0.95 : 0.55;
    m.glow.material.color.setHex(col);
    m.glow.material.opacity = isNext ? 0.30 : 0.08;
  });
  if (!race.done) {
    const r = RINGS[race.next];
    built.beam.visible = true;
    built.beam.position.set(r.x, groundHeight(r.x, r.z) + 62, r.z);
    built.beam.material.opacity = 0.15 + Math.sin(t * 3) * 0.06;
  } else built.beam.visible = false;
}

// ---------------------------------------------------------------- weather
export const WEATHERS = {
  clear:    { cn: '晴空极光', fogNear: 150, fogFar: 960, snow: 0.35, wind: 0,    gust: 0 },
  snowfall: { cn: '飘雪',     fogNear: 110, fogFar: 720, snow: 0.8,  wind: 2.5,  gust: 1.5 },
  blizzard: { cn: '暴风雪',   fogNear: 45,  fogFar: 380, snow: 1.6,  wind: 9,    gust: 6 },
};
const WEATHER_ORDER = ['clear', 'snowfall', 'blizzard', 'snowfall'];

export class WeatherCycle {
  constructor(period = 70) {
    this.period = period;      // seconds per front
    this.index = 0;
    this.since = 0;
    this.blend = 1;            // 0..1 transition into current
  }
  get current() { return WEATHER_ORDER[this.index % WEATHER_ORDER.length]; }
  get spec() { return WEATHERS[this.current]; }
  // Interpolated spec so fog/wind ease instead of snapping.
  blended() {
    const cur = this.spec;
    const prev = WEATHERS[WEATHER_ORDER[(this.index - 1 + WEATHER_ORDER.length) % WEATHER_ORDER.length]];
    const k = Math.min(1, this.blend);
    const mix = (a, b) => a + (b - a) * k;
    return {
      cn: cur.cn,
      fogNear: mix(prev.fogNear, cur.fogNear),
      fogFar: mix(prev.fogFar, cur.fogFar),
      snow: mix(prev.snow, cur.snow),
      wind: mix(prev.wind, cur.wind),
      gust: mix(prev.gust, cur.gust),
    };
  }
  // Returns the new weather key on a front change, else null.
  update(dt) {
    this.since += dt;
    this.blend = Math.min(1, this.blend + dt / 8);
    if (this.since >= this.period) {
      this.since = 0;
      this.index += 1;
      this.blend = 0;
      return this.current;
    }
    return null;
  }
  // Sideways push (world units/s) — only bites while gliding.
  gustForce(t, mode) {
    if (mode !== 'glide') return { x: 0, z: 0 };
    const s = this.blended();
    const w = s.wind + Math.sin(t * 0.9) * s.gust;
    return { x: w * 0.8, z: w * 0.35 };
  }
}

// ---------------------------------------------------------------- herd
export const DEER_COUNT = 6;
export const FEED_RADIUS = 13;
export const BOOST_SECONDS = 12;

export class Herd {
  constructor() {
    // Home flats between village and lake.
    this.deer = Array.from({ length: DEER_COUNT }, (_, i) => ({
      x: 30 + (i % 3) * 26 - 20, z: 96 + Math.floor(i / 3) * 30,
      heading: i * 1.1, speed: 0, state: 'graze', timer: 2 + i,
      fed: false, seed: i * 2.39,
    }));
    this.boostUntil = -1;
  }
  get fedCount() { return this.deer.filter(d => d.fed).length; }
  label(now) {
    const boost = now < this.boostUntil
      ? ` · ⚡鹿之祝福加速 ${Math.ceil(this.boostUntil - now)}s` : '';
    return `🦌 驯鹿 ${this.fedCount}/${DEER_COUNT} 已投喂（靠近按 F）${boost}`;
  }
  boostScale(now) { return now < this.boostUntil ? 1.45 : 1; }
  nearestUnfed(pos) {
    let best = null, bd = Infinity;
    for (const d of this.deer) {
      if (d.fed) continue;
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bd) { bd = dist; best = d; }
    }
    return bd <= FEED_RADIUS ? best : null;
  }
  // Press-F feeding. Returns event or null.
  feed(pos, now) {
    const d = this.nearestUnfed(pos);
    if (!d) return null;
    d.fed = true; d.state = 'happy'; d.timer = 3;
    this.boostUntil = now + BOOST_SECONDS;
    return { type: 'fed', count: this.fedCount, total: DEER_COUNT, deer: d };
  }
  // Wander / graze / startle-away-from-fast-approach / happy hops.
  update(dt, t, pos, playerSpeed) {
    for (const d of this.deer) {
      d.timer -= dt;
      const distP = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (!d.fed && distP < 20 && playerSpeed > 24 && d.state !== 'flee') {
        d.state = 'flee'; d.timer = 1.6;
        d.heading = Math.atan2(d.x - pos.x, d.z - pos.z);
      }
      if (d.timer <= 0) {
        if (d.state === 'graze') { d.state = 'wander'; d.timer = 3 + (d.seed % 3); d.heading += Math.sin(t + d.seed) * 1.6; }
        else { d.state = 'graze'; d.timer = 2.5 + (d.seed % 2.5); }
      }
      const target = d.state === 'flee' ? 17 : d.state === 'wander' ? 3.2 : 0;
      d.speed += (target - d.speed) * Math.min(1, dt * 3);
      d.x += Math.sin(d.heading) * d.speed * dt;
      d.z += Math.cos(d.heading) * d.speed * dt;
      // Stay on the home flats.
      d.x = Math.max(-60, Math.min(110, d.x));
      d.z = Math.max(40, Math.min(190, d.z));
    }
  }
}

function buildDeer() {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x8a6844, roughness: 0.95 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 11), fur);
  body.scale.set(0.82, 0.78, 1.35); body.position.y = 2.5; body.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), cream);
  chest.position.set(0, 2.35, 1.35); chest.scale.set(0.8, 0.9, 0.8);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 1.5, 8), fur);
  neck.position.set(0, 3.5, 1.85); neck.rotation.x = 0.5;
  const head = new THREE.Group(); head.position.set(0, 4.35, 2.35);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), fur);
  skull.scale.set(0.8, 0.85, 1.15); skull.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), cream);
  muzzle.position.set(0, -0.14, 0.62);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: 0.5 }));
  nose.position.set(0, -0.05, 0.92);
  head.add(skull, muzzle, nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), fur);
    ear.position.set(s * 0.52, 0.28, -0.1); ear.rotation.z = s * -0.7;
    head.add(ear);
    // Antlers: main beam + two tines.
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.7, 6), dark);
    beam.position.set(s * 0.42, 1.05, -0.15); beam.rotation.z = s * -0.42; beam.rotation.x = -0.25;
    head.add(beam);
    for (let i = 0; i < 2; i++) {
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.75, 5), dark);
      tine.position.set(s * (0.62 + i * 0.22), 1.25 + i * 0.42, 0.05);
      tine.rotation.z = s * -1.0; tine.rotation.x = 0.5;
      head.add(tine);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x1a120c }));
    eye.position.set(s * 0.4, 0.12, 0.42);
    head.add(eye);
  }
  const legs = [];
  for (const [lx, lz] of [[-0.62, 1.15], [0.62, 1.15], [-0.62, -1.25], [0.62, -1.25]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 2.1, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, 2.1, 7), fur);
    upper.position.y = -1.05; upper.castShadow = true;
    leg.add(upper); g.add(leg); legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 7), cream);
  tail.position.set(0, 2.9, -2.05); tail.rotation.x = 2.6;
  // Festive collar with a bell so fed deer read at a glance.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.13, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xc23b3b, roughness: 0.6 }));
  collar.position.set(0, 3.75, 2.0); collar.rotation.x = 1.15;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.7, roughness: 0.3 }));
  bell.position.set(0, 3.2, 2.45);
  g.add(body, chest, neck, head, tail, collar, bell);
  g.userData = { head, legs, tail, bell };
  return g;
}

export function buildHerd(scene, herd) {
  const meshes = herd.deer.map(() => { const m = buildDeer(); scene.add(m); return m; });
  return meshes;
}

export function animateHerd(meshes, herd, t) {
  meshes.forEach((m, i) => {
    const d = herd.deer[i];
    const hop = d.state === 'happy' ? Math.abs(Math.sin(t * 7 + i)) * 0.7 : 0;
    m.position.set(d.x, groundHeight(d.x, d.z) + hop, d.z);
    m.rotation.y = d.heading;
    const stride = Math.min(d.speed / 6, 1.6);
    m.userData.legs.forEach((leg, li) => {
      leg.rotation.x = Math.sin(t * (4 + d.speed) + (li % 2) * Math.PI + i) * 0.55 * stride;
    });
    // Graze: head dips to the snow; alert/happy: head up.
    const dip = d.state === 'graze' ? 0.85 + Math.sin(t * 0.9 + d.seed) * 0.12 : 0;
    m.userData.head.rotation.x += (dip - m.userData.head.rotation.x) * 0.08;
    m.userData.tail.rotation.z = Math.sin(t * 6 + i * 2) * 0.4;
    m.userData.bell.position.y = 3.2 + Math.sin(t * 8 + i) * 0.05 * (1 + stride);
  });
}
