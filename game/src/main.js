// Snowcanyon Courier — an open-world dusk delivery ride.
// Walk, snowmobile and glide between five landmarks, carrying the post
// through a snowy canyon under the aurora.
import * as THREE from 'three';
import { buildTerrain, groundHeight, PLACES } from './terrain.js';
import { buildLandmarks, animateLandmarks } from './landmarks.js';
import { buildSky, animateSky } from './sky.js';
import { buildCourier, moveCourier, MODES } from './player.js';
import { DeliveryRun } from './quests.js';
import { showBanner, updateQuest, drawMinimap } from './hud.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 3200);

// Dusk lighting: low warm sun raking across the snow, cool sky fill from
// the zenith, warm bounce off the snowfields, faint violet ambient.
const sun = new THREE.DirectionalLight(0xff9a58, 2.75);
sun.position.set(-420, 190, -620);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -230; sun.shadow.camera.right = 230;
sun.shadow.camera.top = 230; sun.shadow.camera.bottom = -230;
sun.shadow.camera.near = 50;
sun.shadow.camera.far = 1800;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 1.4;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x6d84d8, 0x9a7a86, 0.78));
scene.add(new THREE.AmbientLight(0x443e78, 0.26));
// Aurora-green rim light from the north so silhouettes separate at dusk.
const auroraLight = new THREE.DirectionalLight(0x3fe8b0, 0.3);
auroraLight.position.set(-120, 420, -700);
scene.add(auroraLight);

buildTerrain(scene);
const world = buildLandmarks(scene);
const sky = buildSky(scene);
const courier = buildCourier(scene);
const run = new DeliveryRun();

const state = {
  mode: 'walk', heading: -0.7, speed: 0, vy: 0,
  pos: new THREE.Vector3(PLACES.village.x - 26, 0, PLACES.village.z + 34),
};
state.pos.y = groundHeight(state.pos.x, state.pos.z);

const input = { forward: false, back: false, left: false, right: false, hurry: false, jump: false };
let started = false;
let camYaw = state.heading + Math.PI, camPitch = 0.34, camDist = 34;

function setMode(mode) {
  state.mode = mode;
  courier.sled.visible = mode === 'snowmobile';
  courier.wing.visible = mode === 'glide';
  if (mode === 'glide') state.pos.y = Math.max(state.pos.y, groundHeight(state.pos.x, state.pos.z) + 26);
  if (!new URLSearchParams(location.search).get('shot')) {
    showBanner(MODES[mode].label, mode === 'glide' ? 'Hold Space to climb' : '');
  }
}

addEventListener('keydown', e => {
  if (!started) { started = true; document.getElementById('help').style.display = 'none'; }
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') input.forward = true;
  if (k === 's' || k === 'arrowdown') input.back = true;
  if (k === 'a' || k === 'arrowleft') input.left = true;
  if (k === 'd' || k === 'arrowright') input.right = true;
  if (k === 'shift') input.hurry = true;
  if (k === ' ') { input.jump = true; e.preventDefault(); }
  if (k === '1') setMode('walk');
  if (k === '2') setMode('snowmobile');
  if (k === '3') setMode('glide');
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') input.forward = false;
  if (k === 's' || k === 'arrowdown') input.back = false;
  if (k === 'a' || k === 'arrowleft') input.left = false;
  if (k === 'd' || k === 'arrowright') input.right = false;
  if (k === 'shift') input.hurry = false;
  if (k === ' ') input.jump = false;
});
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', e => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  if (!started) { started = true; document.getElementById('help').style.display = 'none'; }
});
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', e => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastX) * 0.005;
  camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * 0.004, 0.05, 1.15);
  lastX = e.clientX; lastY = e.clientY;
});
addEventListener('wheel', e => {
  camDist = THREE.MathUtils.clamp(camDist + Math.sign(e.deltaY) * 4, 14, 90);
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Screenshot staging: ?shot=glide|village|lake|lighthouse poses the courier
// and camera for a real render of that moment (used for the entry photos).
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  started = true;
  document.getElementById('help').style.display = 'none';
  const poses = {
    // Cover: courier gliding toward Ember Village, cabins + dusk behind her.
    glide:      { pos: [104, 64, 158],   heading: 0.85, mode: 'glide',      yaw: 0.85 + Math.PI + 0.42, pitch: 0.1, dist: 17 },
    // Village: courier strides toward the keeper, cabin fronts + lights behind.
    village:    { pos: [146, 0, 220],    heading: 0.25, mode: 'walk',       yaw: 0.78,                  pitch: 0.12, dist: 14 },
    // Lake: side-on speed shot past the keeper and sign.
    lake:       { pos: [-172, 0, 92],    heading: -1.0, mode: 'snowmobile', yaw: -1.0 + Math.PI + 1.15, pitch: 0.1,  dist: 16 },
    // Lighthouse: profile glide, tower + beam in the background.
    lighthouse: { pos: [-192, 102, -228], heading: -2.42, mode: 'glide',    yaw: 1.02,                  pitch: 0.08, dist: 24 },
  };
  const p = poses[shot] || poses.glide;
  state.pos.set(p.pos[0], p.pos[1] || groundHeight(p.pos[0], p.pos[2]), p.pos[2]);
  state.heading = p.heading; camYaw = p.yaw; camPitch = p.pitch; camDist = p.dist;
  setMode(p.mode);
  if (shot === 'lake') { run.leg = 0; run.phase = 'deliver'; }
  if (shot === 'lighthouse') { run.leg = 3; run.phase = 'deliver'; }
}

const clock = new THREE.Clock();
let elapsed = 0, mapTimer = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  if (started && !shot) moveCourier(state, input, dt);

  // Courier body language: articulated stride, seated grip, prone hang.
  courier.group.position.copy(state.pos);
  courier.group.rotation.y = state.heading;
  const stride = Math.min(Math.abs(state.speed) / 14, 1.6);
  const swing = Math.sin(elapsed * 9) * 0.72 * stride;
  const [armL, armR] = courier.arms;
  const [legL, legR] = courier.legs;
  if (state.mode === 'walk') {
    courier.body.position.set(0, Math.abs(Math.sin(elapsed * 9)) * 0.13 * stride, 0);
    courier.body.rotation.set(0.1 * stride, 0, Math.sin(elapsed * 9) * 0.035 * stride);
    legL.hip.rotation.x = swing;
    legR.hip.rotation.x = -swing;
    legL.knee.rotation.x = Math.max(0, -Math.cos(elapsed * 9)) * 0.95 * stride + 0.06;
    legR.knee.rotation.x = Math.max(0, Math.cos(elapsed * 9)) * 0.95 * stride + 0.06;
    armL.shoulder.rotation.set(-swing * 0.85, 0, -0.16);
    armR.shoulder.rotation.set(swing * 0.85, 0, 0.16);
    armL.elbow.rotation.x = -0.45 - Math.max(0, swing) * 0.5;
    armR.elbow.rotation.x = -0.45 - Math.max(0, -swing) * 0.5;
    courier.head.rotation.set(0, Math.sin(elapsed * 0.7) * 0.14, 0);
  } else if (state.mode === 'snowmobile') {
    // Seated: hips dropped to the saddle, knees bent to the boards,
    // both hands on the grips, torso leaning into the wind.
    courier.body.position.set(0, -0.52, -0.55);
    courier.body.rotation.set(0.34 + Math.sin(elapsed * 13) * 0.012, 0,
      (input.left ? 0.14 : input.right ? -0.14 : 0));
    legL.hip.rotation.x = legR.hip.rotation.x = -1.42;
    legL.hip.rotation.z = -0.34; legR.hip.rotation.z = 0.34;
    legL.knee.rotation.x = legR.knee.rotation.x = 1.62;
    armL.shoulder.rotation.set(-1.02, 0, -0.42);
    armR.shoulder.rotation.set(-1.02, 0, 0.42);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.38;
    courier.head.rotation.set(-0.22, (input.left ? 0.3 : input.right ? -0.3 : 0), 0);
  } else {
    // Prone hang under the wing: body pitched forward, arms up to the
    // control bar, legs trailing with a gentle scissor.
    courier.body.position.set(0, 1.55, -0.4);
    courier.body.rotation.set(1.08, 0, 0);
    legL.hip.rotation.x = 0.16 + Math.sin(elapsed * 2.1) * 0.09;
    legR.hip.rotation.x = 0.16 - Math.sin(elapsed * 2.1) * 0.09;
    legL.hip.rotation.z = -0.06; legR.hip.rotation.z = 0.06;
    legL.knee.rotation.x = 0.34 + Math.sin(elapsed * 2.1 + 1) * 0.12;
    legR.knee.rotation.x = 0.34 - Math.sin(elapsed * 2.1 + 1) * 0.12;
    armL.shoulder.rotation.set(-2.35, 0, -0.5);
    armR.shoulder.rotation.set(-2.35, 0, 0.5);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.3;
    courier.head.rotation.set(-0.85, Math.sin(elapsed * 0.5) * 0.18, 0);
  }
  if (state.mode === 'walk') { legL.hip.rotation.z = legR.hip.rotation.z = 0; }
  courier.scarfTail.rotation.x = 0.35 + Math.sin(elapsed * 6) * 0.2 + Math.abs(state.speed) * 0.02;
  courier.scarfTail.rotation.z = Math.sin(elapsed * 4.3) * 0.16;
  courier.tailB.rotation.x = Math.sin(elapsed * 7.3) * 0.35 + Math.abs(state.speed) * 0.012;
  courier.lantern.rotation.x = Math.sin(elapsed * 5.1) * (0.1 + stride * 0.14);
  courier.lantern.rotation.z = Math.cos(elapsed * 4.2) * 0.1;
  courier.wing.rotation.z = Math.sin(elapsed * 1.7) * 0.045;
  courier.wing.rotation.x = Math.sin(elapsed * 2.3) * 0.03;
  courier.group.rotation.z = state.mode === 'glide'
    ? THREE.MathUtils.lerp(courier.group.rotation.z, (input.left ? 0.4 : input.right ? -0.4 : 0.08), dt * 3)
    : 0;

  // World life: lighthouse beam, gondolas, waterfall shimmer, waving keepers.
  world.beamPivot.rotation.y = elapsed * 0.55;
  world.gondolas.forEach((g, i) => {
    const t = (elapsed * 0.018 + i / 3) % 1;
    const tt = t < 0.5 ? t * 2 : 2 - t * 2;
    g.position.lerpVectors(world.cableBase, world.cableTop, tt);
    g.position.y -= 1.2;
  });
  for (const keeper of Object.values(world.keepers)) {
    keeper.userData.waveArm.rotation.z = -2.5 + Math.sin(elapsed * 5) * 0.28;
    if (keeper.userData.waveElbow) {
      keeper.userData.waveElbow.rotation.z = -0.35 + Math.sin(elapsed * 5 + 0.7) * 0.55;
    }
    if (keeper.userData.head) {
      keeper.userData.head.rotation.y = Math.sin(elapsed * 0.8 + keeper.position.x) * 0.22;
      keeper.userData.head.rotation.z = Math.sin(elapsed * 2.6) * 0.05;
    }
    keeper.position.y = groundHeight(keeper.position.x, keeper.position.z)
      + Math.abs(Math.sin(elapsed * 2.6)) * 0.16;
  }
  if (scene.userData.riverMat) scene.userData.riverMat.uniforms.uTime.value = elapsed;
  animateLandmarks(world, elapsed);
  animateSky(sky, elapsed, state.pos);

  // Quest progress and the golden guide pillar.
  if (started && !shot) {
    const event = run.update(state.pos, elapsed);
    if (event) showBanner(event, run.finished ? run.scoreLine() : run.prompt());
  }
  const target = run.target;
  world.pillar.position.set(target.x, groundHeight(target.x, target.z), target.z);
  world.pillar.rotation.y = elapsed * 0.8;
  updateQuest(run, state.pos, MODES[state.mode].label);
  mapTimer -= dt;
  if (mapTimer <= 0) { drawMinimap(state.pos, state.heading, run.targetKey); mapTimer = 0.12; }

  // Chase camera with mouse orbit; sun shadow follows the courier.
  const camTarget = state.pos.clone().add(new THREE.Vector3(0, 4.2, 0));
  const camPos = camTarget.clone().add(new THREE.Vector3(
    Math.sin(camYaw) * Math.cos(camPitch),
    Math.sin(camPitch),
    Math.cos(camYaw) * Math.cos(camPitch),
  ).multiplyScalar(camDist));
  const minY = groundHeight(camPos.x, camPos.z) + 3;
  if (camPos.y < minY) camPos.y = minY;
  camera.position.lerp(camPos, shot ? 1 : Math.min(1, dt * 5));
  camera.lookAt(camTarget);
  sun.position.set(state.pos.x - 420, state.pos.y + 260, state.pos.z - 620);
  sun.target.position.copy(state.pos);

  renderer.render(scene, camera);
}
frame();
