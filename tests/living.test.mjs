// Headless checks: villager side quests/dialogue, thermals, soak, codex.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/living.test.mjs
import {
  VILLAGERS, SideQuests, THERMALS, thermalLift, inThermal,
  SpringSoak, POOLS, buildCodex, codexSummary,
} from '../game/src/living.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}

console.log('villagers & side quests');
{
  check('four villagers with quests', VILLAGERS.length === 4
    && VILLAGERS.every(v => v.greet.length >= 2 && v.thanks.length >= 2 && v.itemAt));
  const q = new SideQuests();
  check('far away talks to nobody', q.talk({ x: 0, z: 0 }) === null);
  const g = VILLAGERS[0];
  const accept = q.talk({ x: g.x + 3, z: g.z }, 10);
  check('talk accepts quest with dialogue', accept?.event === 'accept'
    && accept.lines === g.greet && q.state.get(g.id) === 'active');
  check('objective points at item', q.objective()?.x === g.itemAt.x
    && q.objective().label.includes(g.item));
  check('talk again reminds', q.talk({ x: g.x, z: g.z })?.event === 'remind');
  check('item not fetched from afar', q.update({ x: 0, z: 0 }) === null);
  const got = q.update({ x: g.itemAt.x, z: g.itemAt.z });
  check('walking over item fetches it', got?.type === 'fetched'
    && q.state.get(g.id) === 'fetched');
  check('objective now return to villager', q.objective()?.x === g.x);
  const done = q.talk({ x: g.x, z: g.z }, 100);
  check('return completes + blessing', done?.event === 'complete'
    && q.doneCount === 1 && q.blessingScale(105) === 1.3
    && q.blessingScale(200) === 1);
  check('done villager chats', q.talk({ x: g.x, z: g.z })?.event === 'chat');
  check('label tracks progress', q.label().includes('1/4'));
  // All four completable end to end.
  const q2 = new SideQuests();
  for (const v of VILLAGERS) {
    q2.talk({ x: v.x, z: v.z }, 0);
    q2.update({ x: v.itemAt.x, z: v.itemAt.z });
    q2.talk({ x: v.x, z: v.z }, 0);
  }
  check('all four side quests completable', q2.doneCount === 4
    && q2.objective() === null);
}

console.log('thermals');
{
  check('six thermal columns', THERMALS.length === 6);
  const t = THERMALS[0];
  check('glide centre lift strong', thermalLift({ x: t.x, y: 80, z: t.z }, 'glide') > 12);
  check('lift fades to edge', thermalLift({ x: t.x + t.r - 1, y: 80, z: t.z }, 'glide')
    < thermalLift({ x: t.x, y: 80, z: t.z }, 'glide'));
  check('no lift on foot / sled', thermalLift({ x: t.x, y: 0, z: t.z }, 'walk') === 0
    && thermalLift({ x: t.x, y: 0, z: t.z }, 'snowmobile') === 0);
  check('no lift outside', !inThermal({ x: 0, y: 50, z: -400 }, 'glide'));
  check('grotto steam column over pools',
    inThermal({ x: POOLS[0].x, y: 60, z: POOLS[0].z }, 'glide'));
}

console.log('hot spring soak');
{
  const s = new SpringSoak();
  check('far from pools no soak', s.soak({ x: 0, z: 0 }, 0) === null);
  const ev = s.soak({ x: POOLS[0].x, z: POOLS[0].z }, 10);
  check('soak grants warm buff', ev?.type === 'soak' && s.scale(20) === 1.35
    && s.scale(100) === 1 && s.label(20).includes('温泉'));
  check('cooldown blocks re-soak', s.soak({ x: POOLS[0].x, z: POOLS[0].z }, 25) === null);
  check('soak again after cooldown', s.soak({ x: POOLS[0].x, z: POOLS[0].z }, 45)?.count === 2);
}

console.log('codex');
{
  const fresh = buildCodex({ legsDone: 0, raceBest: null, shards: 0, eggs: 0,
    sideDone: 0, deerFed: 0, soaks: 0, thermalRides: 0 });
  check('eleven codex entries, none done fresh', fresh.length === 11
    && fresh.every(x => !x.done));
  const full = buildCodex({ legsDone: 5, raceBest: 88.4, shards: 12, eggs: 5,
    sideDone: 4, deerFed: 6, soaks: 1, thermalRides: 2, fishSpecies: 5, letters: 6, storms: 1 });
  check('all done when stats complete', full.every(x => x.done)
    && codexSummary(full).includes('11/11'));
  const mid = buildCodex({ legsDone: 3, raceBest: null, shards: 5, eggs: 2,
    sideDone: 1, deerFed: 6, soaks: 0, thermalRides: 1 });
  check('progress clamps + partial done', mid[0].cur === 3 && !mid[0].done
    && mid.find(x => x.name === '驯鹿之友').done
    && codexSummary(mid).includes('2/11'));
}

console.log(`\nliving: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
