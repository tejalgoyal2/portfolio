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

/** A breath of noise that rises to `to` and falls away: air, or steel along wood. */
function sweep(t, { at = 0, len, from, to, q = 0.8, gain, out }) {
  const src = ac.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t + at);
  f.frequency.exponentialRampToValueAtTime(to, t + at + len * 0.55);
  f.frequency.exponentialRampToValueAtTime(from, t + at + len);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t + at);
  g.gain.exponentialRampToValueAtTime(gain, t + at + len * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
  src.connect(f).connect(g).connect(out);
  src.start(t + at);
  src.stop(t + at + len + 0.02);
}

const quietly = (level, play) => {
  if (!settings.sound) return;
  try {
    warmSound();
    const out = ac.createGain();
    out.gain.value = level;
    out.connect(ac.destination);
    play(ac.currentTime + 0.004, out);
  } catch {
    /* no audio, then */
  }
};

/** He goes by: air, and the edge of a blade in it. (Only when the opening's been asked for again.) */
export const whoosh = () =>
  quietly(0.3, (t, out) => {
    sweep(t, { len: 0.55, from: 260, to: 1500, gain: 0.5, out });
    sweep(t, { at: 0.06, len: 0.4, from: 3200, to: 7200, q: 3, gain: 0.12, out });
  });

/** The sword's home: a guard meeting its sheath, and the ring of it dying away. */
export const click = () =>
  quietly(0.4, (t, out) => {
    burst(t, { at: 0, len: 0.02, freq: 3900, q: 4, gain: 0.8, out });
    burst(t, { at: 0.012, len: 0.05, freq: 1500, q: 5, gain: 0.35, out });
    for (const [freq, gain, len] of [[2960, 0.05, 0.5], [4430, 0.03, 0.36], [6270, 0.015, 0.22]]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(out);
      o.start(t + 0.004);
      o.stop(t + len + 0.02);
    }
  });
