// Headless checks for the play-feel fixes: smooth acceleration/coast,
// damped turning, slope handling, jump curve, and collision push-out
// (circle + oriented box, vertical clearance for gliding over).
// Run: node --experimental-loader ./tests/three-loader.mjs tests/movement.test.mjs
import * as THREE from 'three';
import { moveCourier, MODES } from '../game/src/player.js';
import { groundHeight, PLACES } from '../game/src/terrain.js';
import { buildCollisionIndex, resolveCollisions, isInsideObstacle } from '../game/src/collision.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}
const DT = 1 / 60;
function freshState(mode = 'walk', x = PLACES.village.x, z = PLACES.village.z + 60) {
  return {
    mode, heading: 0, speed: 0, vy: 0, velX: 0, velZ: 0, turnVel: 0,
    grounded: true, landTimer: 0, airTime: 0,
    pos: new THREE.Vector3(x, groundHeight(x, z), z),
  };
}
const noInput = { forward: false, back: false, left: false, right: false, hurry: false, jump: false };
const fwd = { ...noInput, forward: true };

console.log('acceleration / coast');
{
  const s = freshState();
  const speeds = [];
  for (let i = 0; i < 90; i++) { moveCourier(s, fwd, DT); speeds.push(s.speed); }
  check('speed builds gradually (not instant)', speeds[2] < MODES.walk.speed * 0.45,
    'speed@3f=' + speeds[2].toFixed(2));
  check('reaches near top speed', speeds[89] > MODES.walk.speed * 0.92,
    'speed@90f=' + speeds[89].toFixed(2));
  const monotonic = speeds.every((v, i) => i === 0 || v >= speeds[i - 1] - 1e-6);
  check('acceleration monotonic', monotonic);
  const before = s.speed;
  for (let i = 0; i < 30; i++) moveCourier(s, noInput, DT);
  check('coasts out after release (no hard stop)', s.speed > 0.5 && s.speed < before,
    'speed=' + s.speed.toFixed(2));
  for (let i = 0; i < 180; i++) moveCourier(s, noInput, DT);
  check('eventually stops', Math.abs(s.speed) < 0.4, 'speed=' + s.speed.toFixed(2));
}

console.log('turning');
{
  const s = freshState();
  const left = { ...noInput, left: true };
  moveCourier(s, left, DT);
  check('turn starts damped', Math.abs(s.turnVel) < MODES.walk.turn * 0.3,
    'turnVel=' + s.turnVel.toFixed(2));
  for (let i = 0; i < 60; i++) moveCourier(s, left, DT);
  check('turn reaches full rate', s.turnVel > 2.4); // legacy steering rate
  const h0 = s.heading;
  for (let i = 0; i < 30; i++) moveCourier(s, noInput, DT);
  check('turn eases out after release', Math.abs(s.turnVel) < 0.25 && s.heading > h0);
}

console.log('jump / landing');
{
  const s = freshState();
  const y0 = s.pos.y;
  let peak = y0, landed = false, squash = false;
  moveCourier(s, { ...noInput, jump: true }, DT);
  for (let i = 0; i < 180; i++) {
    moveCourier(s, noInput, DT);
    peak = Math.max(peak, s.pos.y);
    if (s.landTimer > 0) squash = true;
    if (i > 20 && s.grounded) landed = true;
  }
  check('jump rises then lands on terrain', peak > y0 + 1.2 && landed && Math.abs(s.pos.y - groundHeight(s.pos.x, s.pos.z)) < 0.01,
    'peak=' + (peak - y0).toFixed(2));
  check('landing squash cue fires', squash);
}

console.log('terrain clamp / steep slope');
{
  // Drive at a rim-mountain slope: she must never end under the terrain.
  const s = freshState('snowmobile', 330, 330);
  s.heading = Math.atan2(1, 1);
  let under = false;
  for (let i = 0; i < 600; i++) {
    moveCourier(s, fwd, DT);
    if (s.pos.y < groundHeight(s.pos.x, s.pos.z) - 0.01) under = true;
  }
  check('never sinks under terrain on steep ground', !under);
  check('stays in world bounds', Math.abs(s.pos.x) <= 432 && Math.abs(s.pos.z) <= 432);
}

console.log('glide floor + momentum');
{
  const s = freshState('glide', PLACES.village.x, PLACES.village.z);
  s.pos.y = groundHeight(s.pos.x, s.pos.z) + 30;
  s.velZ = 30; s.speed = 30;
  let under = false;
  for (let i = 0; i < 900; i++) {
    moveCourier(s, noInput, DT);
    if (s.pos.y < groundHeight(s.pos.x, s.pos.z) + 0.2) under = true;
  }
  check('glide never goes under terrain (ground-effect skim)', !under);
  check('glide keeps airflow speed without throttle', s.speed >= 16.5,
    'speed=' + s.speed.toFixed(2));
}

console.log('collision push-out');
{
  const colliders = [
    { type: 'circle', x: 0, z: 0, r: 8.7, top: 120 },          // lighthouse-like
    { type: 'circle', x: 60, z: 0, r: 0.9, top: 14 },           // tree
    { type: 'obb', x: -60, z: 0, hw: 7.5, hd: 7.1, ry: 0.6, top: 15 }, // cabin
  ];
  const index = buildCollisionIndex(colliders);
  const p = { x: 3, z: 0 };
  resolveCollisions(p, 0, 0.85, index);
  check('pushed out of lighthouse circle', Math.hypot(p.x, p.z) >= 8.7 + 0.85 - 1e-6,
    JSON.stringify(p));
  const p2 = { x: 60.4, z: 0 };
  resolveCollisions(p2, 0, 0.85, index);
  check('pushed out of tree trunk', Math.hypot(p2.x - 60, p2.z) >= 0.9 + 0.85 - 1e-6);
  const p3 = { x: -60, z: 0 };
  resolveCollisions(p3, 0, 0.85, index);
  check('pushed out of rotated cabin box', !isInsideObstacle(p3.x, 0, p3.z, 0.85, index),
    JSON.stringify(p3));
  const p4 = { x: 0, z: 0 };
  const pushes = resolveCollisions(p4, 130, 1.1, index);
  check('gliding above the top is not blocked', pushes === 0 && p4.x === 0);
  // Driving straight at the cabin for 5s must not end inside it.
  const s = freshState('snowmobile', -60, 60);
  s.heading = Math.PI; // toward -z, cabin at (-60,0)
  for (let i = 0; i < 300; i++) {
    moveCourier(s, fwd, DT);
    resolveCollisions(s.pos, s.pos.y, MODES.snowmobile.radius, index);
  }
  check('snowmobile cannot drive through cabin',
    !isInsideObstacle(s.pos.x, s.pos.y, s.pos.z, MODES.snowmobile.radius, index),
    'pos=' + s.pos.x.toFixed(1) + ',' + s.pos.z.toFixed(1));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
