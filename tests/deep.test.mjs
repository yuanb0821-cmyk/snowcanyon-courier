// Depth round: ice fishing, aurora storm, lost letters.
import assert from 'node:assert';
import {
  IceFishing, FISHING_SPOT, FISH_SPECIES,
  AuroraStorm, LostLetters, LOST_LETTERS,
} from '../game/src/deep.js';
import { buildCodex } from '../game/src/living.js';

let n = 0;
const ok = (cond, msg) => { assert(cond, msg); n++; };
const spot = { x: FISHING_SPOT.x, z: FISHING_SPOT.z };

// --- fishing flow with a deterministic rng
let seed = 7;
const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const f = new IceFishing(rng);
ok(f.press({ x: 0, z: 0 }, 0) === null, 'cannot cast away from the hole');
ok(f.press(spot, 0)?.type === 'cast', 'cast at the hole');
ok(f.active && f.phase === 'waiting', 'waiting for a bite');
ok(f.press(spot, 0.5)?.type === 'spooked', 'early strike spooks the fish');
ok(!f.active, 'back to idle after spook');
f.press(spot, 10);
const biteAt = f.biteAt;
ok(biteAt > 12 && biteAt < 16, 'bite scheduled 2-5.5s out');
ok(f.update(biteAt - 0.1) === null, 'no bite before its time');
ok(f.update(biteAt)?.type === 'bite', 'bobber dips');
ok(f.update(biteAt + 1.2)?.type === 'missed', 'slow strike misses');
f.press(spot, 30); f.update(f.biteAt);
const hooked = f.press(spot, f.biteAt + 0.2);
ok(hooked?.type === 'hooked' && hooked.species, 'strike hooks a species');
// Reel: press when the needle is centred (needle=0.5 at t where phase=0.5)
for (let round = 0; round < 3; round++) {
  const speed = 0.85 + round * 0.45;
  const tCentre = f.reelStart + 0.5 / speed;
  ok(Math.abs(f.needle(tCentre) - 0.5) < 1e-9, `needle centres round ${round}`);
  const ev = f.press(spot, tCentre);
  if (round < 2) ok(ev?.type === 'reel-progress', `reel round ${round} lands`);
  else {
    ok(ev?.type === 'caught', 'third green press lands the fish');
    ok(ev.cm >= ev.species.minCm && ev.cm <= ev.species.maxCm, 'size in species range');
    ok(ev.seen === 1 && ev.total === 5, 'codex count updates');
  }
}
ok(f.caught.length === 1 && !f.active, 'catch recorded, rod idle');
// Escape path: press at needle 0.
f.press(spot, 60); f.update(f.biteAt); f.press(spot, f.biteAt + 0.1);
ok(f.press(spot, f.reelStart)?.type === 'escaped', 'needle outside green escapes');
// Zones shrink, needle speeds up.
const z0 = new IceFishing(rng); z0.reelRound = 0;
const z2 = new IceFishing(rng); z2.reelRound = 2;
ok((z0.zone().hi - z0.zone().lo) > (z2.zone().hi - z2.zone().lo), 'green zone shrinks');
// Species table sanity: weights positive, aurora salmon rarest.
ok(FISH_SPECIES.length === 5, 'five species');
ok(FISH_SPECIES.every(s => s.weight > 0 && s.maxCm > s.minCm), 'species ranges sane');
ok(Math.min(...FISH_SPECIES.map(s => s.weight)) ===
  FISH_SPECIES.find(s => s.id === 'aurora').weight, 'aurora salmon is rarest');
ok(f.label().includes('图鉴'), 'idle label shows collection');

// --- aurora storm curve
const storm = new AuroraStorm(170, 36, 55);
ok(storm.factor(0) === 1 || storm.factor(0) > 1, 'factor defined');
const quiet = new AuroraStorm(170, 36, 0);
ok(quiet.factor(100) === 1, 'quiet sky factor is 1');
ok(quiet.phaseAt(100) === -1, 'quiet phase is -1');
ok(quiet.factor(18) > 2, 'storm peak more than doubles aurora');
ok(quiet.factor(1) > 1 && quiet.factor(1) < quiet.factor(18), 'storm ramps smoothly');
ok(quiet.update(2)?.type === 'storm-start', 'storm start event fires once');
ok(quiet.update(3) === null, 'no repeat start event');
ok(quiet.witnessed === 1, 'witness counted');
quiet.update(60); // leave the storm
ok(quiet.update(172)?.type === 'storm-start', 'next cycle storms again');

// --- lost letters
ok(LOST_LETTERS.length === 6, 'six letters, one per region');
ok(new Set(LOST_LETTERS.map(l => l.id)).size === 6, 'letter ids unique');
ok(LOST_LETTERS.every(l => l.lines.length === 2 && l.title && l.from),
  'every letter carries a two-line story');
const letters = new LostLetters();
ok(letters.update({ x: 0, z: 0 }) === null, 'no letter in the empty canyon');
const first = LOST_LETTERS[0];
const ev1 = letters.update({ x: first.x, z: first.z });
ok(ev1?.count === 1 && !ev1.complete, 'first letter collected');
ok(letters.update({ x: first.x, z: first.z }) === null, 'no double-collect');
let last = null;
for (const l of LOST_LETTERS.slice(1)) last = letters.update({ x: l.x, z: l.z });
ok(last?.complete && letters.count === 6, 'collecting all six completes');
ok(letters.label().includes('6/6'), 'label shows completion');

// --- codex grew to 11 pursuits
const codex = buildCodex({ legsDone: 5, raceBest: 90, shards: 12, eggs: 5,
  sideDone: 4, deerFed: 6, soaks: 1, thermalRides: 1,
  fishSpecies: 5, letters: 6, storms: 1 });
ok(codex.length === 11, 'codex tracks 11 pursuits');
ok(codex.every(e => e.done), 'full completion marks every pursuit done');

console.log(`deep: ${n} checks passed`);
