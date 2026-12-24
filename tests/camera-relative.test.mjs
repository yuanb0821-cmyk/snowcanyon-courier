// Headless checks for camera-relative movement: WASD follows the view
// (W = screen forward at any camera angle, A/D strafe, S back), the
// courier turns to face her travel direction, rotating the camera
// while holding a key bends the path, diagonals are not faster, and
// the sled / wing steer toward the view-guided direction.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/camera-relative.test.mjs
import * as THREE from 'three';
import { moveCourier, cameraRelativeDir, wrapAngle, MODES } from '../game/src/player.js';
import { groundHeight, PLACES } from '../game/src/terrain.js';

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}
const DT = 1 / 60;
function freshState(mode = 'walk', x = PLACES.village.x, z = PLACES.village.z + 80) {
  return {
    mode, heading: 0, speed: 0, vy: 0, velX: 0, velZ: 0, turnVel: 0,
    grounded: true, landTimer: 0, airTime: 0,
    pos: new THREE.Vector3(x, groundHeight(x, z), z),
  };
}
const noInput = { forward: false, back: false, left: false, right: false, hurry: false, jump: false };
const W = { ...noInput, forward: true };
const A = { ...noInput, left: true };
const D = { ...noInput, right: true };
const S = { ...noInput, back: true };
const velAngle = s => Math.atan2(s.velX, s.velZ);
const angDiff = (a, b) => Math.abs(wrapAngle(a - b));

console.log('cameraRelativeDir geometry');
for (const yaw of [0, 0.7, Math.PI, -2.2, 3.1]) {
  const f = cameraRelativeDir(W, yaw);
  check(`W is screen-forward at camYaw=${yaw.toFixed(2)}`,
    angDiff(Math.atan2(f.x, f.z), wrapAngle(yaw + Math.PI)) < 1e-9);
  const r = cameraRelativeDir(D, yaw);
  // Screen right is 90 degrees clockwise from screen forward (heading
  // convention: heading+PI/2 has dir (cos, -sin)... verify orthogonality
  // and that D is to the right: cross(forward, right).y < 0 in xz terms.
  check(`D is orthogonal right at camYaw=${yaw.toFixed(2)}`,
    Math.abs(f.x * r.x + f.z * r.z) < 1e-9 && (f.z * r.x - f.x * r.z) < -0.99);
  const b = cameraRelativeDir(S, yaw);
  check(`S is opposite W at camYaw=${yaw.toFixed(2)}`,
    Math.abs(b.x + f.x) < 1e-9 && Math.abs(b.z + f.z) < 1e-9);
}
{
  const diag = cameraRelativeDir({ ...noInput, forward: true, right: true }, 0.9);
  check('diagonal normalized (not faster)',
    Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-9 && diag.mag === 1);
  check('no input -> zero dir', cameraRelativeDir(noInput, 1).mag === 0);
  check('W+S cancel', cameraRelativeDir({ ...noInput, forward: true, back: true }, 1).mag === 0);
}

console.log('walk follows the view');
for (const yaw of [0, Math.PI / 2, Math.PI, -1.3]) {
  const s = freshState();
  s.heading = 0.4; // deliberately not aligned with the camera
  for (let i = 0; i < 150; i++) moveCourier(s, W, DT, 1, yaw);
  check(`W runs screen-forward at camYaw=${yaw.toFixed(2)}`,
    angDiff(velAngle(s), wrapAngle(yaw + Math.PI)) < 0.05,
    'velAngle=' + velAngle(s).toFixed(2));
  check(`body turns to face travel at camYaw=${yaw.toFixed(2)}`,
    angDiff(s.heading, velAngle(s)) < 0.08,
    'heading=' + s.heading.toFixed(2));
  check(`reaches walk top speed at camYaw=${yaw.toFixed(2)}`,
    Math.hypot(s.velX, s.velZ) > MODES.walk.speed * 0.92);
}
{
  // Strafe: A from a standstill runs to screen-left, body turns to it.
  const s = freshState();
  const yaw = Math.PI; // camera behind heading 0; screen-left = -x... f=(0,1) r=(-1,0) so A -> +x
  for (let i = 0; i < 150; i++) moveCourier(s, A, DT, 1, yaw);
  const want = cameraRelativeDir(A, yaw);
  check('A strafes screen-left and body follows',
    angDiff(velAngle(s), Math.atan2(want.x, want.z)) < 0.05
    && angDiff(s.heading, velAngle(s)) < 0.08);
}
{
  // Rotating the camera while holding W bends the path with the view.
  const s = freshState();
  let yaw = Math.PI;
  for (let i = 0; i < 90; i++) moveCourier(s, W, DT, 1, yaw);
  const before = velAngle(s);
  for (let i = 0; i < 120; i++) { yaw -= DT * 1.2; moveCourier(s, W, DT, 1, yaw); }
  check('holding W while rotating camera bends path',
    angDiff(velAngle(s), wrapAngle(yaw + Math.PI)) < 0.12
    && angDiff(velAngle(s), before) > 1.5,
    'velAngle=' + velAngle(s).toFixed(2) + ' want=' + wrapAngle(yaw + Math.PI).toFixed(2));
}
{
  // Diagonal top speed equals straight top speed.
  const s1 = freshState(), s2 = freshState();
  for (let i = 0; i < 180; i++) moveCourier(s1, W, DT, 1, 0.5);
  for (let i = 0; i < 180; i++) moveCourier(s2, { ...noInput, forward: true, right: true }, DT, 1, 0.5);
  const v1 = Math.hypot(s1.velX, s1.velZ), v2 = Math.hypot(s2.velX, s2.velZ);
  check('diagonal not faster than straight', Math.abs(v1 - v2) < 0.6,
    `v1=${v1.toFixed(1)} v2=${v2.toFixed(1)}`);
}
{
  // Snappy but smooth start/stop.
  const s = freshState();
  moveCourier(s, W, DT, 1, Math.PI);
  check('first frame not full speed (no snap)', Math.hypot(s.velX, s.velZ) < MODES.walk.speed * 0.2);
  for (let i = 0; i < 45; i++) moveCourier(s, W, DT, 1, Math.PI);
  check('near top speed within 0.75s', Math.hypot(s.velX, s.velZ) > MODES.walk.speed * 0.85);
  for (let i = 0; i < 45; i++) moveCourier(s, noInput, DT, 1, Math.PI);
  check('stops promptly after release', Math.hypot(s.velX, s.velZ) < 2.5,
    'v=' + Math.hypot(s.velX, s.velZ).toFixed(2));
}

console.log('snowmobile steers toward view direction');
{
  const s = freshState('snowmobile');
  s.heading = 0;
  const yaw = Math.PI - 1.1; // screen-forward is 1.1 rad off the nose
  for (let i = 0; i < 360; i++) moveCourier(s, W, DT, 1, yaw);
  check('sled lines up with screen-forward',
    angDiff(s.heading, wrapAngle(yaw + Math.PI)) < 0.1,
    'heading=' + s.heading.toFixed(2));
  check('sled reaches speed', Math.hypot(s.velX, s.velZ) > MODES.snowmobile.speed * 0.8,
    'v=' + Math.hypot(s.velX, s.velZ).toFixed(1));
}
{
  // Turn radius grows with speed: same desired turn, less heading
  // change per second at full speed than at a crawl.
  const mk = v => {
    const s = freshState('snowmobile');
    s.heading = 0; s.velZ = v; s.speed = v;
    const yaw = Math.PI - 1.4;
    for (let i = 0; i < 30; i++) moveCourier(s, W, DT, 1, yaw);
    return Math.abs(wrapAngle(s.heading));
  };
  check('sled turn radius grows with speed', mk(42) < mk(4),
    `fast=${mk(42).toFixed(2)} slow=${mk(4).toFixed(2)}`);
}

console.log('glide guided by view');
{
  const s = freshState('glide');
  s.pos.y = groundHeight(s.pos.x, s.pos.z) + 60;
  s.heading = 0; s.velZ = 30; s.speed = 30;
  const yaw = Math.PI + 0.9;
  for (let i = 0; i < 300; i++) moveCourier(s, W, DT, 1, yaw);
  check('wing banks toward screen-forward',
    angDiff(s.heading, wrapAngle(yaw + Math.PI)) < 0.15,
    'heading=' + s.heading.toFixed(2));
  check('wing keeps airflow', Math.hypot(s.velX, s.velZ) >= 16.5);
  check('wing stays above terrain', s.pos.y > groundHeight(s.pos.x, s.pos.z));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
