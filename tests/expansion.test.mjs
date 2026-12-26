// Headless checks: day cycle, aurora shard hunt, grotto region anchors.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/expansion.test.mjs
import { groundHeight, PLACES } from '../game/src/terrain.js';
import {
  DayCycle, DAY_CYCLE_SECONDS, SHARDS, SHARD_ACHIEVEMENTS, ShardHunt,
} from '../game/src/expansion.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}

console.log('day cycle');
{
  const d = new DayCycle();
  check('opens on dusk', d.phase === 'dusk' && d.label.includes('黄昏'));
  check('dusk sun strong, aurora gentle', d.sunAmt > 0.8 && d.auroraAmt < 1.1);
  d.t = DAY_CYCLE_SECONDS * 0.52;
  check('deep night phase', d.phase === 'night' && d.nightAmt === 1);
  check('night: sun dim, aurora blazing', d.sunAmt < 0.25 && d.auroraAmt > 1.4);
  const L = d.lighting();
  check('night lighting rig', L.sun < 1 && L.auroraLight > 1.2 && L.fog.b > L.fog.r);
  d.t = DAY_CYCLE_SECONDS * 0.88;
  check('dawn phase', d.phase === 'dawn' && d.nightAmt < 0.6);
  const d2 = new DayCycle(100, 0.99);
  d2.update(5);
  check('cycle wraps', d2.frac < 0.1 && d2.phase === 'dusk');
  const mono = new DayCycle();
  let prev = -1, ok = true;
  for (let f = 0.1; f <= 0.52; f += 0.04) {
    mono.t = DAY_CYCLE_SECONDS * f;
    if (mono.nightAmt < prev - 1e-9) ok = false;
    prev = mono.nightAmt;
  }
  check('night falls monotonically into deep night', ok);
}

console.log('aurora shards');
{
  check('twelve shards across regions', SHARDS.length === 12);
  check('shards inside world bounds',
    SHARDS.every(s => Math.abs(s.x) < 450 && Math.abs(s.z) < 450));
  check('achievements at 4/8/12',
    SHARD_ACHIEVEMENTS.map(a => a.at).join(',') === '4,8,12');
  const hunt = new ShardHunt();
  check('far away collects nothing',
    hunt.update({ x: 0, y: 0, z: 0 }) === null && hunt.count === 0);
  const at = i => ({ x: SHARDS[i].x, y: groundHeight(SHARDS[i].x, SHARDS[i].z) + SHARDS[i].h, z: SHARDS[i].z });
  const e1 = hunt.update(at(0));
  check('collect grotto heart', e1?.type === 'shard' && e1.count === 1 && !e1.achievement);
  check('same shard twice does not recount', hunt.update(at(0)) === null && hunt.count === 1);
  let ev = null;
  for (const i of [1, 2, 3]) ev = hunt.update(at(i));
  check('fourth shard earns achievement', ev?.achievement?.at === 4);
  for (const i of [4, 5, 6, 7, 8, 9, 10]) ev = hunt.update(at(i));
  check('label tracks progress', hunt.label().includes('11/12'));
  ev = hunt.update(at(11));
  check('final shard completes set + top achievement',
    ev?.count === 12 && ev?.achievement?.title.includes('极光信使'));
  check('nearest is null when complete', hunt.nearest({ x: 0, z: 0 }) === null);
  const h2 = new ShardHunt();
  check('nearest points at a real shard', h2.nearest({ x: 320, z: 110 })?.dist === 0);
}

console.log('grotto region');
{
  check('grotto is sixth place', PLACES.grotto?.cn === '冰洞温泉'
    && Object.keys(PLACES).length === 6);
  const h = groundHeight(PLACES.grotto.x, PLACES.grotto.z);
  check('grotto shelf flattened', Math.abs(h - 22) < 0.01, 'h=' + h);
  const rim = groundHeight(PLACES.grotto.x + 55, PLACES.grotto.z);
  check('shelf edge stays walkable', Math.abs(rim - 22) < 6, 'rim=' + rim);
}

console.log(`\nexpansion: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
