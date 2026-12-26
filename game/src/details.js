// Snowcanyon Courier — living-detail dressing pass.
// Small, readable props and ambient motion layered over the landmarks so
// every stop on the route feels inhabited: a crackling village campfire
// with rising sparks, laundry swaying on a line, the red post box, a
// hand-painted signpost, footprint and sled-track trails in the snow,
// glowing ice cracks and aurora reflections on the lake with a full
// ice-fishing kit, icicle curtains and expanding foam rings at the
// falls, bunting at the cable station, a beacon glow ring at the
// lighthouse, snow-capped boulders, and a Milky Way band with periodic
// shooting stars overhead. Pure helpers are exported for headless tests.
import * as THREE from 'three';
import { PLACES, groundHeight, seededRandom } from './terrain.js';
import { softDiscTexture } from './sky.js';

// ------------------------------------------------------------- pure helpers
// Alternating left/right footprints along a gentle curve.
export function footprintTrail(n = 26, stride = 2.1, sway = 3.2) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push({
      x: Math.sin(f * 2.4) * sway + (i % 2 ? 0.55 : -0.55),
      z: i * stride,
      side: i % 2 ? 1 : -1,
      angle: Math.cos(f * 2.4) * 0.35 + (i % 2 ? 0.12 : -0.12),
    });
  }
  return pts;
}

// Deterministic branching crack polylines radiating from a centre.
export function crackSegments(seed = 7, branches = 9) {
  const rand = seededRandom(seed);
  const segs = [];
  for (let b = 0; b < branches; b++) {
    let a = (b / branches) * Math.PI * 2 + rand() * 0.5;
    let x = 0, z = 0;
    const steps = 4 + Math.floor(rand() * 3);
    for (let s = 0; s < steps; s++) {
      const len = 5 + rand() * 7;
      const nx = x + Math.cos(a) * len, nz = z + Math.sin(a) * len;
      segs.push({ x1: x, z1: z, x2: nx, z2: nz, w: 1 - s / steps });
      x = nx; z = nz; a += (rand() - 0.5) * 0.55;
    }
  }
  return segs;
}

// One campfire spark: rises, drifts, shrinks and fades on a loop.
export function sparkState(i, t) {
  const cycle = (t * 0.32 + i * 0.618) % 1;
  return {
    cycle,
    y: cycle * 7.5,
    x: Math.sin(i * 12.9898) * 0.9 + cycle * Math.sin(t * 2.1 + i) * 1.4,
    z: Math.cos(i * 78.233) * 0.9 + cycle * 1.1,
    scale: 0.34 * (1 - cycle) + 0.05,
    opacity: Math.sin(cycle * Math.PI) * 0.95,
  };
}

// A shooting star crosses every ~9 s, visible for about a second.
export function shootingStar(t) {
  const cycle = (t % 9) / 9;
  const active = cycle > 0.06 && cycle < 0.17;
  const f = active ? (cycle - 0.06) / 0.11 : 0;
  return { active, f, x: -700 + f * 900, y: 620 - f * 260, z: -950 };
}

// Expanding foam ring at the falls pool.
export function foamRing(i, t) {
  const cycle = (t * 0.16 + i / 3) % 1;
  return { cycle, radius: 4 + cycle * 26, opacity: 0.5 * (1 - cycle) };
}

// ------------------------------------------------------------------ build
const wood = new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.95 });
const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1ead9, roughness: 0.88 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6a6e82, roughness: 0.95, flatShading: true });
const redMat = new THREE.MeshStandardMaterial({ color: 0xb23a30, roughness: 0.6 });

function box(w, h, d, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true;
  return m;
}
function groundY(x, z) { return groundHeight(x, z); }

export function buildDetails(scene) {
  const rand = seededRandom(20261226);
  const anim = { sparks: [], cloths: [], foam: [], flags: [], glows: [] };
  const disc = softDiscTexture('rgba(255,220,170,1)', 'rgba(255,220,170,0)');
  const v = PLACES.village;

  // ---- Village campfire: stone ring, log seats, flames, sparks, glow.
  {
    const cx = v.x - 9, cz = v.z - 4, cy = groundY(cx, cz);
    const g = new THREE.Group(); g.position.set(cx, cy, cz);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + rand() * 0.3), stoneMat);
      s.position.set(Math.cos(a) * 2.1, 0.35, Math.sin(a) * 2.1);
      s.rotation.set(rand() * 3, rand() * 3, rand() * 3); s.castShadow = true; g.add(s);
    }
    for (let i = 0; i < 5; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.6, 7), wood);
      const a = (i / 5) * Math.PI * 2;
      log.position.set(Math.cos(a) * 0.7, 0.55, Math.sin(a) * 0.7);
      log.rotation.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9); g.add(log);
    }
    for (const [lx, lz, ry] of [[-3.6, 0.4, 0.2], [3.4, -0.6, -0.3], [0.2, 3.8, 1.4]]) {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.4, 9), wood);
      seat.rotation.z = Math.PI / 2; seat.rotation.y = ry;
      seat.position.set(lx, 0.45, lz); seat.castShadow = true; g.add(seat);
      const cap = box(4.4, 0.16, 0.7, snowMat, lx, 0.9, lz, ry); g.add(cap);
    }
    const flameTex = softDiscTexture('rgba(255,190,90,1)', 'rgba(255,90,30,0)');
    for (let i = 0; i < 3; i++) {
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: flameTex, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.85,
      }));
      fl.position.set((rand() - 0.5) * 0.8, 1.5 + i * 0.55, (rand() - 0.5) * 0.8);
      fl.scale.set(2.6 - i * 0.6, 3.6 - i * 0.7, 1);
      fl.userData = { baseY: fl.position.y, phase: rand() * 9 };
      g.add(fl); anim.flags.push({ mesh: fl, kind: 'flame' });
    }
    const fireLight = new THREE.PointLight(0xff9a4d, 90, 46, 1.9);
    fireLight.position.set(0, 2.6, 0); g.add(fireLight);
    anim.glows.push({ light: fireLight, base: 90, phase: 1.7 });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(7.5, 24),
      new THREE.MeshBasicMaterial({ map: disc, transparent: true, opacity: 0.34, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.16; pool.renderOrder = 2; g.add(pool);
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: disc, color: 0xffc46b, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      sp.userData = { i }; g.add(sp); anim.sparks.push(sp);
    }
    // Kettle tripod over the fire.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 5), wood);
      leg.position.set(Math.cos(a) * 1.1, 1.7, Math.sin(a) * 1.1);
      leg.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42); g.add(leg);
    }
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c2f3a, roughness: 0.5, metalness: 0.6 }));
    kettle.position.y = 1.85; kettle.scale.y = 0.85; g.add(kettle);
    scene.add(g);
  }

  // ---- Laundry line between two poles: coloured cloths sway in the wind.
  {
    const ax = v.x - 20, az = v.z - 14, bx = v.x - 6, bz = v.z - 20;
    const ay = groundY(ax, az), by = groundY(bx, bz);
    for (const [px, pz, py] of [[ax, az, ay], [bx, bz, by]]) {
      scene.add(box(0.22, 5.6, 0.22, wood, px, py + 2.8, pz));
      scene.add(box(1.6, 0.16, 0.16, wood, px, py + 5.3, pz, 0.7));
      scene.add(box(0.4, 0.2, 0.4, snowMat, px, py + 5.7, pz));
    }
    const topA = new THREE.Vector3(ax, ay + 5.3, az);
    const topB = new THREE.Vector3(bx, by + 5.3, bz);
    const wirePts = [];
    for (let i = 0; i <= 20; i++) {
      const f = i / 20, p = topA.clone().lerp(topB, f);
      p.y -= Math.sin(f * Math.PI) * 0.9; wirePts.push(p);
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePts),
      new THREE.LineBasicMaterial({ color: 0x2c2438 })));
    const clothCols = [0xe85d3d, 0xf2e3c8, 0x7fd4c0, 0xf2a7c3, 0xa7c8f2, 0xffd98a];
    const dir = topB.clone().sub(topA); const yaw = Math.atan2(dir.x, dir.z) + Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const f = 0.12 + i * 0.15;
      const p = topA.clone().lerp(topB, f); p.y -= Math.sin(f * Math.PI) * 0.9;
      const pivot = new THREE.Group(); pivot.position.copy(p); pivot.rotation.y = yaw;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1, 6, 4),
        new THREE.MeshStandardMaterial({ color: clothCols[i], side: THREE.DoubleSide, roughness: 0.95 }));
      cloth.position.y = -1.1; cloth.castShadow = true; pivot.add(cloth);
      pivot.userData = { phase: i * 1.3 };
      scene.add(pivot); anim.cloths.push(pivot);
    }
  }

  // ---- Red post box + hand-painted signpost at the village crossroads.
  {
    const mx = v.x - 4, mz = v.z + 6, my = groundY(mx, mz);
    const g = new THREE.Group(); g.position.set(mx, my, mz); g.rotation.y = 0.5;
    g.add(box(0.24, 2.2, 0.24, wood, 0, 1.1, 0));
    g.add(box(1.5, 1.1, 1.0, redMat, 0, 2.7, 0));
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.5, 12, 1, false, 0, Math.PI), redMat);
    lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = 3.25; g.add(lid);
    g.add(box(1.56, 0.16, 1.06, snowMat, 0, 3.62, 0));
    g.add(box(0.9, 0.14, 0.06, wood, 0, 3.0, 0.53)); // letter slot
    const flag = box(0.1, 0.9, 0.34, new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.7 }), 0.82, 3.3, 0);
    g.add(flag); anim.flags.push({ mesh: flag, kind: 'mailflag' });
    scene.add(g);

    const sx = v.x - 12, sz = v.z + 14, sy = groundY(sx, sz);
    const sg = new THREE.Group(); sg.position.set(sx, sy, sz);
    sg.add(box(0.3, 6.4, 0.3, wood, 0, 3.2, 0));
    sg.add(box(0.5, 0.24, 0.5, snowMat, 0, 6.55, 0));
    const signs = [
      ['冰湖 Ice Lake →', 5.6, -0.9], ['← 瀑布 Veil Falls', 4.7, 0.7],
      ['缆车站 Cable →', 3.8, -2.2], ['← 灯塔 Lighthouse', 2.9, 1.9],
    ];
    for (const [text, hy, ry] of signs) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#5d3d28'; ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 5; ctx.strokeRect(6, 6, 500, 84);
      ctx.fillStyle = '#fff3d8'; ctx.font = 'bold 44px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 50);
      const tex = new THREE.CanvasTexture(cv);
      const board = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.85, 0.14),
        [wood, wood, wood, wood,
         new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }),
         new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })]);
      board.position.set(Math.sin(ry) * 1.6, hy, Math.cos(ry) * 1.6);
      board.rotation.y = ry; board.castShadow = true; sg.add(board);
    }
    scene.add(sg);
  }

  // ---- Footprint trail + sled tracks pressed into the village snow.
  {
    const printMat = new THREE.MeshStandardMaterial({ color: 0xb9a8c8, roughness: 1 });
    const prints = footprintTrail(30, 2.0, 3.0);
    for (const p of prints) {
      const x = v.x - 16 + p.x, z = v.z + 26 - p.z;
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 10), printMat);
      m.scale.set(0.75, 1.35, 1); m.rotation.x = -Math.PI / 2; m.rotation.z = p.angle;
      m.position.set(x, groundY(x, z) + 0.12, z); m.receiveShadow = true; scene.add(m);
    }
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xa99ac0, roughness: 1 });
    for (const off of [-0.85, 0.85]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const x = v.x + 18 - f * 46 + Math.sin(f * 3.1) * 5 + off;
        const z = v.z + 16 + f * 40;
        pts.push(new THREE.Vector3(x, groundY(x, z) + 0.13, z));
      }
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.13, 5), trackMat);
      tube.scale.y = 0.35; scene.add(tube);
    }
  }

  // ---- Ice lake: glowing cracks, aurora reflections, fishing kit.
  {
    const L = PLACES.lake, iceY = -5.3;
    const crackMat = new THREE.LineBasicMaterial({
      color: 0x9fe8ff, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    for (const [cx, cz, seed] of [[L.x - 6, L.z - 4, 7], [L.x + 26, L.z + 18, 21], [L.x - 34, L.z + 26, 33]]) {
      const pts = [];
      for (const s of crackSegments(seed, 9)) {
        pts.push(new THREE.Vector3(cx + s.x1, iceY + 0.06, cz + s.z1));
        pts.push(new THREE.Vector3(cx + s.x2, iceY + 0.06, cz + s.z2));
      }
      const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), crackMat);
      lines.renderOrder = 3; scene.add(lines);
    }
    anim.flags.push({ mesh: crackMat, kind: 'crackmat' });
    // Aurora reflection streaks shimmering on the mirror ice.
    const streakCols = [0x3fe8b0, 0x7fd4ff, 0xf2a7c3];
    for (let i = 0; i < 7; i++) {
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(3 + rand() * 4, 46 + rand() * 40),
        new THREE.MeshBasicMaterial({
          map: disc, color: streakCols[i % 3], transparent: true, opacity: 0.16,
          depthWrite: false, blending: THREE.AdditiveBlending,
        }));
      streak.rotation.x = -Math.PI / 2; streak.rotation.z = 0.5 + (rand() - 0.5) * 0.3;
      streak.position.set(L.x - 40 + i * 13 + rand() * 6, iceY + 0.09, L.z - 16 + rand() * 30);
      streak.renderOrder = 3;
      streak.userData = { phase: rand() * 9 };
      scene.add(streak); anim.flags.push({ mesh: streak, kind: 'streak' });
    }
    // Ice-fishing kit: glowing hole, stool, rod, bucket, caught fish.
    const fx = L.x + 14, fz = L.z - 18;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x2e7fa8 }));
    hole.rotation.x = -Math.PI / 2; hole.position.set(fx, iceY + 0.05, fz); scene.add(hole);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.22, 8, 22), snowMat);
    rim.rotation.x = Math.PI / 2; rim.position.set(fx, iceY + 0.12, fz); scene.add(rim);
    const stool = box(1.3, 0.18, 1.3, wood, fx + 2.6, iceY + 1.0, fz + 0.6, 0.4); scene.add(stool);
    for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]])
      scene.add(box(0.14, 1.0, 0.14, wood, fx + 2.6 + ox, iceY + 0.5, fz + 0.6 + oz));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 5.2, 5), wood);
    rod.position.set(fx + 1.6, iceY + 1.9, fz + 0.3); rod.rotation.z = 0.95; rod.rotation.y = 0.3;
    scene.add(rod);
    const linePts = [new THREE.Vector3(fx + 0.1, iceY + 3.1, fz + 0.15),
                     new THREE.Vector3(fx, iceY + 0.1, fz)];
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePts),
      new THREE.LineBasicMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.8 })));
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 1.15, 14),
      new THREE.MeshStandardMaterial({ color: 0x3d6e8a, roughness: 0.55, metalness: 0.4 }));
    bucket.position.set(fx + 3.4, iceY + 0.6, fz - 1.4); bucket.castShadow = true; scene.add(bucket);
    for (let i = 0; i < 3; i++) {
      const fish = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 8),
        new THREE.MeshStandardMaterial({ color: 0xbcd6e8, roughness: 0.35, metalness: 0.5 }));
      fish.position.set(fx - 2.4 + i * 0.8, iceY + 0.22, fz + 2.2 + (i % 2) * 0.5);
      fish.rotation.set(Math.PI / 2, 0, rand() * 3); scene.add(fish);
    }
    const lampGlow = new THREE.PointLight(0xffb45e, 40, 30, 1.9);
    lampGlow.position.set(fx + 2.6, iceY + 2.2, fz + 0.6); scene.add(lampGlow);
    anim.glows.push({ light: lampGlow, base: 40, phase: 4.2 });
  }

  // ---- Waterfall: icicle curtains on the cliff + expanding foam rings.
  {
    const f = PLACES.waterfall, fy = groundY(f.x, f.z);
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xcfe8f8, roughness: 0.25, transparent: true, opacity: 0.92, flatShading: true,
    });
    for (let i = 0; i < 34; i++) {
      const len = 2.2 + rand() * 5.5;
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.32 + rand() * 0.4, len, 6), iceMat);
      const spread = (rand() - 0.5) * 30;
      ic.position.set(f.x - 26 - rand() * 6, fy + 34 - len / 2 - rand() * 8, f.z + spread);
      ic.rotation.x = Math.PI; ic.castShadow = true; scene.add(ic);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 40),
        new THREE.MeshBasicMaterial({
          color: 0xeaf6ff, transparent: true, opacity: 0.4,
          depthWrite: false, side: THREE.DoubleSide,
        }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(f.x - 8, fy + 0.75, f.z);
      ring.renderOrder = 3; ring.userData = { i };
      scene.add(ring); anim.foam.push(ring);
    }
    // Frozen spray mounds around the pool edge.
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2, r = 24 + rand() * 12;
      const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
      const mound = new THREE.Mesh(new THREE.SphereGeometry(1.6 + rand() * 2.2, 12, 9), snowMat);
      mound.scale.y = 0.55; mound.position.set(x, groundY(x, z) + 0.4, z);
      mound.castShadow = true; scene.add(mound);
    }
  }

  // ---- Cable station bunting + lighthouse beacon glow ring.
  {
    const cb = PLACES.cable, cy = groundY(cb.x, cb.z);
    const cols = [0xe85d3d, 0xffd98a, 0x7fd4c0, 0xf2a7c3];
    for (let s = 0; s < 3; s++) {
      const a0 = s * 2.1 + 0.4;
      const pA = new THREE.Vector3(cb.x + Math.cos(a0) * 16, cy + 9.5, cb.z + Math.sin(a0) * 16);
      const pB = new THREE.Vector3(cb.x + Math.cos(a0 + 1.5) * 16, cy + 9.5, cb.z + Math.sin(a0 + 1.5) * 16);
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const f = i / 16, p = pA.clone().lerp(pB, f);
        p.y -= Math.sin(f * Math.PI) * 2.4; pts.push(p);
        if (i > 0 && i < 16) {
          const tri = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.25, 3),
            new THREE.MeshStandardMaterial({ color: cols[i % 4], side: THREE.DoubleSide, roughness: 0.9 }));
          tri.position.copy(p); tri.position.y -= 0.62; tri.rotation.x = Math.PI;
          tri.userData = { phase: i * 0.7 + s };
          scene.add(tri); anim.flags.push({ mesh: tri, kind: 'bunting' });
        }
      }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x2c2438 })));
    }
    const lh = PLACES.lighthouse, ly = groundY(lh.x, lh.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(9, 13.5, 44),
      new THREE.MeshBasicMaterial({
        map: disc, color: 0xffd98a, transparent: true, opacity: 0.4,
        depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(lh.x, ly + 0.35, lh.z);
    ring.renderOrder = 3; scene.add(ring);
    anim.flags.push({ mesh: ring, kind: 'beaconring' });
    // Prayer-flag string from the lighthouse door to a cairn.
    const cairnX = lh.x + 22, cairnZ = lh.z + 14;
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 - i * 0.2), stoneMat);
      st.position.set(cairnX, groundY(cairnX, cairnZ) + 0.6 + i * 0.95, cairnZ);
      st.rotation.y = rand() * 3; st.castShadow = true; scene.add(st);
    }
    scene.add(box(1.1, 0.2, 1.1, snowMat, cairnX, groundY(cairnX, cairnZ) + 4.35, cairnZ));
    const pA = new THREE.Vector3(lh.x + 4, ly + 11, lh.z + 3);
    const pB = new THREE.Vector3(cairnX, groundY(cairnX, cairnZ) + 4.4, cairnZ);
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const f = i / 18, p = pA.clone().lerp(pB, f);
      p.y -= Math.sin(f * Math.PI) * 2.0; pts.push(p);
      if (i > 0 && i < 18 && i % 2 === 0) {
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85),
          new THREE.MeshStandardMaterial({ color: cols[i % 4], side: THREE.DoubleSide, roughness: 0.95 }));
        flag.position.copy(p); flag.position.y -= 0.45;
        flag.userData = { phase: i * 0.9 };
        scene.add(flag); anim.flags.push({ mesh: flag, kind: 'prayer' });
      }
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x2c2438 })));
  }

  // ---- Snow-capped boulders + sapling pines scattered near the route.
  {
    const spots = [
      [96, 168], [60, 120], [-30, 60], [-120, 40], [-150, -60], [-40, -90],
      [80, -20], [150, -110], [-190, -200], [-120, -240], [30, 250], [210, 130],
    ];
    for (const [x, z] of spots) {
      const y = groundY(x, z), s = 1.8 + rand() * 2.6;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s), stoneMat);
      rock.position.set(x, y + s * 0.45, z);
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      rock.castShadow = true; scene.add(rock);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.82, 12, 8), snowMat);
      cap.scale.y = 0.38; cap.position.set(x, y + s * 1.12, z); scene.add(cap);
      for (let i = 0; i < 2; i++) {
        const tx = x + 4 + rand() * 6, tz = z + (rand() - 0.5) * 8, ty = groundY(tx, tz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 6), wood);
        trunk.position.set(tx, ty + 0.8, tz); scene.add(trunk);
        for (let tier = 0; tier < 3; tier++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5 - tier * 0.38, 1.9, 8),
            new THREE.MeshStandardMaterial({ color: 0x2e5d4e, roughness: 0.95, flatShading: true }));
          cone.position.set(tx, ty + 2.0 + tier * 1.15, tz); cone.castShadow = true; scene.add(cone);
          const dust = new THREE.Mesh(new THREE.ConeGeometry(1.1 - tier * 0.3, 0.7, 8), snowMat);
          dust.position.set(tx, ty + 2.55 + tier * 1.15, tz); scene.add(dust);
        }
      }
    }
  }

  // ---- Milky Way band + shooting star overhead.
  {
    const starCount = 900;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const f = rand();
      const along = -1100 + f * 2200;
      const spread = (rand() + rand() + rand() - 1.5) * 130;
      pos[i * 3] = along * 0.82 + spread * 0.4;
      pos[i * 3 + 1] = 560 + f * 420 + spread;
      pos[i * 3 + 2] = -1050 + spread * 0.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const milky = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xdce8ff, size: 2.6, sizeAttenuation: false,
      transparent: true, opacity: 0.75, depthWrite: false,
    }));
    scene.add(milky);
    const meteor = new THREE.Sprite(new THREE.SpriteMaterial({
      map: disc, color: 0xffffff, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    meteor.scale.set(90, 7, 1); meteor.material.rotation = -0.28;
    scene.add(meteor);
    anim.flags.push({ mesh: meteor, kind: 'meteor' });
  }

  return anim;
}

export function animateDetails(anim, t) {
  for (const sp of anim.sparks) {
    const s = sparkState(sp.userData.i, t);
    sp.position.set(s.x, 1.2 + s.y, s.z);
    sp.scale.setScalar(s.scale);
    sp.material.opacity = s.opacity;
  }
  for (const pivot of anim.cloths) {
    pivot.rotation.x = Math.sin(t * 1.6 + pivot.userData.phase) * 0.22;
    pivot.rotation.z = Math.sin(t * 1.1 + pivot.userData.phase * 2) * 0.07;
  }
  for (const ring of anim.foam) {
    const s = foamRing(ring.userData.i, t);
    ring.scale.setScalar(s.radius);
    ring.material.opacity = s.opacity;
  }
  for (const g of anim.glows) {
    g.light.intensity = g.base * (0.88 + 0.12 * Math.sin(t * 7 + g.phase)
      + 0.06 * Math.sin(t * 13.7 + g.phase * 2));
  }
  for (const item of anim.flags) {
    const m = item.mesh;
    if (item.kind === 'flame') {
      const f = 1 + Math.sin(t * 9 + m.userData.phase) * 0.14;
      m.scale.y = (3.6 - (m.userData.baseY - 1.5) * 1.27) * f;
      m.material.opacity = 0.72 + Math.sin(t * 11 + m.userData.phase) * 0.16;
    } else if (item.kind === 'mailflag') {
      m.rotation.z = Math.sin(t * 2.4) * 0.1;
    } else if (item.kind === 'crackmat') {
      m.opacity = 0.6 + Math.sin(t * 1.8) * 0.2;
    } else if (item.kind === 'streak') {
      m.material.opacity = 0.12 + 0.07 * Math.sin(t * 0.9 + m.userData.phase);
    } else if (item.kind === 'bunting' || item.kind === 'prayer') {
      m.rotation.y = Math.sin(t * 2.2 + m.userData.phase) * 0.55;
    } else if (item.kind === 'beaconring') {
      m.material.opacity = 0.3 + 0.14 * Math.sin(t * 1.4);
      const s = 1 + Math.sin(t * 1.4) * 0.05; m.scale.set(s, s, 1);
    } else if (item.kind === 'meteor') {
      const s = shootingStar(t);
      m.visible = s.active;
      if (s.active) {
        m.position.set(s.x, s.y, s.z);
        m.material.opacity = Math.sin(s.f * Math.PI) * 0.95;
      }
    }
  }
}
