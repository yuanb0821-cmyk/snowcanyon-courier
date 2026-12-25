// Headless checks for the easter-egg hunt logic and morse lamp timing.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/eggs.test.mjs
import { PLACES } from '../game/src/terrain.js';
import {
  EGGS, EggHunt, EGG_FIND_RADIUS, EGG_NEAR_RADIUS, morseOn,
} from '../game/src/eggs.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}

console.log('egg catalogue');
{
  check('five eggs', EGGS.length === 5);
  check('unique ids', new Set(EGGS.map(e => e.id)).size === 5);
  check('every egg has name/found/near text',
    EGGS.every(e => e.name && e.found && e.near));
  check('static eggs sit off the route stops (exploration, not freebies)',
    EGGS.filter(e => !e.moving).every(e =>
      Object.values(PLACES).every(p => Math.hypot(e.x - p.x, e.z - p.z) > 40)));
  check('eggs inside the world', EGGS.every(e => Math.abs(e.x) < 440 && Math.abs(e.z) < 440));
}

console.log('hunt flow');
{
  const hunt = new EggHunt();
  const snow = EGGS[0];
  check('far away: no events', hunt.update({ x: 0, z: 0 }).length === 0);
  const near = hunt.update({ x: snow.x + EGG_NEAR_RADIUS - 5, z: snow.z });
  check('near whisper fires once',
    near.length === 1 && near[0].type === 'near'
    && hunt.update({ x: snow.x + 60, z: snow.z }).length === 0);
  const found = hunt.update({ x: snow.x + EGG_FIND_RADIUS - 2, z: snow.z });
  check('found event + counter',
    found.length === 1 && found[0].type === 'found'
    && found[0].count === 1 && hunt.label().includes('1/5'));
  check('found egg never re-fires', hunt.update({ x: snow.x, z: snow.z }).length === 0);
  // Moving egg (cat) uses live position override.
  const cat = EGGS.find(e => e.id === 'cat');
  check('cat not found at its catalogue spot when gondola is away',
    hunt.update({ x: cat.x, z: cat.z }, { cat: { x: 0, z: -300 } })
      .every(e => e.egg.id !== 'cat'));
  const catFound = hunt.update({ x: 10, z: -300 }, { cat: { x: 12, z: -298 } });
  check('cat found at live gondola position',
    catFound.some(e => e.type === 'found' && e.egg.id === 'cat'));
  // Collect the rest.
  for (const egg of EGGS) {
    if (!hunt.found.has(egg.id)) hunt.update({ x: egg.x, z: egg.z });
  }
  check('complete collection', hunt.complete && hunt.label().includes('全部找到'));
}

console.log('morse lamp');
{
  const samples = [];
  for (let t = 0; t < 12; t += 0.32) samples.push(morseOn(t) ? 1 : 0);
  check('lamp blinks (not stuck on/off)',
    samples.includes(1) && samples.includes(0));
  check('pattern repeats', morseOn(0.1) === morseOn(0.1 + 0.32 * 48));
}

console.log(`\neggs: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
