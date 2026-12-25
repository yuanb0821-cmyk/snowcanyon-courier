// Headless checks for the refined delivery flow: state machine
// transitions, structured events, grading, guidance helpers, restart.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/flow.test.mjs
import { PLACES } from '../game/src/terrain.js';
import {
  DeliveryRun, ROUTE, ARRIVE_RADIUS, gradeFor, overallGrade,
  parSeconds, legDistance, formatTime, KEEPER_LINES,
} from '../game/src/quests.js';
import { bearingArrow } from '../game/src/hud.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}
const at = key => ({ x: PLACES[key].x, z: PLACES[key].z });

console.log('full route playthrough');
{
  const run = new DeliveryRun();
  let now = 100;
  const types = [];
  for (let leg = 0; leg < ROUTE.length; leg++) {
    check(`leg ${leg + 1} starts at pickup ${ROUTE[leg].from}`,
      run.phase === 'pickup' && run.targetKey === ROUTE[leg].from);
    const ev1 = run.update(at(ROUTE[leg].from), now);
    types.push(ev1?.type);
    check(`leg ${leg + 1} pickup event + keeper line`,
      ev1?.type === 'pickup' && ev1.keeperLine === KEEPER_LINES[ROUTE[leg].from].pickup
      && ev1.title.includes('已取件'));
    check(`leg ${leg + 1} now delivering to ${ROUTE[leg].to}`,
      run.phase === 'deliver' && run.targetKey === ROUTE[leg].to);
    now += parSeconds(leg) * 0.9; // brisk: S pace
    const ev2 = run.update(at(ROUTE[leg].to), now);
    types.push(ev2?.type);
    if (leg < ROUTE.length - 1) {
      check(`leg ${leg + 1} deliver event graded S`,
        ev2?.type === 'deliver' && ev2.grade === 'S' && ev2.next === ROUTE[leg + 1]);
      // Same-spot next pickup waits for the thank-you banner.
      check('next pickup paused briefly after delivery',
        run.update(at(ROUTE[leg + 1].from), now + 1) === null);
      now += 3;
    } else {
      check('final leg finishes the route',
        ev2?.type === 'finish' && run.finished && ev2.overall === 'S'
        && ev2.totalSeconds > 0);
    }
  }
  check('event sequence pickup/deliver x4 + finish',
    types.join(',') === 'pickup,deliver,pickup,deliver,pickup,deliver,pickup,deliver,pickup,finish',
    types.join(','));
  check('score line shows overall + total',
    run.scoreLine().includes('总评 S') && run.progressDots() === '● ● ● ● ●');
  check('finished run ignores further updates',
    run.update(at('village'), now + 99) === null);
  run.reset();
  check('reset restarts clean',
    !run.finished && run.leg === 0 && run.phase === 'pickup'
    && run.results.length === 0 && run.progressDots() === '◎ ○ ○ ○ ○');
}

console.log('forgiving arrival, no fail state');
{
  const run = new DeliveryRun();
  const v = PLACES.village;
  check('inside arrive radius triggers',
    run.update({ x: v.x + ARRIVE_RADIUS - 1, z: v.z }, 0)?.type === 'pickup');
  const run2 = new DeliveryRun();
  check('outside radius does not trigger',
    run2.update({ x: v.x + ARRIVE_RADIUS + 30, z: v.z }, 0) === null);
  // Very slow leg still delivers, just grades C (no timeout dead end).
  run2.update(at('village'), 0);
  const ev = run2.update(at('lake'), parSeconds(0) * 10);
  check('slow leg delivers with C, no failure', ev?.type === 'deliver' && ev.grade === 'C');
}

console.log('grading + clock');
{
  check('grade bands', gradeFor(10, 260) === 'S' && gradeFor(14, 260) === 'A'
    && gradeFor(20, 260) === 'B' && gradeFor(40, 260) === 'C');
  check('overall grade mixes', overallGrade([{ grade: 'S' }, { grade: 'A' }]) === 'A'
    && overallGrade([{ grade: 'C' }, { grade: 'C' }]) === 'C'
    && overallGrade([]) === null);
  check('formatTime', formatTime(65) === '1:05' && formatTime(9) === '0:09');
  const run = new DeliveryRun();
  check('no clock before pickup', run.legElapsed(50) === null && run.liveGrade(50) === null);
  run.update(at('village'), 50);
  check('live clock + pace grade', run.legElapsed(60) === 10
    && run.liveGrade(50 + parSeconds(0) * 0.5) === 'S'
    && run.liveGrade(50 + parSeconds(0) * 3) === 'C');
  check('par from distance', Math.abs(parSeconds(0) - legDistance(0) / 26) < 1e-9);
}

console.log('guidance');
{
  const run = new DeliveryRun();
  const v = PLACES.village;
  check('hint bands', run.hint(at('village')) === '到了！'
    && run.hint({ x: v.x + 60, z: v.z }).includes('almost')
    && run.hint({ x: v.x + 150, z: v.z }).includes('pillar')
    && run.hint({ x: v.x + 400, z: v.z }).includes('golden'));
  // Target north of courier (smaller z): camera yaw pi looks north(-z)?
  const pos = { x: v.x, z: v.z + 100 };
  const relAhead = run.relativeBearing(pos, 0); // camYaw 0 looks toward -z
  check('bearing ahead ~0 when view faces target', Math.abs(relAhead) < 0.2, 'rel=' + relAhead);
  const relRight = run.relativeBearing({ x: v.x - 100, z: v.z }, 0);
  check('bearing right positive (target east, view north)',
    Math.abs(relRight - Math.PI / 2) < 0.2, 'rel=' + relRight);
  check('arrow glyphs', bearingArrow(0) === '⬆' && bearingArrow(Math.PI) === '⬇'
    && bearingArrow(Math.PI / 2) === '➡' && bearingArrow(-Math.PI / 2) === '⬅');
  check('step label', run.stepLabel === '第 1 / 5 程');
  check('long first leg suggests snowmobile', run.suggestedMode() === 'snowmobile');
  const run4 = new DeliveryRun(); run4.leg = 3;
  check('lighthouse leg suggests glide', run4.suggestedMode() === 'glide');
  check('prompt bilingual with item', run.prompt().includes('木屋村')
    && run.prompt().includes('一包灯油'));
}

console.log(`\nflow: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
