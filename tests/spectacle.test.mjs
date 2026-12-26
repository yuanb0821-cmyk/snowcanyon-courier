// Headless checks: firework burst simulation + colours.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/spectacle.test.mjs
import { FireworkBurst, FIREWORK_COLORS } from '../game/src/spectacle.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}

// Deterministic rand for stable physics checks.
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

console.log('fireworks');
{
  check('six celebration colours', FIREWORK_COLORS.length === 6);
  const b = new FireworkBurst(0, 60, 0, 0xffd98a, seeded(7));
  check('130 particles spawned at origin',
    b.p.length === 130 && b.p.every(q => q.x === 0 && q.y === 60 && q.z === 0));
  check('starts fully bright', b.alpha === 1);
  let alive = true;
  for (let i = 0; i < 20; i++) alive = b.update(0.05);
  const spread = Math.max(...b.p.map(q => Math.hypot(q.x, q.z)));
  check('burst expands outward', spread > 8, 'spread=' + spread.toFixed(1));
  check('still alive at 1s, fading', alive && b.alpha < 0.65 && b.alpha > 0.3);
  const meanY = () => b.p.reduce((a, q) => a + q.y, 0) / b.p.length;
  const y1 = meanY();
  for (let i = 0; i < 20; i++) b.update(0.05);
  check('gravity pulls sparks down', meanY() < y1,
    `meanY ${y1.toFixed(1)} -> ${meanY().toFixed(1)}`);
  for (let i = 0; i < 40; i++) alive = b.update(0.05);
  check('burst dies after its life', !alive && b.alpha === 0);
  const b2 = new FireworkBurst(100, 40, -50, 0x8ff5dd, seeded(3), 40);
  check('custom particle count + origin', b2.p.length === 40
    && b2.p[0].x === 100 && b2.p[0].z === -50);
}

console.log(`\nspectacle: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
