// Snowcanyon Courier — an open-world dusk delivery ride.
// Walk, snowmobile and glide between five landmarks, carrying the post
// through a snowy canyon under the aurora. Movement is camera-relative
// (WASD follows the view) and velocity-based with damped turning,
// solid landmarks collide, mode switches blend
// through a short transition, and sensitivity / camera / speed / volume
// are adjustable in the settings panel (Esc). A procedural WebAudio
// score (music.js) starts on first interaction and adapts to travel.
import * as THREE from 'three';
import { buildTerrain, groundHeight, PLACES } from './terrain.js';
import { buildLandmarks, animateLandmarks } from './landmarks.js';
import { buildSky, animateSky } from './sky.js';
import { buildDetails, animateDetails } from './details.js';
import { buildCourier, moveCourier, MODES, wrapAngle } from './player.js';
import { buildCollisionIndex, resolveCollisions } from './collision.js';
import { DeliveryRun } from './quests.js';
import { showBanner, updateQuest, drawMinimap } from './hud.js';
import { MusicEngine } from './music.js';
import { buildEggs, animateEggs, EggHunt } from './eggs.js';
import {
  RingRace, buildRings, animateRings, WeatherCycle, WEATHERS,
  Herd, buildHerd, animateHerd,
} from './gameplay.js';
import {
  DayCycle, ShardHunt, buildShards, animateShards,
  buildGrotto, animateGrotto,
} from './expansion.js';
import {
  SideQuests, buildVillagers, animateVillagers,
  buildThermals, animateThermals, thermalLift,
  SpringSoak, buildCodex, codexSummary,
} from './living.js';
import {
  Fireworks, buildSkyLanterns, animateSkyLanterns, buildWisps, animateWisps,
} from './spectacle.js';
import {
  IceFishing, buildFishing, animateFishing, AuroraStorm,
  buildMeteors, animateMeteors, LostLetters, buildLetters, animateLetters,
} from './deep.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.20;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 3200);

// Dusk lighting: low warm sun raking across the snow, cool sky fill from
// the zenith, warm bounce off the snowfields, faint violet ambient.
const sun = new THREE.DirectionalLight(0xff8a42, 3.35);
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
const hemi = new THREE.HemisphereLight(0x8498ee, 0xba8f96, 0.98);
scene.add(hemi);
const ambient = new THREE.AmbientLight(0x4a4484, 0.3);
scene.add(ambient);
// Warm snow-bounce fill from the east so shadow sides keep colour
// instead of falling to flat violet (keeps the courier readable).
const bounce = new THREE.DirectionalLight(0xffb287, 0.68);
bounce.position.set(520, 140, 420);
scene.add(bounce);
// Aurora-green rim light from the north so silhouettes separate at dusk.
const auroraLight = new THREE.DirectionalLight(0x3fe8b0, 0.62);
auroraLight.position.set(-120, 420, -700);
scene.add(auroraLight);

buildTerrain(scene);
const world = buildLandmarks(scene);
const collisionIndex = buildCollisionIndex(world.colliders);
const sky = buildSky(scene);
const details = buildDetails(scene); // living-detail dressing: campfire, laundry, ice cracks…
const courier = buildCourier(scene);
const run = new DeliveryRun();
const eggs = buildEggs(scene);
const hunt = new EggHunt();
// Gameplay depth: ring race (best time persisted), living weather, deer herd.
let raceBest = null;
try { raceBest = parseFloat(localStorage.getItem('snowcanyon-ring-best')) || null; } catch {}
const race = new RingRace(raceBest);
const ringMeshes = buildRings(scene);
const weather = new WeatherCycle(70);
const herd = new Herd();
const deerMeshes = buildHerd(scene, herd);
// Final expansion: crystal grotto region, aurora shards, day cycle.
const grotto = buildGrotto(scene);
const shardHunt = new ShardHunt();
const shardMeshes = buildShards(scene);
const dayCycle = new DayCycle();
// Living world: villagers + side quests, thermal updrafts, spring soak.
const sideQuests = new SideQuests();
const villagers = buildVillagers(scene);
const thermals = buildThermals(scene);
const soak = new SpringSoak();
let thermalRides = 0, wasInThermal = false;
const fireworks = new Fireworks(scene);
// Depth round: ice fishing, aurora storm, lost letters.
const fishing = new IceFishing();
const fishingFx = buildFishing(scene);
const storm = new AuroraStorm();
const meteors = buildMeteors(scene);
const letters = new LostLetters();
const letterMeshes = buildLetters(scene);
const skyLanterns = buildSkyLanterns(scene);
const wisps = buildWisps(scene);
function celebrate(x, z, n = 3) {
  fireworks.launch(x, groundHeight(x, z) + 34, z, n);
}
// The cable-car cat rides gondola 0 around the line.
eggs.cat.position.set(1.1, -2.0, 0.6); // on the snowy gondola roof
eggs.cat.scale.setScalar(1.7);
eggs.cat.rotation.y = Math.PI / 2;
world.gondolas[0].add(eggs.cat);

const state = {
  mode: 'walk', heading: -0.7, speed: 0, vy: 0, velX: 0, velZ: 0, turnVel: 0,
  grounded: true, landTimer: 0, airTime: 0,
  pos: new THREE.Vector3(PLACES.village.x - 26, 0, PLACES.village.z + 34),
};
state.pos.y = groundHeight(state.pos.x, state.pos.z);

const input = { forward: false, back: false, left: false, right: false, hurry: false, jump: false };
let started = false;
let camYaw = state.heading + Math.PI, camPitch = 0.34;
let camDist = 34, camDistTarget = 34;
const camTargetSmooth = state.pos.clone().add(new THREE.Vector3(0, 4.2, 0));
let stridePhase = 0;

// ---------------------------------------------------------------- settings
const SETTINGS_KEY = 'snowcanyon-settings-v1';
const DEFAULT_SETTINGS = {
  sensitivity: 1, camDist: 34, moveSpeed: 1, volume: 0.7,
  musicVolume: 0.6, musicMuted: false,
};
const settings = { ...DEFAULT_SETTINGS };
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    if (typeof DEFAULT_SETTINGS[k] === 'boolean') {
      if (typeof saved[k] === 'boolean') settings[k] = saved[k];
    } else if (typeof saved[k] === 'number' && Number.isFinite(saved[k])) {
      settings[k] = saved[k];
    }
  }
} catch { /* private mode etc: defaults are fine */ }
let music = null; // created on first interaction (browser audio policy)
function applyMusicSettings() {
  if (!music) return;
  music.setVolume(settings.musicVolume);
  music.setMuted(settings.musicMuted);
}
camDist = camDistTarget = settings.camDist;

const settingsEl = document.getElementById('settings');
const sliders = {
  sensitivity: [document.getElementById('setSens'), document.getElementById('oSens'), v => v.toFixed(2) + '×'],
  camDist: [document.getElementById('setCam'), document.getElementById('oCam'), v => Math.round(v) + ' m'],
  moveSpeed: [document.getElementById('setSpeed'), document.getElementById('oSpeed'), v => v.toFixed(2) + '×'],
  volume: [document.getElementById('setVol'), document.getElementById('oVol'), v => Math.round(v * 100) + '%'],
  musicVolume: [document.getElementById('setMusic'), document.getElementById('oMusic'), v => Math.round(v * 100) + '%'],
};
const musicMuteEl = document.getElementById('setMusicMute');
function refreshSettingsUI() {
  for (const [key, [el, out, fmt]] of Object.entries(sliders)) {
    el.value = settings[key];
    out.textContent = fmt(settings[key]);
  }
  musicMuteEl.checked = settings.musicMuted;
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
}
for (const [key, [el, out, fmt]] of Object.entries(sliders)) {
  el.addEventListener('input', () => {
    settings[key] = parseFloat(el.value);
    out.textContent = fmt(settings[key]);
    saveSettings();
    if (key === 'volume') applyVolume();
    if (key === 'musicVolume') applyMusicSettings();
  });
}
musicMuteEl.addEventListener('change', () => {
  settings.musicMuted = musicMuteEl.checked;
  saveSettings(); applyMusicSettings();
});
function toggleMusicMute() {
  settings.musicMuted = !settings.musicMuted;
  saveSettings(); refreshSettingsUI(); applyMusicSettings();
  showModeToast(settings.musicMuted ? '音乐已静音 Music off (M)' : '音乐开启 Music on (M)');
}
let settingsOpen = false;
function toggleSettings(open) {
  settingsOpen = open === undefined ? !settingsOpen : open;
  settingsEl.classList.toggle('open', settingsOpen);
  if (settingsOpen) {
    refreshSettingsUI();
    for (const k of Object.keys(input)) input[k] = false; // no stuck keys
  }
}
document.getElementById('gearBtn').addEventListener('click', () => {
  ensureAudio(); // a click is a user gesture: music may start here
  toggleSettings();
});
document.getElementById('setClose').addEventListener('click', () => toggleSettings(false));
document.getElementById('setReset').addEventListener('click', () => {
  Object.assign(settings, DEFAULT_SETTINGS);
  refreshSettingsUI(); saveSettings(); applyVolume(); applyMusicSettings();
});
refreshSettingsUI();

// ---------------------------------------------------------------- audio
// Generated wind (filtered noise), louder with speed; plus the
// procedural background score. Both start on first user interaction.
let audioCtx = null, windGain = null, windFilter = null;
function desiredMood() {
  if (run.finished || run.targetKey === 'lighthouse') return 'aurora';
  if (state.mode === 'glide') return 'glide';
  if (state.mode === 'snowmobile') return 'ride';
  return 'walk';
}
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const len = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { // pinkish noise
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last * 3.2;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    windFilter = audioCtx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 420; windFilter.Q.value = 0.55;
    windGain = audioCtx.createGain();
    windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(audioCtx.destination);
    src.start();
    music = new MusicEngine(audioCtx);
    applyMusicSettings();
    music.setMood(desiredMood());
    music.start();
  } catch { audioCtx = null; music = null; }
}
function applyVolume() { /* per-frame gain below reads settings.volume */ }

// ---------------------------------------------------------------- mode switch
// Switching blends pose, vehicle scale/position and camera distance over
// ~0.65s and inherits velocity: no teleporting, no instant pose snaps.
let transition = null; // { from, to, t, dur }
const MODE_CAM_OFFSET = { walk: 0, snowmobile: 7, glide: 13 };
const toastEl = document.getElementById('modeToast');
let toastTimer = 0;
function showModeToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
}
function setMode(mode, instant = false) {
  if (mode === state.mode && !transition) return;
  const from = transition ? transition.to : state.mode;
  state.mode = mode;
  if (mode === 'glide') {
    // Take off with inherited momentum: a gentle lift, never a teleport.
    state.vy = Math.max(state.vy, 5.5);
    state.grounded = false;
  }
  if (mode === 'walk' && from === 'glide') state.vy = Math.max(state.vy, -12);
  courier.sled.visible = mode === 'snowmobile' || from === 'snowmobile';
  courier.wing.visible = mode === 'glide' || from === 'glide';
  transition = instant ? null : { from, to: mode, t: 0, dur: 0.65 };
  if (instant) applyVehicleBlend(mode, mode, 1);
  if (!shot) showModeToast(MODES[mode].label);
  if (music && !instant) { music.playSfx('switch'); music.setMood(desiredMood()); }
}
// Vehicle unfold/fold: sled rises into place, wing spreads from folded.
function applyVehicleBlend(from, to, k) {
  const sledK = to === 'snowmobile' ? k : from === 'snowmobile' ? 1 - k : 0;
  const wingK = to === 'glide' ? k : from === 'glide' ? 1 - k : 0;
  courier.sled.visible = sledK > 0.02;
  courier.sled.scale.setScalar(0.55 + 0.45 * sledK);
  courier.sled.position.y = -1.6 * (1 - sledK);
  courier.wing.visible = wingK > 0.02;
  courier.wing.scale.set(0.12 + 0.88 * wingK, 0.6 + 0.4 * wingK, 1);
  courier.wing.position.y = 3.4 + 2.2 * wingK;
}

// Restart the whole route from the village (R): fresh grades, courier
// back at the start shelf, banner explains the new evening run.
function feedDeer() {
  const ev = herd.feed(state.pos, elapsed);
  if (ev) {
    showBanner('🦌 驯鹿吃到苔藓啦',
      `已投喂 ${ev.count}/${ev.total} · 鹿之祝福加速 12 秒`, 3600);
    if (music) music.playSfx('pickup');
  } else if (herd.fedCount < 6) {
    showModeToast('靠近驯鹿再按 F 投喂');
  }
}
// Villager dialogue: E talks / advances lines; movement pauses while open.
let dialogue = null; // { name, lines, i, event, villager }
const dlgEl = document.getElementById('dialogue');
function showDialogueLine() {
  document.getElementById('dlgName').textContent =
    `${dialogue.villager.name} · ${dialogue.villager.en}`;
  document.getElementById('dlgText').textContent = dialogue.lines[dialogue.i];
  document.getElementById('dlgNext').textContent =
    dialogue.i < dialogue.lines.length - 1 ? 'E 继续 ▸' : 'E 结束 ▸';
  dlgEl.classList.add('show');
}
function closeDialogue() {
  const ev = dialogue?.event, v = dialogue?.villager;
  dialogue = null; dlgEl.classList.remove('show');
  if (ev === 'accept') showModeToast(`💬 支线接取 · 找${v.item}（小地图紫点）`);
  if (ev === 'letters-complete') {
    celebrate(state.pos.x, state.pos.z, 6);
    showBanner('✉ 雪峡故事集齐', '六封遗失的信都找到了', 6000);
    if (music) music.playSfx('finish');
  }
  if (ev === 'complete') {
    celebrate(v.x, v.z, 4);
    showBanner(`💬 支线完成 · ${v.name}`, v.reward, 5200);
    if (music) music.playSfx('finish');
  }
}
function fishPress() {
  const ev = fishing.press(state.pos, elapsed);
  if (!ev) return false;
  if (ev.type === 'cast') showModeToast('🎣 抛竿！盯着浮漂，咬钩按 E');
  if (ev.type === 'spooked') showModeToast('🐟 太早啦，鱼被吓跑了');
  if (ev.type === 'hooked') showModeToast('🎣 钩住了！针到绿区按 E 收线');
  if (ev.type === 'escaped') showBanner('🐟 脱钩了…', '针停在绿区里才能收线，再试一次', 3600);
  if (ev.type === 'caught') {
    fishingFx.fishBody.material.color.set(ev.species.color);
    fishingFx.leapAt = elapsed;
    celebrate(FISHING_X(), FISHING_Z(), ev.complete ? 6 : 2);
    showBanner(`🎣 钓到${ev.species.name} ${ev.cm}cm`,
      ev.complete ? '五种鱼集齐 · 冰湖钓手！' :
      ev.isNew ? `新图鉴！已集 ${ev.seen}/${ev.total} 种` : `图鉴 ${ev.seen}/${ev.total} 种`, 5200);
    if (music) music.playSfx(ev.complete ? 'finish' : 'pickup');
  }
  return true;
}
const FISHING_X = () => fishingFx.bobber.position.x;
const FISHING_Z = () => fishingFx.bobber.position.z;
function interact() {
  if (fishing.active || fishing.nearSpot(state.pos)) {
    if (fishPress()) return;
  }
  if (dialogue) {
    dialogue.i++;
    if (dialogue.i >= dialogue.lines.length) closeDialogue();
    else showDialogueLine();
    return;
  }
  // At the pools, soaking wins over chatting with the spring keeper.
  if (soak.nearPool(state.pos) && soak.soak(state.pos, elapsed)) {
    showBanner('♨ 泡进温泉啦', '雪莲温泉暖身 25 秒 · 速度提升', 4600);
    if (music) music.playSfx('pickup');
    return;
  }
  const talk = sideQuests.talk(state.pos, elapsed);
  if (talk) {
    dialogue = { ...talk, i: 0 };
    showDialogueLine();
    if (music) music.playSfx('pickup');
    return;
  }
  const soaked = soak.soak(state.pos, elapsed);
  if (soaked) {
    showBanner('♨ 泡进温泉啦', '雪莲温泉暖身 25 秒 · 速度提升', 4600);
    if (music) music.playSfx('pickup');
  } else if (soak.nearPool(state.pos)) {
    showModeToast('刚泡过，缓一会儿再来');
  }
}
// Achievement codex (G): live progress across every system.
let codexOpen = false;
function renderCodex() {
  const entries = buildCodex({
    legsDone: run.results?.length ?? (run.finished ? 5 : run.leg),
    raceBest: race.best, shards: shardHunt.count, eggs: hunt.count ?? 0,
    sideDone: sideQuests.doneCount, deerFed: herd.fedCount,
    soaks: soak.soaks, thermalRides, fishSpecies: fishing.speciesSeen.size,
    letters: letters.count, storms: storm.witnessed,
  });
  document.getElementById('codexRows').innerHTML = entries.map(x =>
    `<div class="codexRow${x.done ? ' done' : ''}"><span class="ic">${x.icon}</span>` +
    `<span class="nm">${x.name}<small>${x.desc}</small></span>` +
    `<span class="pg">${x.done ? '✓ ' : ''}${x.cur}/${x.goal}</span></div>`).join('');
  return entries;
}
function toggleCodex(open) {
  codexOpen = open === undefined ? !codexOpen : open;
  if (codexOpen) renderCodex();
  document.getElementById('codex').classList.toggle('open', codexOpen);
}
function restartRoute() {
  run.reset();
  race.reset();
  state.pos.set(PLACES.village.x - 26, 0, PLACES.village.z + 34);
  state.pos.y = groundHeight(state.pos.x, state.pos.z);
  state.velX = state.velZ = state.speed = 0;
  setMode('walk');
  showBanner('新的一趟 · 雪峡邮路重开',
    '去木屋村取一包灯油 · follow the golden pillar');
}

// ---------------------------------------------------------------- input
function markStarted() {
  if (!started) {
    started = true;
    document.getElementById('help').style.display = 'none';
    ensureAudio();
  }
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'tab') {
    e.preventDefault();
    if (codexOpen) toggleCodex(false); else toggleSettings();
    return;
  }
  if (k === 'g') { markStarted(); toggleCodex(); return; }
  if (k === 'm') { ensureAudio(); toggleMusicMute(); return; }
  if (settingsOpen) return;
  markStarted();
  if (k === 'w' || k === 'arrowup') input.forward = true;
  if (k === 's' || k === 'arrowdown') input.back = true;
  if (k === 'a' || k === 'arrowleft') input.left = true;
  if (k === 'd' || k === 'arrowright') input.right = true;
  if (k === 'shift') input.hurry = true;
  if (k === ' ') { input.jump = true; e.preventDefault(); }
  if (k === 'r') restartRoute();
  if (k === 'f') feedDeer();
  if (k === 'e') interact();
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
let dragging = false, lastX = 0, lastY = 0, lastDragAt = -10;
canvas.addEventListener('pointerdown', e => {
  if (settingsOpen) return;
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  markStarted();
});
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', e => {
  if (!dragging || settingsOpen) return;
  // Sensitivity slider scales both axes directly.
  camYaw -= (e.clientX - lastX) * 0.005 * settings.sensitivity;
  camPitch = THREE.MathUtils.clamp(
    camPitch + (e.clientY - lastY) * 0.004 * settings.sensitivity, 0.02, 1.2);
  lastX = e.clientX; lastY = e.clientY; lastDragAt = elapsed;
});
addEventListener('wheel', e => {
  if (settingsOpen) return;
  settings.camDist = THREE.MathUtils.clamp(settings.camDist + Math.sign(e.deltaY) * 3, 16, 70);
  saveSettings(); refreshSettingsUI();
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
  document.getElementById('gearBtn').style.display = 'none';
  const poses = {
    // Cover: wing + lighthouse sky-ring + lighthouse + aurora in one frame.
    glide:      { pos: [-150, 98, -188], heading: -2.37, mode: 'glide',      yaw: -2.37 + Math.PI + 0.38, pitch: 0.05, dist: 17 },
    village:    { pos: [146, 0, 220],    heading: 0.25, mode: 'walk',       yaw: 0.95,                  pitch: 0.06, dist: 11.5 },
    lake:       { pos: [-172, 0, 92],    heading: -1.0, mode: 'snowmobile', yaw: -1.0 + Math.PI + 0.95, pitch: 0.04, dist: 12.5 },
    lighthouse: { pos: [-34, 56, -108],  heading: -2.44, mode: 'glide',      yaw: -2.44 + Math.PI + 0.45, pitch: 0.08, dist: 15 },
    // New region: courier at the steaming pools, crystal cave + gate behind.
    grotto:     { pos: [302, 0, 150],    heading: 2.95,  mode: 'walk',       yaw: 2.95 + Math.PI - 0.55, pitch: 0.15, dist: 17 }, 
  };
  const p = poses[shot] || poses.glide;
  state.pos.set(p.pos[0], p.pos[1] || groundHeight(p.pos[0], p.pos[2]), p.pos[2]);
  state.heading = p.heading; camYaw = p.yaw; camPitch = p.pitch;
  camDist = camDistTarget = p.dist;
  camTargetSmooth.copy(state.pos).y += 4.2;
  setMode(p.mode, true);
  if (shot === 'glide') { run.leg = 3; run.phase = 'pickup'; race.active = true; race.next = 7; race.startedAt = -96;
    storm.offset = storm.duration / 2; storm.witnessed = 1; // aurora storm peak + meteors on the cover
  }
  if (shot === 'lake') { run.leg = 0; run.phase = 'deliver'; race.active = true; race.next = 2; race.startedAt = -42;
    // Stage the fishing minigame mid-reel with a fish leaping.
    state.pos.set(-172, groundHeight(-172, 96), 96); state.heading = -0.5; camYaw = 2.2; camPitch = 0.1; camDist = camDistTarget = 13;
    camTargetSmooth.copy(state.pos).y += 4.2; setMode('walk', true);
    fishing.phase = 'reel'; fishing.reelRound = 1; fishing.reelStart = -0.42;
    fishing.caught.push({ species: { name: '冰湖鳟' }, cm: 41 });
    fishing.speciesSeen = new Set(['perch', 'trout', 'gold']);
    fishingFx.fishBody.material.color.set(0xffc94d); fishingFx.leapAt = -0.55;
    letters.found = new Set(['village', 'lake']);
  }
  if (shot === 'village') {
    race.active = true; race.next = 1; race.startedAt = -18;
    herd.deer[0].fed = true; herd.deer[1].fed = true;
    // Stage two deer by the campfire so the herd reads in the photo.
    Object.assign(herd.deer[0], { x: 137, z: 211, heading: 2.3, state: 'graze', speed: 0 });
    Object.assign(herd.deer[1], { x: 158, z: 207, heading: -0.7, state: 'wander', speed: 0 });
    Object.assign(herd.deer[2], { x: 132, z: 224, heading: 1.1, state: 'graze', speed: 0 });
    sideQuests.state.set('granny', 'active');
    dialogue = { villager: villagers.figures[0].v,
      lines: ['哎呀，信使丫头。风把我挂在村口的灯笼吹跑了，夜里它会自己发光，帮婆婆找回来吧。'],
      i: 0, event: 'remind' };
    showDialogueLine();
    celebrate(150, 196, 4);
    for (let i = 0; i < 22; i++) fireworks.update(0.045);
  }
  if (shot === 'lighthouse') { run.leg = 1; run.phase = 'pickup'; race.active = true; race.next = 4; race.startedAt = -63; }
  if (shot === 'grotto') {
    run.leg = 2; run.phase = 'deliver'; race.active = true; race.next = 5; race.startedAt = -74;
    shardHunt.found = new Set([0, 2, 3, 6, 7]); // HUD shows 5/12, grotto shard still glowing
    dayCycle.t = dayCycle.period * 0.52; // deep aurora night over the spring
    soak.soaks = 1; soak.until = 9999; sideQuests.state.set('keeper-spring', 'done');
    celebrate(322, 104, 4);
    for (let i = 0; i < 22; i++) fireworks.update(0.045);
  }
}

// ---------------------------------------------------------------- poses
// One numeric pose per mode; transitions lerp every field.
function poseFor(mode, elapsed) {
  const speedAbs = Math.abs(state.speed);
  const stride = Math.min(speedAbs / 14, 1.6);
  const swing = Math.sin(stridePhase) * 0.72 * stride;
  const lean = THREE.MathUtils.clamp(state.turnVel * 0.16, -0.3, 0.3);
  if (mode === 'walk') {
    const squash = state.landTimer > 0 ? Math.sin((state.landTimer / 0.28) * Math.PI) * 0.16 : 0;
    return {
      bodyY: Math.abs(Math.sin(stridePhase)) * 0.13 * stride - squash,
      bodyZ: 0, bodyRX: 0.1 * stride + squash * 0.7,
      bodyRZ: Math.sin(stridePhase) * 0.035 * stride + lean * 0.5,
      legLX: swing, legRX: -swing, legLZ: 0, legRZ: 0,
      kneeL: Math.max(0, -Math.cos(stridePhase)) * 0.95 * stride + 0.06 + squash * 1.6,
      kneeR: Math.max(0, Math.cos(stridePhase)) * 0.95 * stride + 0.06 + squash * 1.6,
      armLX: -swing * 0.85, armRX: swing * 0.85, armLZ: -0.16, armRZ: 0.16,
      elbowL: -0.45 - Math.max(0, swing) * 0.5,
      elbowR: -0.45 - Math.max(0, -swing) * 0.5,
      headX: 0, headY: Math.sin(elapsed * 0.7) * 0.14,
    };
  }
  if (mode === 'snowmobile') {
    return {
      bodyY: -0.52 + Math.sin(elapsed * 13) * 0.015, bodyZ: -0.55,
      bodyRX: 0.34, bodyRZ: lean,
      legLX: -1.42, legRX: -1.42, legLZ: -0.34, legRZ: 0.34,
      kneeL: 1.62, kneeR: 1.62,
      armLX: -1.02, armRX: -1.02, armLZ: -0.42, armRZ: 0.42,
      elbowL: -0.38, elbowR: -0.38,
      headX: -0.22, headY: THREE.MathUtils.clamp(state.turnVel * 0.22, -0.35, 0.35),
    };
  }
  return { // glide: prone hang under the wing
    bodyY: 1.55, bodyZ: -0.4, bodyRX: 1.08, bodyRZ: lean * 0.6,
    legLX: 0.16 + Math.sin(elapsed * 2.1) * 0.09,
    legRX: 0.16 - Math.sin(elapsed * 2.1) * 0.09,
    legLZ: -0.06, legRZ: 0.06,
    kneeL: 0.34 + Math.sin(elapsed * 2.1 + 1) * 0.12,
    kneeR: 0.34 - Math.sin(elapsed * 2.1 + 1) * 0.12,
    armLX: -2.35, armRX: -2.35, armLZ: -0.5, armRZ: 0.5,
    elbowL: -0.3, elbowR: -0.3,
    headX: -0.85, headY: Math.sin(elapsed * 0.5) * 0.18,
  };
}
function applyPose(pose) {
  const [armL, armR] = courier.arms;
  const [legL, legR] = courier.legs;
  courier.body.position.set(0, pose.bodyY, pose.bodyZ);
  courier.body.rotation.set(pose.bodyRX, 0, pose.bodyRZ);
  legL.hip.rotation.set(pose.legLX, 0, pose.legLZ);
  legR.hip.rotation.set(pose.legRX, 0, pose.legRZ);
  legL.knee.rotation.x = pose.kneeL;
  legR.knee.rotation.x = pose.kneeR;
  armL.shoulder.rotation.set(pose.armLX, 0, pose.armLZ);
  armR.shoulder.rotation.set(pose.armRX, 0, pose.armRZ);
  armL.elbow.rotation.x = pose.elbowL;
  armR.elbow.rotation.x = pose.elbowR;
  courier.head.rotation.set(pose.headX, pose.headY, 0);
}
const smooth = t => t * t * (3 - 2 * t);

const clock = new THREE.Clock();
let elapsed = 0, mapTimer = 0, lastBumpAt = -10;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  if (started && !shot && !settingsOpen && !dialogue && !codexOpen && !fishing.active) {
    moveCourier(state, input, dt,
      settings.moveSpeed * herd.boostScale(elapsed)
        * sideQuests.blessingScale(elapsed) * soak.scale(elapsed), camYaw);
    const lift = thermalLift(state.pos, state.mode);
    if (lift > 0) {
      state.pos.y += lift * dt;
      state.vy = Math.max(state.vy, lift * 0.7);
      if (!wasInThermal) {
        thermalRides++;
        showModeToast('🌀 乘上气流柱 · 爬升中！');
        if (music) music.playSfx('switch');
      }
    }
    wasInThermal = lift > 0;
    const gust = weather.gustForce(elapsed, state.mode);
    state.pos.x += gust.x * dt; state.pos.z += gust.z * dt;
    // Solid world: slide out of cabins, trees, towers, keepers.
    const pushes = resolveCollisions(state.pos, state.pos.y, MODES[state.mode].radius, collisionIndex);
    if (pushes > 0 && music && Math.abs(state.speed) > 9 && elapsed - lastBumpAt > 0.45) {
      lastBumpAt = elapsed;
      music.playSfx('bump');
    }
    // Collision may have pushed her into a slope; never sink under terrain.
    const g = groundHeight(state.pos.x, state.pos.z);
    if (state.mode !== 'glide' && state.pos.y < g) state.pos.y = g;
  }
  // Stride phase advances with actual speed, so feet match the ground.
  stridePhase += Math.abs(state.speed) * dt * 0.62;

  // Mode transition progress drives pose + vehicle + camera blends.
  let blendK = 1;
  if (transition) {
    transition.t += dt;
    blendK = smooth(Math.min(1, transition.t / transition.dur));
    applyVehicleBlend(transition.from, transition.to, blendK);
    if (transition.t >= transition.dur) transition = null;
  }
  const pose = poseFor(state.mode, elapsed);
  if (transition) {
    const fromPose = poseFor(transition.from, elapsed);
    for (const key of Object.keys(pose)) {
      pose[key] = fromPose[key] + (pose[key] - fromPose[key]) * blendK;
    }
  }
  applyPose(pose);

  courier.group.position.copy(state.pos);
  courier.group.rotation.y = state.heading;
  const stride = Math.min(Math.abs(state.speed) / 14, 1.6);
  // Scarf streams harder the faster she goes (glide = full banner).
  const wind = Math.min(Math.abs(state.speed) / 30, 1.4);
  courier.scarfTail.rotation.x = 0.35 + Math.sin(elapsed * 6) * (0.2 + wind * 0.16)
    + Math.abs(state.speed) * 0.028;
  courier.scarfTail.rotation.z = Math.sin(elapsed * 4.3) * (0.16 + wind * 0.14);
  courier.tailB.rotation.x = Math.sin(elapsed * 7.3) * (0.35 + wind * 0.3)
    + Math.abs(state.speed) * 0.02;
  courier.tailB.rotation.z = Math.cos(elapsed * 5.6) * (0.14 + wind * 0.16);
  courier.lantern.rotation.x = Math.sin(elapsed * 5.1) * (0.1 + stride * 0.14);
  courier.lantern.rotation.z = Math.cos(elapsed * 4.2) * 0.1;
  courier.wing.rotation.z = Math.sin(elapsed * 1.7) * 0.045;
  courier.wing.rotation.x = Math.sin(elapsed * 2.3) * 0.03;
  const bankTarget = state.mode === 'glide'
    ? THREE.MathUtils.clamp(state.turnVel * 0.32, -0.45, 0.45)
    : state.mode === 'snowmobile'
      ? THREE.MathUtils.clamp(state.turnVel * 0.14, -0.2, 0.2) : 0;
  courier.group.rotation.z += (bankTarget - courier.group.rotation.z)
    * (1 - Math.exp(-dt * 4));

  // World life: lighthouse beam, gondolas, waterfall shimmer, waving keepers.
  world.beamPivot.rotation.y = elapsed * 0.55;
  world.gondolas.forEach((g, i) => {
    const t = (elapsed * 0.018 + i / 3) % 1;
    const tt = t < 0.5 ? t * 2 : 2 - t * 2;
    g.position.lerpVectors(world.cableBase, world.cableTop, tt);
    g.position.y -= 1.2;
  });
  for (const [keeperKey, keeper] of Object.entries(world.keepers)) {
    // The keeper you are heading to bounces higher and faces you, so the
    // hand-over point reads from across the snowfield.
    const isTarget = keeperKey === run.targetKey && !run.finished;
    keeper.userData.waveArm.rotation.z = -2.5 + Math.sin(elapsed * 5) * 0.28;
    if (keeper.userData.waveElbow) {
      keeper.userData.waveElbow.rotation.z = -0.35 + Math.sin(elapsed * 5 + 0.7) * 0.55;
    }
    if (keeper.userData.head) {
      keeper.userData.head.rotation.y = Math.sin(elapsed * 0.8 + keeper.position.x) * 0.22;
      keeper.userData.head.rotation.z = Math.sin(elapsed * 2.6) * 0.05;
    }
    keeper.position.y = groundHeight(keeper.position.x, keeper.position.z)
      + Math.abs(Math.sin(elapsed * (isTarget ? 4.4 : 2.6))) * (isTarget ? 0.42 : 0.16);
    if (isTarget) {
      const want = Math.atan2(state.pos.x - keeper.position.x,
        state.pos.z - keeper.position.z);
      keeper.rotation.y += wrapAngle(want - keeper.rotation.y)
        * (1 - Math.exp(-dt * 3));
    }
  }
  if (scene.userData.riverMat) scene.userData.riverMat.uniforms.uTime.value = elapsed;
  animateLandmarks(world, elapsed);
  animateSky(sky, elapsed, state.pos);
  animateDetails(details, elapsed);
  animateGrotto(grotto, elapsed);
  animateVillagers(villagers, sideQuests, elapsed, state.pos);
  animateThermals(thermals, elapsed);
  fireworks.update(dt);
  animateSkyLanterns(skyLanterns, elapsed);
  animateWisps(wisps, elapsed);
  animateShards(shardMeshes, shardHunt, elapsed);
  animateFishing(fishingFx, fishing, elapsed);
  animateLetters(letterMeshes, letters, elapsed);
  animateMeteors(meteors, storm, elapsed, state.pos);
  if (!shot) dayCycle.update(dt);
  { // Re-light the world for dusk / aurora night / dawn.
    const L = dayCycle.lighting();
    sun.intensity = L.sun; hemi.intensity = L.hemi; ambient.intensity = L.ambient;
    bounce.intensity = L.bounce; auroraLight.intensity = L.auroraLight;
    renderer.toneMappingExposure = L.exposure;
    if (scene.fog) scene.fog.color.copy(L.fog);
    sky.auroras.forEach((m, i) => {
      m.material.uniforms.uStrength.value = (0.88 - i * 0.16) * L.aurora * storm.factor(elapsed);
    });
  }

  // Quest progress and the golden guide pillar.
  if (started && !shot) {
    const event = run.update(state.pos, elapsed);
    if (event) {
      showBanner(event.title,
        event.type === 'finish' ? `${event.sub} ${run.scoreLine()} · 按 R 再跑一趟` : event.sub,
        event.type === 'finish' ? 6500 : 4200);
      if (music) music.playSfx(event.type === 'finish' ? 'finish' : event.type);
      if (event.type === 'finish') celebrate(state.pos.x, state.pos.z, 6);
      // Long leg ahead on foot: nudge toward wheels or wings once.
      if (event.type === 'pickup' && event.suggestedMode && state.mode === 'walk') {
        setTimeout(() => showModeToast(event.suggestedMode === 'glide'
          ? '长程上山 · 按 3 展开滑翔翼' : '长程 · 按 2 骑雪地摩托更快'), 900);
      }
    }
  }
  const eggPositions = animateEggs(eggs, elapsed);
  if (started && !shot) {
    const catWorld = new THREE.Vector3();
    eggs.cat.getWorldPosition(catWorld);
    eggPositions.cat = { x: catWorld.x, z: catWorld.z };
    for (const ev of hunt.update(state.pos, eggPositions)) {
      if (ev.type === 'found') {
        showBanner(`🥚 发现彩蛋 · ${ev.egg.name}`,
          `${ev.egg.found} 彩蛋 ${ev.count}/${ev.total}`, 4600);
        if (music) music.playSfx('pickup');
      } else {
        showModeToast(`✨ ${ev.egg.near}`);
      }
    }
  }
  // Ring race / weather / herd tick.
  animateRings(ringMeshes, race, elapsed);
  animateHerd(deerMeshes, herd, elapsed);
  if (started && !shot) {
    herd.update(dt, elapsed, state.pos, Math.abs(state.speed));
    const rev = race.update(state.pos, elapsed);
    if (rev?.type === 'ring') {
      showModeToast(`◎ ${rev.name} ${rev.index}/${rev.total} · 下一环已点亮`);
      if (music) music.playSfx('pickup');
    } else if (rev?.type === 'race-finish') {
      celebrate(state.pos.x, state.pos.z, 5);
      showBanner(`🏁 星环竞速 ${rev.grade} 级 · ${rev.seconds.toFixed(1)}s`,
        rev.isBest ? '新纪录！八环全穿 · 按 R 再跑' : '八环全穿 · 按 R 再跑', 6000);
      if (music) music.playSfx('finish');
      try { localStorage.setItem('snowcanyon-ring-best', String(race.best)); } catch {}
    }
    const sev = shardHunt.update(state.pos);
    if (sev) {
      if (sev.achievement) {
        celebrate(state.pos.x, state.pos.z, 5);
        showBanner(sev.achievement.title, sev.achievement.sub, 6000);
        if (music) music.playSfx('finish');
      } else {
        showBanner(`✦ 极光碎片 · ${sev.name}`, `已收集 ${sev.count}/${sev.total}`, 4200);
        if (music) music.playSfx('pickup');
      }
    }
    const fetched = sideQuests.update(state.pos);
    if (fetched) {
      showBanner(`💬 找到${fetched.villager.item}`,
        `带回去给${fetched.villager.name}`, 4600);
      if (music) music.playSfx('pickup');
    }
    const fev = fishing.update(elapsed);
    if (fev?.type === 'bite') { showModeToast('🎣 咬钩了！快按 E！'); if (music) music.playSfx('pickup'); }
    if (fev?.type === 'missed') showModeToast('🐟 没赶上，鱼跑了');
    if (storm.update(elapsed)) {
      showBanner('🌌 极光爆发！', '流星雨划过雪峡 · 碎片的光更亮了', 5600);
      if (music) music.playSfx('finish');
    }
    const lev = letters.update(state.pos);
    if (lev && !dialogue) {
      dialogue = { villager: { name: `✉ ${lev.letter.title}`, en: lev.letter.from },
        lines: [...lev.letter.lines,
          lev.complete ? '六封信集齐了——雪峡的故事，圆满了。' : `遗失信件 ${lev.count}/${lev.total}`],
        i: 0, event: lev.complete ? 'letters-complete' : 'letter' };
      showDialogueLine();
      if (music) music.playSfx('pickup');
    }
    const front = weather.update(dt);
    if (front) {
      showModeToast(front === 'blizzard' ? '🌨 暴风雪来了 · 滑翔注意侧风'
        : front === 'snowfall' ? '❄ 开始飘雪' : '✨ 云开雾散 · 极光回来了');
    }
  }
  const wspec = weather.blended();
  if (scene.fog) { scene.fog.near = wspec.fogNear; scene.fog.far = wspec.fogFar; }
  sky.snow.material.opacity = Math.min(1, 0.35 + wspec.snow * 0.45);
  sky.snow.material.size = 0.45 + wspec.snow * 0.35;
  document.getElementById('gameplay').textContent =
    `${race.label(elapsed)}　${herd.label(elapsed)}　${sideQuests.label()}` +
    (soak.label(elapsed) ? `　${soak.label(elapsed)}` : '') +
    (sideQuests.objective() ? `　${sideQuests.objective().label}` : '');
  document.getElementById('weather').textContent =
    `${dayCycle.label} · 天气 ${wspec.cn}${state.mode === 'glide' && wspec.wind > 3 ? ' · 侧风!' : ''}　${shardHunt.label()}　${letters.label()}` +
    (fishing.label() ? `　${fishing.label()}` : '') +
    (storm.factor(elapsed) > 1.3 ? '　🌌 极光爆发中' : '');
  { // Reel needle bar: visible only while reeling.
    const bar = document.getElementById('fishBar');
    const reeling = fishing.phase === 'reel';
    bar.classList.toggle('show', reeling);
    if (reeling) {
      const z = fishing.zone();
      document.getElementById('fishZone').style.left = (z.lo * 100) + '%';
      document.getElementById('fishZone').style.width = ((z.hi - z.lo) * 100) + '%';
      document.getElementById('fishNeedle').style.left = (fishing.needle(elapsed) * 100) + '%';
    }
  }
  if (music) music.setMood(desiredMood()); // eases layers between moods
  const target = run.target;
  world.pillar.position.set(target.x, groundHeight(target.x, target.z), target.z);
  world.pillar.rotation.y = elapsed * 0.8;
  // Pillar swells as you close in: a proximity heartbeat for the lost.
  const targetDist = run.distanceTo(state.pos);
  const swell = run.finished ? 0.6
    : 1 + Math.max(0, 1 - targetDist / 160) * (0.55 + 0.3 * Math.sin(elapsed * 5));
  world.pillar.scale.set(swell, 1, swell);
  updateQuest(run, state.pos, MODES[state.mode].label, elapsed, camYaw, hunt.label());
  mapTimer -= dt;
  if (mapTimer <= 0) { drawMinimap(state.pos, state.heading, run.targetKey, elapsed, sideQuests.objective()); mapTimer = 0.12; }

  // Gentle auto-follow: while moving and not dragging (and not just
  // after a drag), the camera eases in behind her heading so the view
  // and the WASD directions stay in agreement. It never fights the
  // player: running back toward the camera leaves the view alone.
  if (!shot && started && !dragging && elapsed - lastDragAt > 1.4) {
    const v = Math.hypot(state.velX, state.velZ);
    if (v > 4) {
      const behind = state.heading + Math.PI;
      const diff = wrapAngle(behind - camYaw);
      if (Math.abs(diff) < 1.9) {
        camYaw += diff * (1 - Math.exp(-dt * 0.55));
      }
    }
  }
  // Speed FOV: a few degrees wider on the sled / wing for pace feel.
  if (!shot) {
    const v = Math.hypot(state.velX, state.velZ);
    const targetFov = 50 + Math.min(8, Math.max(0, v - 14) * 0.22);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 3));
      camera.updateProjectionMatrix();
    }
  }

  // Chase camera: damped target + distance, terrain and obstacle aware so
  // it pulls in instead of clipping through cabins or the lighthouse.
  if (!shot) camDistTarget = settings.camDist + MODE_CAM_OFFSET[state.mode];
  camDist += (camDistTarget - camDist) * (1 - Math.exp(-dt * 3.2));
  const camTarget = state.pos.clone().add(new THREE.Vector3(0, 4.2, 0));
  camTargetSmooth.lerp(camTarget, shot ? 1 : 1 - Math.exp(-dt * 7));
  const camDir = new THREE.Vector3(
    Math.sin(camYaw) * Math.cos(camPitch),
    Math.sin(camPitch),
    Math.cos(camYaw) * Math.cos(camPitch));
  const camPos = camTargetSmooth.clone().add(camDir.multiplyScalar(camDist));
  const minY = groundHeight(camPos.x, camPos.z) + 2.6;
  if (camPos.y < minY) camPos.y = minY;
  if (!shot) resolveCollisions(camPos, camPos.y - 1.5, 1.4, collisionIndex);
  camera.position.lerp(camPos, shot ? 1 : 1 - Math.exp(-dt * 5.5));
  camera.lookAt(camTargetSmooth);
  sun.position.set(state.pos.x - 420, state.pos.y + 260, state.pos.z - 620);
  sun.target.position.copy(state.pos);

  // Wind follows speed and the volume setting.
  if (windGain && audioCtx) {
    const speedFrac = Math.min(1, Math.abs(state.speed) / 44);
    const targetGain = settings.volume * (0.015 + speedFrac * 0.11 + weather.blended().wind * 0.006);
    windGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.25);
    windFilter.frequency.setTargetAtTime(340 + speedFrac * 620, audioCtx.currentTime, 0.3);
  }

  renderer.render(scene, camera);
}
frame();

// Test/debug hook: lets automated checks drive the real game state.
window.__game = {
  state, input, settings, setMode, toggleSettings,
  get transition() { return transition; },
  get camYaw() { return camYaw; },
  get camDist() { return camDist; },
  get music() { return music; },
  toggleMusicMute, desiredMood,
  colliders: world.colliders, collisionIndex, run, restartRoute, hunt, eggs, race, weather, herd, feedDeer, shardHunt, dayCycle,
  groundHeight, PLACES, sideQuests, soak, interact, toggleCodex, renderCodex,
  get dialogue() { return dialogue; }, get thermalRides() { return thermalRides; }, fireworks, celebrate, fishing, storm, letters, fishPress,
  start() { markStarted(); },
  get elapsed() { return elapsed; },
};
