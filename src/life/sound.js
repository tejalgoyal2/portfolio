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
 * The three cars' voices, made on the spot as well. A horn is two reeds a third apart, a
 * little out of tune with each other, squeezed through a small trumpet; what tells one car
 * from another is how low, how nasal and how long. All of them only when they're clicked,
 * and the two that have a horn sound it for as long as it's leaned on.
 */
/** One note of a horn, `at` seconds from `t`. Goes on until it's told when to end: `end(when, flat)`. */
function toot(t, { at, notes, bright, gain, out }) {
  const g = ac.createGain();
  const a = t + at;
  const reeds = [];
  g.gain.setValueAtTime(0.0001, a);
  g.gain.exponentialRampToValueAtTime(gain, a + 0.014);
  // the trumpet: nothing much under it, a bark in the middle, nothing harsh over it
  const low = ac.createBiquadFilter();
  Object.assign(low, { type: 'highpass' }).frequency.value = notes[0] * 0.8;
  const bark = ac.createBiquadFilter();
  Object.assign(bark, { type: 'peaking' }).frequency.value = bright;
  bark.Q.value = 1.1;
  bark.gain.value = 9;
  const top = ac.createBiquadFilter();
  Object.assign(top, { type: 'lowpass' }).frequency.value = bright * 2.1;
  low.connect(bark).connect(top).connect(g).connect(out);
  for (const [i, f] of notes.entries()) {
    const o = ac.createOscillator();
    o.type = i ? 'square' : 'sawtooth';
    // it takes a breath to get up to the note, and sags as it's let go
    o.frequency.setValueAtTime(f * 0.955, a);
    o.frequency.exponentialRampToValueAtTime(f, a + 0.03);
    const share = ac.createGain();
    share.gain.value = i ? 0.34 : 0.5;
    o.connect(share).connect(low);
    o.start(a);
    reeds.push([o, f]);
  }
  // (`flat`: leaned on for so long that there's no battery left)
  return (z, flat = false) => {
    const over = z + (flat ? 1.1 : 0.05);
    g.gain.setValueAtTime(gain, z - 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, over);
    for (const [o, f] of reeds) {
      o.frequency.setValueAtTime(f, z - 0.01);
      o.frequency.exponentialRampToValueAtTime(f * (flat ? 0.5 : 0.965), over);
      o.stop(over + 0.02);
    }
  };
}
const HORN = 0.45; // a tap on the horn, not a lean on it
const aloud = (make) => () => {
  if (!settings.sound) return;
  try {
    warmSound();
    const out = ac.createGain();
    out.gain.value = HORN;
    out.connect(ac.destination);
    make(ac.currentTime + 0.01, out);
  } catch {
    /* no audio: a polite car */
  }
};
/** A horn under a hand. Returns what to call when it's let go: a tap's as long as a tap ever was (`least`), and a lean's as long as the lean. */
const horn = (least, make) => () => {
  let [end, from] = [null, 0];
  aloud((t, out) => {
    from = t;
    end = make(t, out);
  })();
  return (flat) => {
    end?.(Math.max(ac.currentTime + 0.03, from + least), flat);
    end = null;
  };
};
/** The little saloon: meep-meep, or meep-meeeeeep. */
export const meep = horn(0.34, (t, out) => {
  const reed = { notes: [494, 622], bright: 1500, gain: 0.11, out };
  toot(t, { ...reed, at: 0 })(t + 0.085);
  return toot(t, { ...reed, at: 0.15 });
});
/** The camper van: one long, low, friendly one. */
export const parp = horn(0.42, (t, out) => toot(t, { notes: [277, 349], bright: 900, gain: 0.13, at: 0, out }));
/** The rally car: no horn at all. The engine goes up, holds, lets go, and the tyres complain. */
export const rally = aloud((t, out) => {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.13, t + 0.07);
  g.gain.setValueAtTime(0.13, t + 0.95);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(380, t);
  f.frequency.linearRampToValueAtTime(1500, t + 0.4);
  f.frequency.linearRampToValueAtTime(420, t + 1.4);
  f.connect(g).connect(out);
  // four cylinders, near enough: a note, the one below it, and a rough edge
  for (const [k, type, share] of [[1, 'sawtooth', 0.55], [0.5, 'square', 0.3], [1.503, 'sawtooth', 0.16]]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(62 * k, t);
    o.frequency.exponentialRampToValueAtTime(205 * k, t + 0.38);
    o.frequency.linearRampToValueAtTime(188 * k, t + 0.9);
    o.frequency.exponentialRampToValueAtTime(58 * k, t + 1.45);
    const s = ac.createGain();
    s.gain.value = share;
    o.connect(s).connect(f);
    o.start(t);
    o.stop(t + 1.52);
  }
  const tyres = ac.createBufferSource();
  tyres.buffer = noise;
  tyres.loop = true;
  const squeal = ac.createBiquadFilter();
  squeal.type = 'bandpass';
  squeal.Q.value = 7;
  squeal.frequency.setValueAtTime(1150, t + 0.25);
  squeal.frequency.linearRampToValueAtTime(860, t + 1.2);
  const h = ac.createGain();
  h.gain.setValueAtTime(0.0001, t + 0.2);
  h.gain.exponentialRampToValueAtTime(0.09, t + 0.42);
  h.gain.setValueAtTime(0.09, t + 0.9);
  h.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
  tyres.connect(squeal).connect(h).connect(out);
  tyres.start(t + 0.2);
  tyres.stop(t + 1.3);
});

/*
 * His sword (src/opening): when the opening's been asked for again, or, softer, the first
 * time round for anyone who's asked to hear it (src/press/OpeningSound.jsx). The one sound
 * here that isn't made up on the spot: it's cut from the same shot he is. sword.m4a
 * has two in it: the slash, and the blade going home, which is a scrape along the
 * mouth of the sheath, laid together from the steel in the shot, and its click.
 */
const SLASH = { from: 0.05, len: 0.95, pan: [0.75, -0.75, 0.3], level: 0.33, ring: 0.36 }; // it goes by, right to left, and its ring's out of the way before the sword's home
const SHEATHE = { from: 1.25, len: 1.3, pan: [-0.3, 0.12, 0.6], level: 0.4 };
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
      swing({ ...SLASH, len: 0.01, level: 0, ring: 0 }); // (once, unheard: the first time takes longest)
    })
    .catch(() => (sword = null));
}

/** `pan`: from, to, and how long it takes; `ring`: when it starts to die away, if not by itself. */
function swing({ from, len, pan: [a, b, over], level, ring }) {
  if (!settings.sound || !loud || !sword?.buffer) return;
  try {
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = sword.buffer;
    const g = ac.createGain();
    g.gain.value = level * loud;
    if (ring) {
      g.gain.setValueAtTime(level * loud, t + ring);
      g.gain.linearRampToValueAtTime(level * loud * 0.18, t + ring + 0.22);
      g.gain.linearRampToValueAtTime(0, t + len);
    }
    const p = ac.createStereoPanner();
    p.pan.setValueAtTime(a, t);
    p.pan.linearRampToValueAtTime(b, t + over);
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
/** The sword goes home: `sheathe` as the blade goes in, and it clicks when it's there (film.js, AT.scrape and AT.click). */
export const sheathe = () => swing(SHEATHE);
/** Whoever's skipped it has heard enough. */
export function hush() {
  for (const { src, g } of playing) {
    g.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    src.stop(ac.currentTime + 0.2);
  }
  playing = [];
}
