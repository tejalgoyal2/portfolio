import swordUrl from '../opening/sword.m4a';
import { settings } from './settings';

/**
 * The sound of a cube face turning, the way a speedcube sounds: two hard
 * plastic pieces letting go with a light tick, a faint dry slide as the layer
 * goes round, and a crisp double clack as it snaps home (the corner and the
 * edge pieces landing a hair apart). Synthesised on the fly from one short
 * buffer of noise (no audio files): band-passed bursts a few milliseconds
 * long, high and bright, with only a whisper of body under the snap — no
 * thump. Only ever played from a click the visitor made (so the browser
 * allows it), quiet, and switched off in Page settings.
 */
let ac = null;
let noise = null;

function burst(t, { at, len, freq, q, gain, out, type = 'bandpass' }) {
  const src = ac.createBufferSource();
  src.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t + at);
  g.gain.exponentialRampToValueAtTime(gain, t + at + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
  src.connect(f).connect(g).connect(out);
  // a different stretch of the noise each time, so no two clicks are the same
  src.start(t + at, Math.random() * 0.2, len + 0.01);
}

/**
 * Make the audio ready: called on the press itself (src/life/paper.js), so the
 * setup, the slowest part, never lands inside an animation frame.
 */
export function warmSound() {
  if (!settings.sound) return;
  ac ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  if (!noise) {
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.25), ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
}

/** One face turning, `dur` seconds from letting go to snapping home. */
export function clack(dur = 0.3) {
  if (!settings.sound) return;
  try {
    warmSound();
    const t = ac.currentTime + 0.004;
    const out = ac.createGain();
    out.gain.value = 0.42;
    out.connect(ac.destination);
    const v = () => 0.9 + Math.random() * 0.2;

    // letting go: a light, high tick
    burst(t, { at: 0, len: 0.012, freq: 3600 * v(), q: 2.2, gain: 0.32, out });
    // the slide: a faint dry rasp while the layer goes round
    const slide = Math.max(0.05, dur * 0.7);
    const src = ac.createBufferSource();
    src.buffer = noise;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(1700, t + 0.01);
    bp.frequency.linearRampToValueAtTime(2600, t + 0.01 + slide);
    const sg = ac.createGain();
    sg.gain.setValueAtTime(0.0001, t + 0.01);
    sg.gain.linearRampToValueAtTime(0.035, t + 0.01 + slide * 0.4);
    sg.gain.linearRampToValueAtTime(0.0001, t + 0.01 + slide);
    src.connect(bp).connect(sg).connect(out);
    src.start(t + 0.01, Math.random() * 0.05, slide + 0.02);
    // snapping home: two crisp clacks a hair apart, bright, with a whisper of body
    const home = Math.max(0.06, dur * 0.92);
    burst(t, { at: home, len: 0.016, freq: 4300 * v(), q: 3.2, gain: 0.9, out });
    burst(t, { at: home + 0.007 + Math.random() * 0.004, len: 0.02, freq: 2800 * v(), q: 2.6, gain: 0.55, out });
    burst(t, { at: home, len: 0.03, freq: 1250 * v(), q: 5, gain: 0.12, out });
  } catch {
    /* no audio: a silent cube */
  }
}

/*
 * His sword (src/opening): when the opening's been asked for again, or, softer, the first
 * time round for anyone who's asked to hear it (src/press/OpeningSound.jsx). The one sound
 * here that isn't made up on the spot: it's cut from the same shot he is. sword.m4a
 * has two in it: the slash, and the blade going home, which is a scrape along the
 * mouth of the sheath, laid together from the steel in the shot, and its click.
 */
const SLASH = { from: 0.05, len: 1.1, pan: [0.75, -0.75], level: 0.5 }; // it goes by, right to left
const SHEATHE = { from: 1.25, len: 1.3, pan: [-0.3, 0.12], level: 0.62 };
let sword = null;
let playing = [];
let loud = 1; // how much of its level it gets
/** 0 to 1: how loud the sword is. */
export const swordLevel = (v) => (loud = v);

/** Fetch it. (It's 40 kB, and only if there's going to be something to hear.) */
export function warmSword() {
  if (!settings.sound || !ac || sword) return;
  sword = fetch(swordUrl)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no sword'))))
    .then((b) => ac.decodeAudioData(b))
    .then((buffer) => {
      // some decoders leave a little silence on the front: the slash is what tells
      const d = buffer.getChannelData(0);
      const first = d.findIndex((v) => Math.abs(v) > 0.004) / buffer.sampleRate;
      sword = { buffer, late: first - SLASH.from };
      swing({ ...SLASH, len: 0.01, level: 0 }); // (once, unheard: the first time takes longest)
    })
    .catch(() => (sword = null));
}

function swing({ from, len, pan: [a, b], level }) {
  if (!settings.sound || !loud || !sword?.buffer) return;
  try {
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = sword.buffer;
    const g = ac.createGain();
    g.gain.value = level * loud;
    const p = ac.createStereoPanner();
    p.pan.setValueAtTime(a, t);
    p.pan.linearRampToValueAtTime(b, t + 0.6);
    src.connect(p).connect(g).connect(ac.destination);
    src.start(t, Math.max(0, from + sword.late), len);
    playing.push({ src, g });
    src.onended = () => (playing = playing.filter((s) => s.src !== src));
  } catch {
    /* no audio, then */
  }
}
/** He goes by, and through. */
export const slash = () => swing(SLASH);
/** The sword goes home: `sheathe` when it starts to move, and it clicks when it's there (film.js, AT.slide and AT.click). */
export const sheathe = () => swing(SHEATHE);
/** Whoever's skipped it has heard enough. */
export function hush() {
  for (const { src, g } of playing) {
    g.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    src.stop(ac.currentTime + 0.2);
  }
  playing = [];
}
