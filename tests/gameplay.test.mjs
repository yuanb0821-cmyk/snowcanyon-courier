// Headless checks: ring race, weather cycle, reindeer herd.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/gameplay.test.mjs
import { groundHeight } from '../game/src/terrain.js';
import {
  RINGS, RingRace, ringGrade, WeatherCycle, WEATHERS,
  Herd, DEER_COUNT, BOOST_SECONDS,
} from '../game/src/gameplay.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}
const atRing = i => ({ x: RINGS[i].x, y: groundHeight(RINGS[i].x, RINGS[i].z) + RINGS[i].h - 2, z: RINGS[i].z });

console.log('ring race');
{
  check('eight rings, mix of ground and sky gates',
    RINGS.length === 8 && RINGS.some(r => r.h >= 24) && RINGS.some(r => r.h <= 10));
  const race = new RingRace();
  check('far from ring: no event', race.update({ x: 0, y: 0, z: 0 }, 0) === null && !race.active);
  check('out-of-order ring does not count', race.update(atRing(3), 5) === null && race.next === 0);
  const e1 = race.update(atRing(0), 10);
  check('first ring starts clock', e1?.type === 'ring' && race.active && race.elapsed(25) === 15);
  let ev = null;
  for (let i = 1; i < 8; i++) ev = race.update(atRing(i), 10 + i * 15);
  check('finish event with grade + best', ev?.type === 'race-finish' && ev.seconds === 105
    && ev.grade === 'S' && ev.isBest && race.best === 105);
  check('label shows grade and best', race.label(200).includes('S') && race.label(200).includes('105'));
  check('grades scale', ringGrade(100) === 'S' && ringGrade(200) === 'A'
    && ringGrade(280) === 'B' && ringGrade(999) === 'C');
  race.reset();
  check('reset clears run, keeps best', !race.active && race.next === 0 && race.best === 105);
}

console.log('weather cycle');
{
  const w = new WeatherCycle(70);
  check('starts clear', w.current === 'clear' && w.spec.fogFar === WEATHERS.clear.fogFar);
  check('no front before period', w.update(69) === null);
  check('front rolls to snowfall', w.update(1.5) === 'snowfall');
  w.update(4);
  check('blend eases fog instead of snapping',
    w.blended().fogFar < WEATHERS.clear.fogFar && w.blended().fogFar > WEATHERS.snowfall.fogFar);
  w.update(70);
  check('then blizzard', w.current === 'blizzard');
  for (let i = 0; i < 10; i++) w.update(1);
  check('blizzard fog closes in', w.blended().fogFar <= 400 && w.blended().snow > 1.4);
  const g = w.gustForce(3, 'glide');
  check('blizzard shoves glider', Math.abs(g.x) > 3);
  check('no gust on foot', w.gustForce(3, 'walk').x === 0);
}

console.log('reindeer herd');
{
  const herd = new Herd();
  check('six deer', herd.deer.length === DEER_COUNT);
  check('feed from far away fails', herd.feed({ x: -300, z: -300 }, 0) === null);
  const d0 = herd.deer[0];
  const ev = herd.feed({ x: d0.x + 3, z: d0.z }, 100);
  check('feed event + count', ev?.type === 'fed' && ev.count === 1 && herd.fedCount === 1);
  check('boost active then expires',
    herd.boostScale(100 + BOOST_SECONDS - 1) > 1.4
    && herd.boostScale(100 + BOOST_SECONDS + 1) === 1);
  check('label shows progress + boost', herd.label(101).includes('1/6') && herd.label(101).includes('祝福'));
  const before = herd.deer.map(d => [d.x, d.z]);
  for (let i = 0; i < 120; i++) herd.update(0.1, i * 0.1, { x: -300, z: -300 }, 0);
  check('herd wanders but stays on flats',
    herd.deer.some((d, i) => Math.hypot(d.x - before[i][0], d.z - before[i][1]) > 1)
    && herd.deer.every(d => d.x >= -60 && d.x <= 110 && d.z >= 40 && d.z <= 190));
  const d1 = herd.deer[1];
  herd.update(0.1, 50, { x: d1.x + 5, z: d1.z }, 40);
  check('fast approach startles unfed deer', d1.state === 'flee');
}

console.log(`\ngameplay: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
