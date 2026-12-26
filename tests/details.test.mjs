// Headless checks: living-detail helpers (footprints, ice cracks, sparks,
// shooting star, foam rings) behind details.js dressing.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/details.test.mjs
import {
  footprintTrail, crackSegments, sparkState, shootingStar, foamRing,
} from '../game/src/details.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}

console.log('footprint trail');
{
  const pts = footprintTrail(30, 2.0, 3.0);
  check('30 prints', pts.length === 30);
  check('sides alternate', pts.every((p, i) => p.side === (i % 2 ? 1 : -1)));
  check('trail advances monotonically', pts.every((p, i) => i === 0 || p.z > pts[i - 1].z));
  check('prints stay near the path centre', pts.every(p => Math.abs(p.x) < 4.2));
}

console.log('ice cracks');
{
  const segs = crackSegments(7, 9);
  check('branches produce many segments', segs.length >= 36, String(segs.length));
  check('deterministic for a seed',
    JSON.stringify(crackSegments(7, 9)) === JSON.stringify(segs));
  check('different seed, different cracks',
    JSON.stringify(crackSegments(21, 9)) !== JSON.stringify(segs));
  check('segments stay on the lake disc',
    segs.every(s => Math.hypot(s.x2, s.z2) < 62));
  check('width tapers outward', segs.every(s => s.w > 0 && s.w <= 1));
}

console.log('campfire sparks');
{
  let ok = true;
  for (let i = 0; i < 26; i++) for (const t of [0, 1.3, 7.9, 42]) {
    const s = sparkState(i, t);
    if (!(s.cycle >= 0 && s.cycle < 1 && s.y >= 0 && s.y <= 7.5
      && s.opacity >= 0 && s.opacity <= 0.95 && s.scale > 0)) ok = false;
  }
  check('sparks stay in bounds over time', ok);
  const a = sparkState(3, 0), b = sparkState(3, 1.0);
  check('sparks rise and fade through the cycle', b.cycle !== a.cycle);
}

console.log('shooting star + foam rings');
{
  check('inactive most of the cycle', !shootingStar(4).active && !shootingStar(8).active);
  const mid = shootingStar(9 * 0.115);
  check('active mid-window, fraction in range', mid.active && mid.f > 0 && mid.f < 1);
  check('crosses the sky left to right',
    shootingStar(9 * 0.08).x < shootingStar(9 * 0.15).x);
  const r0 = foamRing(0, 0), r1 = foamRing(0, 2);
  check('foam ring expands', r1.radius > r0.radius);
  check('foam ring fades as it grows', r1.opacity < r0.opacity);
  check('three rings are phase-offset',
    foamRing(0, 0).cycle !== foamRing(1, 0).cycle
    && foamRing(1, 0).cycle !== foamRing(2, 0).cycle);
}

console.log(`\ndetails: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
