// Builds the real landmark world headlessly (canvas stubbed) and drives
// the courier into actual cabins / lighthouse / cable tower / trees to
// prove she cannot clip through them, plus mode-switch momentum checks
// at the movement layer.
// Run: node --experimental-loader ./tests/three-loader.mjs tests/world-collision.test.mjs
import * as THREE from 'three';

// Minimal canvas stub so procedural textures can be created in node.
const gradient = { addColorStop() {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => {
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => gradient;
    if (k === 'measureText') return () => ({ width: 10 });
    return typeof k === 'string' ? () => {} : undefined;
  },
  set: () => true,
});
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }),
};

const { buildLandmarks } = await import('../game/src/landmarks.js');
const { moveCourier, MODES } = await import('../game/src/player.js');
const { groundHeight, PLACES } = await import('../game/src/terrain.js');
const { buildCollisionIndex, resolveCollisions, isInsideObstacle } =
  await import('../game/src/collision.js');

const scene = { add() {}, userData: {} };
const world = buildLandmarks(scene);
const index = buildCollisionIndex(world.colliders);

let pass = 0, fail = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + detail); }
}
const DT = 1 / 60;
const fwd = { forward: true, back: false, left: false, right: false, hurry: false, jump: false };

// Drive from (sx,sz) toward (tx,tz) for `seconds`, resolving collisions
// every step exactly like main.js. Returns final state + worst penetration.
function drive(mode, sx, sz, tx, tz, seconds) {
  const s = {
    mode, heading: Math.atan2(tx - sx, tz - sz), speed: 0, vy: 0,
    velX: 0, velZ: 0, turnVel: 0, grounded: true, landTimer: 0, airTime: 0,
    pos: new THREE.Vector3(sx, groundHeight(sx, sz), sz),
  };
  let everInside = false;
  for (let i = 0; i < seconds * 60; i++) {
    moveCourier(s, fwd, DT);
    resolveCollisions(s.pos, s.pos.y, MODES[mode].radius, index);
    const g = groundHeight(s.pos.x, s.pos.z);
    if (mode !== 'glide' && s.pos.y < g) s.pos.y = g;
    if (isInsideObstacle(s.pos.x, s.pos.y, s.pos.z, MODES[mode].radius - 0.05, index)) {
      everInside = true;
    }
  }
  return { s, everInside };
}

console.log('world colliders:', world.colliders.length);
check('thousands of colliders registered (trees/rocks/cabins/towers)',
  world.colliders.length > 1500, 'count=' + world.colliders.length);

const v = PLACES.village;
let r = drive('snowmobile', v.x, v.z + 45, v.x, v.z - 15, 6);
check('snowmobile cannot enter post-office cabin', !r.everInside,
  'end=' + r.s.pos.x.toFixed(1) + ',' + r.s.pos.z.toFixed(1));
r = drive('walk', v.x - 21, v.z - 15, v.x, v.z - 15, 8); // start on the green, inside the cabin ring
check('walking cannot enter post-office cabin', !r.everInside);

const lh = PLACES.lighthouse;
r = drive('snowmobile', lh.x + 55, lh.z + 40, lh.x, lh.z, 7);
check('snowmobile cannot enter lighthouse', !r.everInside,
  'dist=' + Math.hypot(r.s.pos.x - lh.x, r.s.pos.z - lh.z).toFixed(1));

const cb = PLACES.cable;
r = drive('walk', cb.x - 45, cb.z, cb.x, cb.z, 8);
check('walking cannot enter cable tower', !r.everInside);

const lake = PLACES.lake;
r = drive('snowmobile', lake.x, lake.z - 70, lake.x + 36, lake.z + 28, 8);
check('snowmobile cannot enter lake fishing cabin', !r.everInside);

// A real tree: find a tree-sized circle collider and drive at it.
const tree = world.colliders.find(c => c.type === 'circle' && c.r > 0.6 && c.r < 1.3 && c.top > groundHeight(c.x, c.z) + 8);
check('found a real tree collider', !!tree);
if (tree) {
  r = drive('walk', tree.x - 26, tree.z, tree.x, tree.z, 6);
  check('walking cannot pass through tree trunk', !r.everInside,
    'end dist=' + Math.hypot(r.s.pos.x - tree.x, r.s.pos.z - tree.z).toFixed(2));
}

// Keeper NPC is solid too.
r = drive('walk', v.x + 4, v.z + 34, v.x + 4, v.z + 4, 6);
check('walking cannot pass through keeper NPC', !r.everInside);

console.log('mode-switch momentum (movement layer)');
{
  // Snowmobile at speed -> glide: velocity carries over, wing keeps speed.
  const s = {
    mode: 'snowmobile', heading: 0, speed: 0, vy: 0, velX: 0, velZ: 0,
    turnVel: 0, grounded: true, landTimer: 0, airTime: 0,
    pos: new THREE.Vector3(v.x - 60, groundHeight(v.x - 60, v.z + 80), v.z + 80),
  };
  for (let i = 0; i < 240; i++) moveCourier(s, fwd, DT);
  const speedBefore = Math.hypot(s.velX, s.velZ);
  const yBefore = s.pos.y;
  s.mode = 'glide'; s.vy = Math.max(s.vy, 5.5); s.grounded = false; // what setMode does
  moveCourier(s, fwd, DT);
  const speedAfter = Math.hypot(s.velX, s.velZ);
  check('switch keeps momentum (no speed reset)', speedAfter > speedBefore * 0.85,
    speedBefore.toFixed(1) + ' -> ' + speedAfter.toFixed(1));
  check('switch does not teleport upward', Math.abs(s.pos.y - yBefore) < 1,
    'dy=' + (s.pos.y - yBefore).toFixed(2));
  for (let i = 0; i < 300; i++) moveCourier(s, fwd, DT);
  check('glide climbs away smoothly after takeoff', s.pos.y > yBefore + 8,
    'y=+' + (s.pos.y - yBefore).toFixed(1));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
