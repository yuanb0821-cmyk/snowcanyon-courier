// Background music for Snowcanyon Courier — fully procedural WebAudio,
// no audio files, no network. An original dusk-canyon theme in D major:
// a warm piano-like melody over plucked arpeggios, string pads, a soft
// walking bass and brush-light percussion. Four 8-bar sections (theme,
// lift, theme variation, aurora) loop seamlessly (~91s at 84bpm) so it
// stays fresh. The mix adapts to how you travel: gliding drops the
// percussion and lets bells sparkle, the snowmobile brings the groove
// forward, and the aurora mood (lighthouse leg / finished run) turns
// dreamy. Gentle generated reverb + dotted delay give it canyon air.

export const BPM = 84;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
export const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

// Chord voicings: bass root, pad tones (strings), arp tones (plucked).
const CHORDS = {
  Dmaj7:  { bass: 38, pad: [57, 62, 66, 69], arp: [62, 66, 69, 73] },
  Bm7:    { bass: 35, pad: [59, 62, 66, 69], arp: [62, 66, 69, 71] },
  Gmaj7:  { bass: 43, pad: [55, 59, 62, 66], arp: [59, 62, 66, 71] },
  Aadd9:  { bass: 45, pad: [57, 61, 64, 71], arp: [61, 64, 69, 71] },
  FsharpM7: { bass: 42, pad: [57, 61, 64, 69], arp: [61, 64, 69, 73] },
  Em7:    { bass: 40, pad: [55, 59, 62, 64], arp: [59, 62, 64, 71] },
  A7sus:  { bass: 45, pad: [57, 62, 64, 67], arp: [62, 64, 69, 71] },
  DslashF: { bass: 42, pad: [57, 62, 66, 69], arp: [62, 66, 69, 73] },
};

// Melody phrases: per bar, [beat, midi, lengthInBeats]. D-major
// pentatonic-leaning so it sings over every chord; rests let it breathe.
const MELODY_A = [
  [[0, 78, 1.5], [1.5, 81, 1], [2.5, 78, 0.5], [3, 76, 1]],
  [[0, 74, 2], [2, 78, 1], [3, 81, 1]],
  [[0, 83, 1.5], [1.5, 81, 0.5], [2, 78, 2]],
  [[0, 76, 1], [1, 78, 1], [2, 81, 2]],
  [[0, 81, 1], [1, 78, 0.5], [1.5, 76, 0.5], [2, 74, 2]],
  [[0, 78, 2], [2, 76, 1], [3, 74, 1]],
  [[0, 76, 1.5], [1.5, 79, 0.5], [2, 81, 2]],
  [[0, 78, 1], [1, 76, 1], [2, 74, 2]],
];
const MELODY_B = [
  [[0, 81, 1], [1, 83, 1], [2, 81, 1], [3, 78, 1]],
  [[0, 79, 1.5], [1.5, 78, 0.5], [2, 76, 2]],
  [[0, 76, 1], [1, 79, 1], [2, 83, 1.5], [3.5, 81, 0.5]],
  [[0, 81, 2], [2, 78, 1], [3, 76, 1]],
  [[0, 78, 1], [1, 81, 1], [2, 83, 1], [3, 86, 1]],
  [[0, 83, 2], [2, 81, 1], [3, 79, 1]],
  [[0, 79, 1], [1, 76, 1], [2, 78, 2]],
  [[0, 76, 1.5], [1.5, 74, 0.5], [2, 73, 2]],
];
// Theme again, warmer ending that lands home before the aurora section.
const MELODY_A2 = [
  [[0, 78, 1.5], [1.5, 81, 1], [2.5, 83, 0.5], [3, 81, 1]],
  [[0, 78, 2], [2, 74, 2]],
  [[0, 79, 1], [1, 83, 1], [2, 81, 2]],
  [[0, 78, 1], [1, 76, 1], [2, 81, 1], [3, 78, 1]],
  [[0, 74, 1], [1, 78, 1], [2, 81, 2]],
  [[0, 83, 1.5], [1.5, 81, 0.5], [2, 78, 2]],
  [[0, 76, 2], [2, 79, 1], [3, 81, 1]],
  [[0, 81, 1], [1, 78, 1], [2, 74, 2]],
];
// Aurora: sparse, high, lots of air — bells carry this section.
const MELODY_C = [
  [[0, 86, 3]],
  [[1, 83, 2], [3, 81, 1]],
  [[0, 79, 3]],
  [[2, 81, 2]],
  [[0, 83, 2], [2, 86, 2]],
  [[1, 81, 3]],
  [[0, 79, 2], [2, 76, 2]],
  [[0, 74, 4]],
];

export const SECTIONS = [
  { name: 'theme', chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'Aadd9', 'Dmaj7', 'Bm7', 'Em7', 'A7sus'], melody: MELODY_A },
  { name: 'lift', chords: ['FsharpM7', 'Bm7', 'Em7', 'Aadd9', 'FsharpM7', 'Gmaj7', 'Em7', 'Aadd9'], melody: MELODY_B },
  { name: 'theme-variation', chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'Aadd9', 'Dmaj7', 'Bm7', 'Em7', 'Aadd9'], melody: MELODY_A2 },
  { name: 'aurora', chords: ['Gmaj7', 'DslashF', 'Em7', 'Bm7', 'Gmaj7', 'Aadd9', 'Dmaj7', 'Aadd9'], melody: MELODY_C },
];
export const TOTAL_BARS = SECTIONS.reduce((n, s) => n + s.chords.length, 0);

export function barInfo(barIndex) {
  let bar = ((barIndex % TOTAL_BARS) + TOTAL_BARS) % TOTAL_BARS;
  for (const section of SECTIONS) {
    if (bar < section.chords.length) {
      return {
        section: section.name,
        chord: CHORDS[section.chords[bar]],
        chordName: section.chords[bar],
        melody: section.melody[bar],
      };
    }
    bar -= section.chords.length;
  }
  throw new Error('unreachable');
}

// Mix per travel mood: layer gains the engine eases between.
export const MOODS = {
  walk:   { pad: 0.50, arp: 0.55, perc: 0.45, bell: 0.25, melody: 1.0 },
  ride:   { pad: 0.38, arp: 0.75, perc: 0.85, bell: 0.12, melody: 0.92 },
  glide:  { pad: 0.72, arp: 0.32, perc: 0.0,  bell: 0.8,  melody: 1.0 },
  aurora: { pad: 0.78, arp: 0.26, perc: 0.0,  bell: 1.0,  melody: 0.85 },
};

export class MusicEngine {
  constructor(ctx) {
    this.ctx = ctx;
    this.volume = 0.6;
    this.muted = false;
    this.mood = 'walk';
    this.started = false;
    this.barIndex = 0;
    this.nextBarTime = 0;
    this.timer = null;
    this.notesScheduled = 0;

    // Master chain: gentle compression so layers never clip harshly.
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    comp.attack.value = 0.01; comp.release.value = 0.24;
    this.master.connect(comp).connect(ctx.destination);

    // Generated hall: decaying noise impulse, plus a dotted-eighth
    // feedback delay — the canyon answering back, quietly.
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.8, 2.6);
    const verbGain = ctx.createGain(); verbGain.gain.value = 0.34;
    this.reverb.connect(verbGain).connect(this.master);
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = BEAT * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const fbFilter = ctx.createBiquadFilter();
    fbFilter.type = 'lowpass'; fbFilter.frequency.value = 2200;
    const delayGain = ctx.createGain(); delayGain.gain.value = 0.16;
    this.delay.connect(fbFilter).connect(fb).connect(this.delay);
    this.delay.connect(delayGain).connect(this.master);

    // Layer buses.
    this.layers = {};
    for (const name of ['pad', 'arp', 'perc', 'bell', 'melody', 'bass']) {
      const g = ctx.createGain();
      g.gain.value = name === 'bass' ? 0.8 : (MOODS.walk[name] ?? 0.5);
      g.connect(this.master);
      this.layers[name] = g;
    }
    // Melody and bells also feed the hall/delay; pads feed the hall.
    const melSend = ctx.createGain(); melSend.gain.value = 0.5;
    this.layers.melody.connect(melSend); melSend.connect(this.reverb); melSend.connect(this.delay);
    const bellSend = ctx.createGain(); bellSend.gain.value = 0.8;
    this.layers.bell.connect(bellSend); bellSend.connect(this.reverb);
    const padSend = ctx.createGain(); padSend.gain.value = 0.6;
    this.layers.pad.connect(padSend); padSend.connect(this.reverb);

    // Shared noise buffer for shaker / brush / sfx.
    const len = Math.floor(ctx.sampleRate * 1.2);
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // SFX bus: independent of music volume/mute, soft by design.
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.5;
    this.sfx.connect(comp);
    const sfxSend = ctx.createGain(); sfxSend.gain.value = 0.4;
    this.sfx.connect(sfxSend); sfxSend.connect(this.reverb);
  }

  _impulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buffer = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buffer;
  }

  _applyMaster(fade = 1.2) {
    const target = this.muted ? 0 : this.volume * 0.9;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, fade / 3);
  }
  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.started) this._applyMaster(0.25);
  }
  setMuted(muted) {
    this.muted = !!muted;
    if (this.started) this._applyMaster(0.35);
  }
  setMood(mood) {
    if (!MOODS[mood] || mood === this.mood) return;
    this.mood = mood;
    const mix = MOODS[mood];
    for (const [layer, value] of Object.entries(mix)) {
      this.layers[layer].gain.setTargetAtTime(value, this.ctx.currentTime, 1.1);
    }
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.barIndex = 0;
    this.nextBarTime = this.ctx.currentTime + 0.08;
    this._applyMaster(2.2); // fade in gently, never a blast
    this.tick();
    this.timer = setInterval(() => this.tick(), 90);
  }
  stop() {
    this.started = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
  }
  // Lookahead scheduler: keep ~0.35s of music queued.
  tick() {
    if (!this.started) return;
    while (this.nextBarTime < this.ctx.currentTime + 0.35) {
      this._scheduleBar(this.barIndex, this.nextBarTime);
      this.barIndex++;
      this.nextBarTime += BAR;
    }
  }

  _tone({ midi, time, dur, type = 'sine', gain = 0.2, attack = 0.01,
          decayTo = 0.0001, dest, detune = 0, filterFreq = 0, pan = 0 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = midiHz(midi);
    if (detune) osc.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), time + attack);
    g.gain.exponentialRampToValueAtTime(decayTo, time + dur);
    let head = osc;
    if (filterFreq) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq;
      osc.connect(f); head = f;
    }
    head.connect(g);
    if (pan && ctx.createStereoPanner) { // gentle stereo width
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.6, Math.min(0.6, pan));
      g.connect(p).connect(dest);
    } else {
      g.connect(dest);
    }
    osc.start(time);
    osc.stop(time + dur + 0.05);
    this.notesScheduled++;
    return osc;
  }

  // Piano-ish: fundamental + quiet harmonics, fast attack, long tail.
  _piano(midi, time, durBeats, gain = 0.24) {
    const dur = Math.max(0.9, durBeats * BEAT * 1.6);
    const pan = Math.max(-0.32, Math.min(0.32, (midi - 76) / 26));
    this._tone({ midi, time, dur, type: 'triangle', gain, attack: 0.006, pan, dest: this.layers.melody });
    this._tone({ midi: midi + 12, time, dur: dur * 0.45, type: 'sine', gain: gain * 0.32, attack: 0.004, dest: this.layers.melody });
    this._tone({ midi: midi + 19, time, dur: dur * 0.22, type: 'sine', gain: gain * 0.1, attack: 0.003, dest: this.layers.melody });
  }
  // Plucked string: brighter attack, quicker decay.
  _pluck(midi, time, gain = 0.1, pan = 0) {
    this._tone({ midi, time, dur: 0.85, type: 'triangle', gain, attack: 0.004, filterFreq: 3400, pan, dest: this.layers.arp });
    this._tone({ midi: midi + 12, time, dur: 0.3, type: 'sine', gain: gain * 0.22, attack: 0.003, dest: this.layers.arp });
  }
  _bell(midi, time, gain = 0.07) {
    this._tone({ midi, time, dur: 2.6, type: 'sine', gain, attack: 0.005, dest: this.layers.bell });
    this._tone({ midi: midi + 12, time, dur: 1.4, type: 'sine', gain: gain * 0.4, attack: 0.004, dest: this.layers.bell });
  }
  _padChord(chord, time) {
    for (const midi of chord.pad) {
      for (const detune of [-6, 6]) { // paired detuned saws = string section
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = midiHz(midi);
        osc.detune.value = detune;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 1050; f.Q.value = 0.4;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(0.021, time + 1.1);
        g.gain.setValueAtTime(0.021, time + BAR - 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, time + BAR + 0.55);
        osc.connect(f).connect(g);
        if (this.ctx.createStereoPanner) {
          const p = this.ctx.createStereoPanner();
          p.pan.value = detune < 0 ? -0.34 : 0.34;
          g.connect(p).connect(this.layers.pad);
        } else {
          g.connect(this.layers.pad);
        }
        osc.start(time); osc.stop(time + BAR + 0.65);
        this.notesScheduled++;
      }
    }
  }
  _bass(midi, time, durBeats, gain = 0.2) {
    this._tone({ midi, time, dur: durBeats * BEAT * 0.95, type: 'sine', gain, attack: 0.015, filterFreq: 520, dest: this.layers.bass });
    this._tone({ midi, time, dur: durBeats * BEAT * 0.6, type: 'triangle', gain: gain * 0.35, attack: 0.01, filterFreq: 700, dest: this.layers.bass });
  }
  _noise(time, dur, gain, filterType, freq, q = 0.8) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f).connect(g).connect(this.layers.perc);
    src.start(time, Math.random() * 0.5);
    src.stop(time + dur + 0.05);
    this.notesScheduled++;
  }
  _kick(time, gain = 0.16) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);
    osc.connect(g).connect(this.layers.perc);
    osc.start(time); osc.stop(time + 0.3);
    this.notesScheduled++;
  }

  _scheduleBar(barIndex, time) {
    const { section, chord, melody } = barInfo(barIndex);
    const auroraSection = section === 'aurora';
    const dreamy = this.mood === 'glide' || this.mood === 'aurora' || auroraSection;

    this._padChord(chord, time);

    // Bass: root, fifth, and a soft approach note into the next bar.
    this._bass(chord.bass, time, 1.9, 0.21);
    this._bass(chord.bass + 7, time + BEAT * 2, 1.4, 0.15);
    if (!dreamy) this._bass(chord.bass + 12, time + BEAT * 3.5, 0.45, 0.09);

    // Plucked arpeggio, eighth notes, pattern breathes by section.
    const pattern = auroraSection ? [0, 2, 1, 3, 2, 0, 3, 1] : [0, 1, 2, 3, 2, 1, 2, 3];
    for (let i = 0; i < 8; i++) {
      if (dreamy && i % 2 === 1) continue; // half-time sparkle while gliding
      const accent = i % 4 === 0 ? 1 : 0.72;
      this._pluck(chord.arp[pattern[i]], time + i * BEAT * 0.5, 0.085 * accent, i % 2 ? 0.28 : -0.28);
    }

    // Melody; in dreamy moods the same line also glitters an octave up.
    for (const [beat, midi, len] of melody) {
      this._piano(midi, time + beat * BEAT, len, auroraSection ? 0.17 : 0.23);
      if (dreamy) this._bell(midi + 12, time + beat * BEAT, 0.045);
    }
    // A answering bell on the last beat of every other bar.
    if (barIndex % 2 === 1) {
      this._bell(chord.arp[3] + 12, time + BEAT * 3.5, dreamy ? 0.06 : 0.03);
    }

    // Light percussion: shaker eighths, brush on 2 & 4, soft kick.
    // The layer gain already fades it out for glide/aurora moods, and
    // the aurora section rests it entirely.
    if (!auroraSection) {
      for (let i = 0; i < 8; i++) {
        this._noise(time + i * BEAT * 0.5, 0.07, i % 2 ? 0.028 : 0.016, 'highpass', 6500);
      }
      this._noise(time + BEAT, 0.16, 0.045, 'bandpass', 1900, 0.7);
      this._noise(time + BEAT * 3, 0.16, 0.045, 'bandpass', 1900, 0.7);
      this._kick(time);
      this._kick(time + BEAT * 2, 0.12);
    }
  }

  // ---- gentle one-shot sound effects, in the song's key ----
  playSfx(name) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const note = (midi, at, dur, gain, type = 'sine') =>
      this._tone({ midi, time: t + at, dur, type, gain, attack: 0.006, dest: this.sfx });
    switch (name) {
      case 'pickup': // parcel in the bag: two warm notes up
        note(74, 0, 0.7, 0.14, 'triangle'); note(81, 0.11, 0.9, 0.13, 'triangle');
        break;
      case 'deliver': // delivered: little major arpeggio + bell
        [74, 78, 81].forEach((m, i) => note(m, i * 0.09, 1.0, 0.13, 'triangle'));
        note(86, 0.27, 1.6, 0.07);
        break;
      case 'finish': // all deliveries: the theme's homecoming
        [74, 78, 81, 83, 86].forEach((m, i) => note(m, i * 0.13, 1.8, 0.13, 'triangle'));
        note(69, 0, 2.4, 0.1); note(62, 0.65, 2.2, 0.09);
        break;
      case 'switch': // vehicle change: soft whoosh + click of a latch
        this._sfxNoise(t, 0.32, 0.05, 'bandpass', 900);
        note(69, 0.05, 0.35, 0.06, 'triangle');
        break;
      case 'bump': // bumped a cabin/tree: dull wooden thud, never harsh
        note(45, 0, 0.22, 0.16);
        this._sfxNoise(t, 0.09, 0.05, 'lowpass', 420);
        break;
      default: break;
    }
  }
  _sfxNoise(time, dur, gain, filterType, freq) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(time, Math.random() * 0.5);
    src.stop(time + dur + 0.05);
    this.notesScheduled++;
  }
}
