// Music engine checks with a fake AudioContext: composition shape,
// lookahead scheduling across the full 32-bar loop, volume/mute/mood
// wiring, sfx, and static main.js/index.html integration.
import { readFileSync } from 'node:fs';
import { MusicEngine, SECTIONS, TOTAL_BARS, BPM, barInfo, midiHz, MOODS }
  from '../game/src/music.js';

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name); }
}

// ---- composition ----
check('four sections', SECTIONS.length === 4);
check('32 bars total', TOTAL_BARS === 32);
check('tempo is a gentle 84bpm', BPM === 84);
check('loop is about 91 seconds', Math.abs(TOTAL_BARS * 4 * 60 / BPM - 91.4) < 1);
check('barInfo wraps around the loop',
  barInfo(0).chordName === barInfo(TOTAL_BARS).chordName &&
  barInfo(-1).section === 'aurora');
let melodyOk = true, notes = 0;
for (let b = 0; b < TOTAL_BARS; b++) {
  const info = barInfo(b);
  if (!info.chord || info.chord.pad.length !== 4 || info.chord.arp.length !== 4) melodyOk = false;
  for (const [beat, midi, len] of info.melody) {
    notes++;
    if (beat < 0 || beat >= 4 || len <= 0 || midi < 60 || midi > 90) melodyOk = false;
  }
}
check('every bar has chord voicings and in-range melody', melodyOk && notes > 60);
check('sections have distinct melodies (no monotone loop)',
  JSON.stringify(SECTIONS[0].melody) !== JSON.stringify(SECTIONS[2].melody) &&
  JSON.stringify(SECTIONS[0].melody) !== JSON.stringify(SECTIONS[3].melody));
check('aurora section is sparser than theme',
  SECTIONS[3].melody.flat().length < SECTIONS[0].melody.flat().length);
check('midiHz A4 = 440', Math.abs(midiHz(69) - 440) < 0.001);

// ---- fake WebAudio ----
class FakeParam {
  constructor(v = 0) { this.value = v; this.lastTarget = null; }
  setValueAtTime(v) { this.value = v; }
  linearRampToValueAtTime(v) { this.value = v; }
  exponentialRampToValueAtTime(v) { this.value = v; }
  setTargetAtTime(v) { this.lastTarget = v; this.value = v; }
}
class FakeNode {
  constructor() {
    this.gain = new FakeParam(1);
    this.frequency = new FakeParam(440);
    this.Q = new FakeParam(1);
    this.detune = new FakeParam(0);
    this.delayTime = new FakeParam(0);
    this.pan = new FakeParam(0);
    this.threshold = new FakeParam(0);
    this.ratio = new FakeParam(1);
    this.attack = new FakeParam(0);
    this.release = new FakeParam(0);
    this.type = ''; this.buffer = null; this.loop = false;
    this.started = 0; this.stopped = 0;
  }
  connect(dest) { return dest; }
  start() { this.started++; }
  stop() { this.stopped++; }
}
class FakeCtx {
  constructor() {
    this.sampleRate = 44100;
    this.currentTime = 0;
    this.destination = new FakeNode();
    this.state = 'running';
  }
  createGain() { return new FakeNode(); }
  createOscillator() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); }
  createBufferSource() { return new FakeNode(); }
  createDelay() { return new FakeNode(); }
  createDynamicsCompressor() { return new FakeNode(); }
  createConvolver() { return new FakeNode(); }
  createStereoPanner() { return new FakeNode(); }
  createBuffer(channels, length) {
    return { getChannelData: () => new Float32Array(length) };
  }
  resume() { this.state = 'running'; }
}

const ctx = new FakeCtx();
const engine = new MusicEngine(ctx);
check('engine builds layer buses', ['pad', 'arp', 'perc', 'bell', 'melody', 'bass']
  .every(n => engine.layers[n]));
engine.setVolume(0.6);
engine.start();
check('start schedules the first bar(s)', engine.started && engine.notesScheduled > 30);
check('master fades to music volume', Math.abs(engine.master.gain.lastTarget - 0.54) < 0.001);
const barSeconds = 4 * 60 / BPM;
// Play through the whole loop plus a bit, ticking the scheduler.
for (let t = 0; t < TOTAL_BARS + 2; t++) {
  ctx.currentTime += barSeconds;
  engine.tick();
}
check('scheduler advances through all sections', engine.barIndex >= TOTAL_BARS);
check('full loop schedules hundreds of notes', engine.notesScheduled > 900);
const before = engine.notesScheduled;
ctx.currentTime += barSeconds * 4;
engine.tick();
check('music keeps looping seamlessly', engine.notesScheduled > before);

engine.setVolume(0.25);
check('volume slider reaches master gain',
  Math.abs(engine.master.gain.lastTarget - 0.225) < 0.001);
engine.setMuted(true);
check('mute silences master', engine.master.gain.lastTarget === 0);
engine.setMuted(false);
check('unmute restores volume', Math.abs(engine.master.gain.lastTarget - 0.225) < 0.001);
engine.setVolume(2);
check('volume clamps to 1', engine.volume === 1);

engine.setMood('glide');
check('glide mood drops percussion', engine.layers.perc.gain.lastTarget === 0);
check('glide mood raises bells', engine.layers.bell.gain.lastTarget === MOODS.glide.bell);
engine.setMood('ride');
check('ride mood brings groove forward', engine.layers.perc.gain.lastTarget === MOODS.ride.perc);
engine.setMood('aurora');
check('aurora mood is dreamiest', engine.layers.pad.gain.lastTarget === MOODS.aurora.pad);
engine.setMood('nonsense');
check('invalid mood ignored', engine.mood === 'aurora');

for (const sfx of ['pickup', 'deliver', 'finish', 'switch', 'bump']) {
  const n = engine.notesScheduled;
  engine.playSfx(sfx);
  check('sfx plays: ' + sfx, engine.notesScheduled > n);
}
engine.stop();
check('stop halts scheduler and fades out',
  !engine.started && engine.master.gain.lastTarget === 0);

// ---- static integration wiring ----
const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../game/src/main.js', import.meta.url), 'utf8');
for (const id of ['setMusic', 'oMusic', 'setMusicMute']) {
  check('html has #' + id, html.includes('id="' + id + '"'));
  check('main binds #' + id, main.includes("getElementById('" + id + "')"));
}
check('music volume is a saved setting',
  main.includes('musicVolume: 0.6') && main.includes('settings.musicVolume'));
check('music mute is a saved setting',
  main.includes('musicMuted: false') && main.includes('settings.musicMuted'));
check('settings still persist to localStorage',
  main.includes('localStorage.setItem(SETTINGS_KEY'));
check('M key toggles music mute', main.includes("k === 'm'") && main.includes('toggleMusicMute'));
check('HUD hints the M key', html.includes('<b>M</b> music'));
check('first interaction starts audio+music',
  main.includes('function markStarted()') && main.includes('ensureAudio();') &&
  main.includes('new MusicEngine(audioCtx)') && main.includes('music.start()'));
check('gear click also unlocks audio', /gearBtn[\s\S]{0,200}ensureAudio\(\)/.test(main));
check('mood follows mode and lighthouse leg',
  main.includes("return 'aurora'") && main.includes("return 'glide'") &&
  main.includes("return 'ride'") && main.includes('music.setMood(desiredMood())'));
check('quest sfx wired', main.includes("'pickup'") && main.includes("'deliver'") &&
  main.includes("'finish'"));
check('switch and bump sfx wired',
  main.includes("music.playSfx('switch')") && main.includes("music.playSfx('bump')"));
check('no external audio files or network in music.js',
  !/https?:|fetch\(|\.mp3|\.ogg|\.wav/.test(
    readFileSync(new URL('../game/src/music.js', import.meta.url), 'utf8')));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
