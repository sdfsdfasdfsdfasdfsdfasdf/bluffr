// Chiptune background music, played live with Web Audio: a pulse-wave lead, a triangle bass and noise drums.
// Two loops: "menu" (bouncy, for home, lobby and results) and "game" (sneaky, while a round is on).
// Songs are written as one token per eighth note: a note name ("C5", "F#3"), "-" to hold, "." for silence.

const SONGS = {
  menu: {
    bpm: 132,
    lead: [
      "E5 G5 C6 G5 A5 G5 E5 . | F5 A5 C6 A5 G5 - E5 . | D5 F5 A5 F5 G5 F5 D5 . | E5 G5 B5 G5 C6 - - .",
      "C6 . A5 . G5 . E5 . | F5 . E5 . D5 - C5 . | D5 E5 F5 G5 A5 G5 F5 E5 | D5 - G4 . C5 - - .",
    ],
    bass: [
      "C3 . C4 . G2 . C4 . | F2 . F3 . C3 . F3 . | D3 . D4 . A2 . D4 . | G2 . G3 . B2 . G3 .",
      "A2 . A3 . E3 . A3 . | F2 . F3 . C3 . F3 . | D3 . D4 . F3 . D4 . | G2 . G3 . C3 . G2 .",
    ],
    drums: "k h s h k k s h",
  },
  game: {
    bpm: 104,
    lead: [
      "A4 . C5 . E5 . D5 C5 | B4 . . . G4 . . . | A4 . C5 . F5 . E5 D5 | E5 - - . G#4 - B4 .",
      ". . A4 . . . C5 . | . . B4 . . . G4 . | . . A4 . . . F4 . | E4 - - - . . . .",
    ],
    bass: [
      "A2 . A3 . A2 . A3 . | G2 . G3 . G2 . G3 . | F2 . F3 . F2 . F3 . | E2 . E3 . E2 . G#2 .",
      "A2 . A3 . A2 . A3 . | G2 . G3 . G2 . G3 . | F2 . F3 . F2 . F3 . | E2 . E3 . E2 . E3 .",
    ],
    drums: "k . h . s . h h",
  },
};

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freq = (n) => { const m = n.match(/^([A-G])(#?)(\d)$/); return 440 * 2 ** ((NOTE[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
const tokens = (parts) => parts.join(" | ").split(/\s+/).filter((t) => t && t !== "|");

let ctx = null, out = null, pulse = null, noise = null;
let song = null, step = 0, nextAt = 0, timer = null, wanted = "menu", on = true, unlocked = false;

function setup() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
  // a 25% pulse wave, the classic thin lead sound
  const n = 32, re = new Float32Array(n), im = new Float32Array(n);
  for (let i = 1; i < n; i++) im[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * 0.25);
  pulse = ctx.createPeriodicWave(re, im);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  document.addEventListener("visibilitychange", () => { if (!ctx) return; document.hidden ? ctx.suspend() : on && ctx.resume(); });
}

function voice(type, f, t, len, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (type === "pulse") o.setPeriodicWave(pulse); else o.type = type;
  o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.setValueAtTime(vol, t + len * 0.8);
  g.gain.linearRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}

function hit(kind, t) {
  if (kind === "k") {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.15);
    return;
  }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise;
  f.type = kind === "h" ? "highpass" : "bandpass"; f.frequency.value = kind === "h" ? 7000 : 1800;
  const len = kind === "h" ? 0.035 : 0.12;
  g.gain.setValueAtTime(kind === "h" ? 0.09 : 0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.01);
}

function load(name) {
  const s = SONGS[name];
  song = { name, eighth: 60 / s.bpm / 2, lead: tokens(s.lead), bass: tokens(s.bass), drums: s.drums.split(" ") };
  step = 0;
}

// how many eighths a note lasts: itself plus any "-" after it
const held = (line, i) => { let n = 1; while (line[(i + n) % line.length] === "-" && n < line.length) n++; return n; };

function schedule() {
  if (song.name !== wanted && step % 8 === 0) load(wanted); // switch tunes on a bar line
  while (nextAt < ctx.currentTime + 0.25) {
    const { lead, bass, drums, eighth } = song;
    const i = step % lead.length;
    const l = lead[i], b = bass[step % bass.length], d = drums[step % drums.length];
    if (l !== "." && l !== "-") voice("pulse", freq(l), nextAt, held(lead, i) * eighth * 0.92, 0.07);
    if (b !== "." && b !== "-") voice("triangle", freq(b), nextAt, held(bass, step % bass.length) * eighth * 0.9, 0.22);
    if (d !== ".") hit(d, nextAt);
    nextAt += eighth; step++;
    if (song.name !== wanted && step % 8 === 0) load(wanted);
  }
}

function start() {
  if (!on || !unlocked) return;
  if (!ctx) setup();
  ctx.resume();
  if (timer) return;
  if (!song || song.name !== wanted) load(wanted);
  nextAt = ctx.currentTime + 0.05;
  timer = setInterval(schedule, 60);
}

function stop() {
  clearInterval(timer); timer = null;
  ctx?.suspend();
}

export const music = {
  // browsers only allow sound after the player has clicked or tapped something
  unlock() { if (unlocked) return; unlocked = true; start(); },
  play(name) { wanted = name; if (song && song.name !== name && !timer) load(name); start(); },
  set(enabled) { on = enabled; enabled ? start() : stop(); },
  get on() { return on; },
};
