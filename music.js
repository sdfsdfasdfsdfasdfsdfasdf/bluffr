// Background music: one chill chiptune loop ("Chill/Calming Chiptune Loop" by Reganati), played with
// Web Audio so it loops without a gap. It's only downloaded after the player's first click or tap,
// and it plays a little quieter while a round is on, so the game's sounds stand out.

const SRC = "audio/chill-chiptune.mp3";
const VOLUME = { menu: 0.45, game: 0.3 };

let ctx = null, gain = null, buffer = null, source = null, loading = null;
let wanted = "menu", on = true, unlocked = false;

function setup() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  gain = ctx.createGain();
  gain.gain.value = VOLUME[wanted] ?? VOLUME.menu;
  gain.connect(ctx.destination);
}

function load() {
  loading ??= fetch(SRC)
    .then((r) => r.arrayBuffer())
    .then((data) => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)))
    .then((b) => { buffer = b; })
    .catch(() => { loading = null; });
  return loading;
}

async function start() {
  if (!on || !unlocked) return;
  if (!ctx) setup();
  ctx.resume();
  if (source) return;
  await load();
  if (!buffer || source || !on) return;
  source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  source.start();
}

function stop() {
  ctx?.suspend();
}

export const music = {
  // browsers only allow sound after the player has clicked or tapped something
  unlock() { if (unlocked) return; unlocked = true; start(); },
  // "menu" or "game": the same song, a touch softer during a round
  play(name) {
    wanted = name;
    if (gain) gain.gain.setTargetAtTime(VOLUME[name] ?? VOLUME.menu, ctx.currentTime, 0.6);
    start();
  },
  set(enabled) { on = enabled; enabled ? start() : stop(); },
  get on() { return on; },
};
