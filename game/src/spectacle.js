// Spectacle layer: celebration fireworks, drifting sky lanterns over the
// village and grotto, and spirit wisps wandering the dusk. Fireworks fire
// on quest completions, race finishes and shard achievements.
import * as THREE from 'three';
import { groundHeight, seededRandom } from './terrain.js';
import { softDiscTexture } from './sky.js';

export const FIREWORK_COLORS = [0xffd98a, 0x8ff5dd, 0xff8ab0, 0xb78bff, 0x7ac8ff, 0xffa04a];

// Pure burst simulation (testable): particles with gravity + drag.
export class FireworkBurst {
  constructor(x, y, z, color, rand = Math.random, n = 130) {
    this.color = color; this.age = 0; this.life = 2.6;
    this.p = [];
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, up = rand() * 2 - 1;
      const sp = 13 + rand() * 15, flat = Math.sqrt(1 - up * up);
      this.p.push({
        x, y, z,
        vx: Math.cos(a) * flat * sp, vy: up * sp + 4, vz: Math.sin(a) * flat * sp,
      });
    }
  }
  update(dt) {
    this.age += dt;
    for (const q of this.p) {
      q.vy -= 9.5 * dt;
      const drag = Math.exp(-dt * 0.9);
      q.vx *= drag; q.vy *= drag; q.vz *= drag;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    }
    return this.age < this.life;
  }
  get alpha() { return Math.max(0, 1 - this.age / this.life); }
}

export class Fireworks {
  constructor(scene) {
    this.scene = scene; this.bursts = []; this.launched = 0;
  }
  launch(x, y, z, count = 3) {
    for (let i = 0; i < count; i++) {
      const color = FIREWORK_COLORS[(this.launched + i) % FIREWORK_COLORS.length];
      const burst = new FireworkBurst(
        x + (Math.random() - 0.5) * 46, y + Math.random() * 22,
        z + (Math.random() - 0.5) * 46, color);
      const pos = new Float32Array(burst.p.length * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({
        color, size: 2.1, transparent: true, opacity: 1,
        depthWrite: false, blending: THREE.AdditiveBlending }));
      this.scene.add(pts);
      this.bursts.push({ burst, pts });
      this.launched++;
    }
  }
  update(dt) {
    this.bursts = this.bursts.filter(({ burst, pts }) => {
      const alive = burst.update(dt);
      const attr = pts.geometry.attributes.position;
      burst.p.forEach((q, i) => attr.setXYZ(i, q.x, q.y, q.z));
      attr.needsUpdate = true;
      pts.material.opacity = burst.alpha;
      if (!alive) { this.scene.remove(pts); pts.geometry.dispose(); }
      return alive;
    });
    return this.bursts.length;
  }
}

// Sky lanterns: warm paper lanterns endlessly rising over the village and
// the grotto, drifting with the evening wind, fading and relaunching.
export function buildSkyLanterns(scene, count = 26) {
  const rand = seededRandom(4242);
  const root = new THREE.Group();
  const lanterns = [];
  const paper = new THREE.MeshStandardMaterial({
    color: 0xffd9a0, emissive: 0xff9a3c, emissiveIntensity: 1.15,
    roughness: 0.9, transparent: true, opacity: 0.96 });
  const centres = [{ x: 150, z: 205 }, { x: 315, z: 118 }, { x: -185, z: 115 }];
  for (let i = 0; i < count; i++) {
    const c = centres[i % centres.length];
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.7, 10), paper);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDiscTexture(), color: 0xffb45e, transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(6.5, 6.5, 1);
    g.add(body, glow); root.add(g);
    lanterns.push({
      g, cx: c.x + (rand() - 0.5) * 90, cz: c.z + (rand() - 0.5) * 90,
      phase: rand(), speed: 0.011 + rand() * 0.009, sway: rand() * 9,
    });
  }
  scene.add(root);
  return lanterns;
}
export function animateSkyLanterns(lanterns, t) {
  for (const L of lanterns) {
    const h = (L.phase + t * L.speed) % 1;
    const baseY = groundHeight(L.cx, L.cz);
    L.g.position.set(
      L.cx + Math.sin(t * 0.24 + L.sway) * 7 + h * 34,
      baseY + 6 + h * 95,
      L.cz + Math.cos(t * 0.19 + L.sway) * 7 + h * 12);
    const fade = Math.sin(Math.min(1, h * 1.15) * Math.PI);
    L.g.scale.setScalar(0.8 + fade * 0.45);
    L.g.children[1].material.opacity = 0.14 + fade * 0.42;
    L.g.rotation.y = t * 0.3 + L.sway;
  }
}

// Spirit wisps: small aurora-coloured orbs wandering grotto / falls / lake.
export function buildWisps(scene, count = 42) {
  const rand = seededRandom(9911);
  const root = new THREE.Group();
  const wisps = [];
  const centres = [{ x: 318, z: 112 }, { x: -70, z: -140 }, { x: -195, z: 105 }, { x: 155, z: 200 }];
  const colors = [0x8ff5dd, 0xb78bff, 0x7ac8ff, 0xffd98a];
  for (let i = 0; i < count; i++) {
    const c = centres[i % centres.length];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDiscTexture(), color: colors[i % colors.length],
      transparent: true, opacity: 0.8, depthWrite: false,
      blending: THREE.AdditiveBlending }));
    const s = 1.6 + rand() * 2.2; sp.scale.set(s, s, 1);
    root.add(sp);
    wisps.push({
      sp, cx: c.x + (rand() - 0.5) * 70, cz: c.z + (rand() - 0.5) * 70,
      r: 6 + rand() * 16, speed: 0.25 + rand() * 0.5,
      phase: rand() * 9, bob: 0.7 + rand() * 1.1,
    });
  }
  scene.add(root);
  return wisps;
}
export function animateWisps(wisps, t) {
  for (const w of wisps) {
    const a = t * w.speed + w.phase;
    const x = w.cx + Math.cos(a) * w.r, z = w.cz + Math.sin(a * 1.13) * w.r;
    w.sp.position.set(x,
      groundHeight(x, z) + 3.2 + Math.sin(t * w.bob + w.phase) * 1.7, z);
    w.sp.material.opacity = 0.45 + 0.4 * Math.sin(t * 2.1 + w.phase * 3);
  }
}
