// Snowcanyon Courier — an open-world dusk delivery ride.
// Walk, snowmobile and glide between five landmarks, carrying the post
// through a snowy canyon under the aurora.
import * as THREE from 'three';
import { buildTerrain, groundHeight, PLACES } from './terrain.js';
import { buildLandmarks } from './landmarks.js';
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
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.5, 3200);

// Dusk lighting: low warm sun, cool sky fill, soft ambient bounce.
const sun = new THREE.DirectionalLight(0xffb37a, 2.6);
sun.position.set(-420, 190, -620);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
sun.shadow.camera.far = 1800;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x8fa8ff, 0xffe0c0, 0.85));
scene.add(new THREE.AmbientLight(0x604a7a, 0.5));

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
    glide:      { pos: [-30, 120, 40],    heading: 2.75, mode: 'glide',      yaw: 0.4,  pitch: 0.22, dist: 46 },
    village:    { pos: [104, 0, 262],     heading: 0.65, mode: 'walk',       yaw: -0.64, pitch: 0.3,  dist: 44 },
    lake:       { pos: [-128, 0, 96],     heading: -2.2, mode: 'snowmobile', yaw: 0.93, pitch: 0.24, dist: 46 },
    lighthouse: { pos: [-188, 95, -230],  heading: -2.35, mode: 'glide',     yaw: 0.8,  pitch: 0.18, dist: 72 },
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

  // Courier body language: leg swing, scarf flutter, glide banking.
  courier.group.position.copy(state.pos);
  courier.group.rotation.y = state.heading;
  const stride = Math.min(Math.abs(state.speed) / 14, 1.6);
  courier.legs[0].rotation.x = Math.sin(elapsed * 9) * 0.65 * stride;
  courier.legs[1].rotation.x = -Math.sin(elapsed * 9) * 0.65 * stride;
  courier.scarfTail.rotation.x = 0.35 + Math.sin(elapsed * 6) * 0.16 + Math.abs(state.speed) * 0.012;
  courier.group.rotation.z = state.mode === 'glide'
    ? THREE.MathUtils.lerp(courier.group.rotation.z, (input.left ? 0.4 : input.right ? -0.4 : 0.08), dt * 3)
    : 0;
  courier.group.position.y += state.mode === 'walk' ? Math.abs(Math.sin(elapsed * 9)) * 0.14 * stride : 0;

  // World life: lighthouse beam, gondolas, waterfall shimmer, waving keepers.
  world.beamPivot.rotation.y = elapsed * 0.55;
  world.gondolas.forEach((g, i) => {
    const t = (elapsed * 0.018 + i / 3) % 1;
    const tt = t < 0.5 ? t * 2 : 2 - t * 2;
    g.position.lerpVectors(world.cableBase, world.cableTop, tt);
    g.position.y -= 1.2;
  });
  world.fall.material.opacity = 0.48 + Math.sin(elapsed * 2.4) * 0.1;
  for (const keeper of Object.values(world.keepers)) {
    keeper.userData.waveArm.rotation.z = -2.25 + Math.sin(elapsed * 5) * 0.45;
  }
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
