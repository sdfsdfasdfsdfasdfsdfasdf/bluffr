import { Room, freshState, MIN_PLAYERS, MAX_PLAYERS, COLORS, HATS } from "./shared/room.js";
import { makeBrain } from "./shared/brain.js";
import { TOPICS } from "./shared/words.js";
import { avatar, MASK, HAT_NAMES } from "./avatar.js";
import { music } from "./music.js";
import { startScene, SCENES } from "./scenes.js";
const API = "https://api.bluffr.party";
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const params = new URLSearchParams(location.search);
const offline = params.has("local");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v); } catch { return null; } };
// kept per tab, so a refresh keeps your seat and two tabs are two players
const token = store(sessionStorage, "bluffr.token") || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
store(sessionStorage, "bluffr.token", token);

let look = (() => { try { const l = JSON.parse(store(localStorage, "bluffr.look")); if (l && l.c >= 0 && l.h >= 0) return l; } catch {} return { c: Math.floor(Math.random() * COLORS.length), h: 1 }; })();

/* ---------- sound ---------- */

let actx = null, muted = store(localStorage, "bluffr.mute") === "1";
function tone(freq, at = 0, dur = 0.12, type = "triangle", vol = 0.12, to = null) {
  if (muted) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch {}
}
const SFX = {
  pop: () => { tone(620, 0, 0.07); tone(930, 0.05, 0.09); },
  click: () => tone(420, 0, 0.06, "square", 0.05),
  turn: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.16, "triangle", 0.15)),
  tick: () => tone(1250, 0, 0.04, "square", 0.04),
  join: () => { tone(880, 0, 0.1); tone(1320, 0.08, 0.14); },
  whoosh: () => tone(180, 0, 0.55, "sine", 0.12, 900),
  caught: () => [392, 523, 659, 1046].forEach((f, i) => tone(f, i * 0.1, 0.22, "sawtooth", 0.07)),
  miss: () => { tone(330, 0, 0.28, "sawtooth", 0.07, 200); tone(240, 0.25, 0.4, "sawtooth", 0.07, 120); },
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.2, "triangle", 0.15)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.17, 0.28, "triangle", 0.12)),
  chat: () => tone(1500, 0, 0.035, "sine", 0.04),
};
function setMute(m) {
  muted = m; store(localStorage, "bluffr.mute", m ? "1" : "0");
  for (const b of [$("sound"), $("soundHome")]) b.textContent = m ? "Sound off" : "Sound on";
}
$("sound").onclick = $("soundHome").onclick = () => { setMute(!muted); SFX.pop(); };
setMute(muted);

// background music: its own switch, remembered; it can only start after the first click or tap
function setMusic(m) {
  music.set(m); store(localStorage, "bluffr.music", m ? "1" : "0");
  for (const b of [$("music"), $("musicHome")]) b.textContent = m ? "Music on" : "Music off";
}
$("music").onclick = $("musicHome").onclick = () => setMusic(!music.on);
setMusic(store(localStorage, "bluffr.music") !== "0");
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => music.unlock(), { once: true, capture: true });

function confetti(n = 110) {
  const fx = $("fx");
  const cols = ["#ff48b0", "#1f3fa0", "#ffe14d"];
  for (let i = 0; i < n; i++) {
    const c = document.createElement("i");
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = cols[i % cols.length];
    c.style.setProperty("--x", (Math.random() * 40 - 20) + "vw");
    c.style.setProperty("--r", Math.random() * 1400 + "deg");
    c.style.animationDuration = 2.2 + Math.random() * 2 + "s";
    c.style.animationDelay = Math.random() * 0.6 + "s";
    fx.append(c);
    setTimeout(() => c.remove(), 5000);
  }
}

/* ---------- connections: the server, or the same rules run inside this page ---------- */

let link = null, view = null, prev = null, endsAt = 0, span = 0;

function serverLink(code, create, name) {
  let ws, tries = 0, done = false, ping, joined = false;
  const open = () => {
    ws = new WebSocket(`${API.replace(/^http/, "ws")}/ws?room=${code}`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: "join", token, name, create, look }));
      ping = setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25000);
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === "state") { joined = true; tries = 0; render(m.state); }
      else if (m.t === "error") toast(m.text);
      else if (m.t === "gone") { done = true; goHome(); toast(m.text); }
    };
    ws.onclose = () => {
      clearInterval(ping);
      if (done) return;
      if (++tries > (joined ? 8 : 2)) { goHome(); return toast("Can't reach the server. Try again, or play with AI."); }
      if (joined) toast("Reconnecting…");
      setTimeout(() => !done && open(), 600 * tries);
    };
  };
  open();
  return {
    send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)),
    close: () => { done = true; clearInterval(ping); ws.close(); },
  };
}

function localLink(name) {
  const room = new Room(freshState("OFFLINE", "solo", Date.now()), makeBrain());
  const me = room.join(token, name, Date.now(), look).id;
  let timer, done = false;
  const update = () => {
    if (done) return;
    render(room.view(me, Date.now()));
    clearTimeout(timer);
    const next = room.nextWake();
    if (next && !room.busy) timer = setTimeout(async () => { await room.tick(Date.now()); update(); }, Math.max(30, next - Date.now()));
  };
  setTimeout(update);
  return {
    send: (m) => { const err = room.handle(me, m, Date.now()); if (err) toast(err); update(); },
    close: () => { done = true; clearTimeout(timer); },
  };
}

/* ---------- home ---------- */

$("logoMask").innerHTML = MASK;

function drawMe(bounce) {
  $("meAv").innerHTML = avatar(COLORS[look.c], look.h, look.h === 1 ? "sly" : "happy");
  $("hatName").textContent = HAT_NAMES[look.h];
  $("swatches").innerHTML = COLORS.map((c, i) => `<button role="radio" aria-checked="${i === look.c}" aria-label="Colour ${i + 1}" style="--c:${c}" data-c="${i}"></button>`).join("");
  if (bounce) { const b = $("meAv").firstElementChild; b.style.animation = "plop .35s cubic-bezier(.3,1.6,.5,1)"; }
  store(localStorage, "bluffr.look", JSON.stringify(look));
}
$("hatPrev").onclick = () => { look.h = (look.h + HATS - 1) % HATS; drawMe(true); SFX.pop(); };
$("hatNext").onclick = () => { look.h = (look.h + 1) % HATS; drawMe(true); SFX.pop(); };
$("swatches").onclick = (e) => { const c = e.target.dataset.c; if (c !== undefined) { look.c = +c; drawMe(true); SFX.click(); } };
const bit = document.documentElement.dataset.theme === "bit";
$("styleBtn").textContent = bit ? "Style: 8-bit" : "Style: print";
$("styleBtn").onclick = () => {
  store(localStorage, "bluffr.style", bit ? "print" : "bit");
  const q = new URLSearchParams(location.search); q.delete("style");
  location.search = q.toString() ? "?" + q : "";
};
$("howBtn").onclick =() => $("how").scrollIntoView({ behavior: "smooth" });
drawMe();

// the backdrop: a pixel-art scene behind everything, picked in the footer and remembered
let sceneId = store(localStorage, "bluffr.scene");
if (!SCENES.some((s) => s.id === sceneId)) sceneId = SCENES[0].id;
function drawScenePick() {
  $("scenePick").innerHTML = `<span>Scene</span>` + SCENES.map((s) => `<button class="link ${s.id === sceneId ? "on" : ""}" role="radio" aria-checked="${s.id === sceneId}" data-scene="${s.id}">${esc(s.name)}</button>`).join("");
}
if (bit) {
  startScene($("scene"), sceneId);
  drawScenePick();
  $("scenePick").onclick = (e) => {
    const id = e.target.closest("[data-scene]")?.dataset.scene;
    if (!id || id === sceneId) return;
    sceneId = id; store(localStorage, "bluffr.scene", id);
    startScene($("scene"), id); drawScenePick(); SFX.pop();
  };
} else $("scenePick").hidden = true;

// the logo: one playing card per letter. Now and then one turns over and shows a mask
const pix = (rows, col) => `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${rows.flatMap((row, y) => [...row].map((c, x) => (c === "X" ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ""))).join("")}</svg>`.replace("<svg", `<svg fill="${col}"`);
const SUIT = {
  h: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
  s: ["...X...", "..XXX..", ".XXXXX.", "XXXXXXX", "XX.X.XX", "..XXX.."],
  d: ["...X...", "..XXX..", ".XXXXX.", "..XXX..", "...X..."],
  c: ["..XXX..", "..XXX..", "XX.X.XX", "XXXXXXX", "XX.X.XX", "..XXX.."],
};
$("deck").innerHTML = [..."BLUFFR"].map((ch, i) => {
  const suit = "hsdchs"[i], col = "hd".includes(suit) ? "#e5306f" : "#2a1a40";
  return `<span class="lcard" style="--i:${i};--c:${col}"><span class="lcIn"><span class="face"><i class="s1">${pix(SUIT[suit], col)}</i><b>${ch}</b><i class="s2">${pix(SUIT[suit], col)}</i></span><span class="backside">${MASK}</span></span></span>`;
}).join("");
const cards = [...$("deck").children];
for (const c of cards) c.onclick = () => { c.classList.add("peek"); SFX.whoosh(); setTimeout(() => c.classList.remove("peek"), 1400); };
setInterval(() => {
  if (document.hidden || !$("room").hidden) return;
  const c = cards[Math.floor(Math.random() * cards.length)];
  c.classList.add("peek"); setTimeout(() => c.classList.remove("peek"), 1300);
}, 4200);

const say = (t) => `<div class="say">${t}</div>`;
$("art1").innerHTML = `<div class="mini">${avatar(COLORS[1], 4)}</div><div class="mini">${avatar(COLORS[0], 1, "sly")}</div><div class="mini">${avatar(COLORS[3], 6)}</div>`;
$("art2").innerHTML = `<div class="mini">${say("trunk")}${avatar(COLORS[2], 2, "grin")}</div><div class="mini">${say("grey")}${avatar(COLORS[4], 9)}</div>`;
$("art3").innerHTML = `<div class="mini">${say("sus")}${avatar(COLORS[5], 3, "think")}</div><div class="mini">${avatar(COLORS[0], 1, "shock")}</div>`;
$("art4").innerHTML = `<div class="mini">${say("Elephant?")}${avatar(COLORS[0], 1, "sly")}</div>`;

function myName() {
  const name = $("name").value.trim() || "Player " + (100 + Math.floor(Math.random() * 900));
  store(localStorage, "bluffr.name", name);
  return name;
}

async function fetchCode(path) {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 6000);
  try {
    const r = await fetch(API + path, { signal: stop.signal });
    if (!r.ok) throw new Error(r.status);
    return (await r.json()).code;
  } finally {
    clearTimeout(t);
  }
}

function enter(code, create) {
  link?.close();
  view = prev = null; seenPlayers = new Set(); seenClues = -1; gameKey = ""; talk.clear(); chatSeen = -1; closedFor = "";
  painted.clear();
  $("home").hidden = true; $("room").hidden = false;
  document.body.classList.add("inRoom");
  $("bannerText").textContent = "Connecting…";
  for (const id of ["stage", "desk", "board", "chat", "lobby", "pips"]) $(id).innerHTML = "";
  $("moment").hidden = true; $("lobby").hidden = true;
  window.scrollTo(0, 0);
  if (code) {
    history.replaceState(null, "", `?room=${code}`);
    link = serverLink(code, create, myName());
  } else link = localLink(myName());
}

function goHome() {
  link?.close(); link = null; view = null; endsAt = 0;
  music.play("menu");
  history.replaceState(null, "", offline ? "?local" : location.pathname);
  $("home").hidden = false; $("room").hidden = true; $("moment").hidden = true;
  document.body.classList.remove("inRoom");
  $("chatBox").classList.remove("open");
}

async function play(kind) {
  SFX.pop();
  if (offline) return enter(null);
  for (const b of ["quick", "party", "solo"]) $(b).disabled = true;
  try {
    enter(await fetchCode(kind === "quick" ? "/quick" : "/new"), kind);
  } catch {
    if (kind === "solo") { enter(null); toast("Server unreachable, so this game runs offline."); }
    else toast("Can't reach the server right now. Play with AI still works.");
  } finally {
    for (const b of ["quick", "party", "solo"]) $(b).disabled = false;
  }
}

$("quick").onclick = () => (offline ? toast("Quick play needs the server.") : play("quick"));
$("party").onclick = () => (offline ? toast("Parties need the server.") : play("party"));
$("solo").onclick = () => play("solo");
$("joinForm").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length < 5) return toast("Party codes are 5 letters.");
  SFX.pop();
  enter(code, null);
};
// leaving is free once you can't change the game any more: in the lobby, after it ends, or once you're voted out
function leaveGame() {
  if (!link) return;
  const g = view?.game;
  const stuck = view && !["lobby", "reveal"].includes(view.phase) && g?.alive.includes(view.you);
  if (stuck && !confirm("Leave this game?")) return;
  link.send({ t: "leave" });
  goHome();
}
$("leave").onclick = leaveGame;
$("leaveBtn").onclick = leaveGame;
$("name").value = store(localStorage, "bluffr.name") || "";

/* ---------- chat ---------- */

const QUICK = ["sus", "hmm…", "not me!", "trust me", "too obvious", "vote them out", "lol"];
$("quickChat").innerHTML = QUICK.map((q) => `<button data-q="${esc(q)}">${esc(q)}</button>`).join("");
$("quickChat").onclick = (e) => { const q = e.target.dataset.q; if (q && link) link.send({ t: "chat", text: q }); };
$("chatForm").onsubmit = (e) => {
  e.preventDefault();
  const text = $("msg").value.trim();
  if (text) { link.send({ t: "chat", text }); $("msg").value = ""; }
};
$("chatBtn").onclick = () => { $("chatBox").classList.add("open"); $("unread").hidden = true; setTimeout(() => ($("chat").scrollTop = 1e6)); };
$("chatClose").onclick = () => $("chatBox").classList.remove("open");

/* ---------- room actions ---------- */

document.addEventListener("submit", (e) => {
  if (e.target.id !== "clueForm") return;
  e.preventDefault();
  const text = $("clue").value.trim();
  if (text) link.send({ t: "clue", text });
});

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || !link) return;
  const { act, id } = el.dataset;
  if (act === "vote") { link.send({ t: "vote", target: id }); SFX.click(); }
  else if (act === "guess") link.send({ t: "guess", i: +id });
  else if (act === "kick") link.send({ t: "kick", id });
  else if (act === "home") leaveGame();
  else if (act === "peek") { closedFor = gameKey; render(view); }
  else if (act === "unpeek") { closedFor = ""; render(view); }
  else if (act === "topic") link.send({ t: "settings", topic: id });
  else if (act === "time") link.send({ t: "settings", clueTime: +id });
  else if (act === "copy") {
    const url = `${location.origin}${location.pathname}?room=${view.code}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "Play Bluffr with me", url });
      else { await navigator.clipboard.writeText(url); toast("Invite link copied!"); }
    } catch { prompt("Copy this invite link:", url); }
  } else { link.send({ t: act }); SFX.click(); }
});

// only touch the page when something changed, so buttons don't jump out from under a click
const painted = new Map();
function paint(id, html) {
  const el = $(id);
  if (painted.get(id) !== html) { el.innerHTML = html; painted.set(id, html); return true; }
  return false;
}

/* ---------- drawing ---------- */

let seenPlayers = new Set(), seenClues = -1, gameKey = "", chatSeen = -1, closedFor = "";
const talk = new Map();

const won = (g) => g.playing && (g.winner === "crew") !== g.isBluffr;

function moodOf(v, p) {
  const g = v.game;
  if (!g) return p.id === v.you && look.h === 1 ? "sly" : "happy";
  const bluffr = g.bluffr === p.id || (p.id === v.you && g.isBluffr);
  if (v.phase === "reveal") return (g.winner === "crew") !== (g.bluffr === p.id) ? "grin" : "sad";
  if (g.order.includes(p.id) && !g.alive.includes(p.id)) return "sad";
  if (["result", "guess"].includes(v.phase) && g.accused === p.id) return g.accused === g.bluffr ? "shock" : "sad";
  if (g.turn === p.id) return "think";
  if (bluffr && p.id === v.you) return "sly";
  return "happy";
}

// body language and tells (avatar.js): arms only come out when something is happening
const waveUntil = new Map();
function bodyOf(v, p) {
  const g = v.game;
  if (!waveUntil.has(p.id)) waveUntil.set(p.id, Date.now() + 3500);
  if (v.phase === "lobby") return Date.now() < waveUntil.get(p.id) ? { pose: "wave" } : {};
  if (!g || !g.order.includes(p.id)) return {};
  const isBluffr = g.bluffr === p.id;
  if (v.phase === "reveal") {
    const won = (g.winner === "crew") !== isBluffr;
    return won ? { pose: "cheer", tell: ["sparkle"] } : isBluffr ? { tell: ["nose"] } : {};
  }
  if (["result", "guess"].includes(v.phase) && g.accused === p.id) return g.accused === g.bluffr ? { pose: "up", tell: ["nose", "sweat"] } : { tell: ["sweat"] };
  if (v.phase === "vote" && g.voted.includes(p.id)) return p.id === v.you && g.myVote === "skip" ? { pose: "shrug" } : { pose: "point" };
  if (v.phase === "clue" && g.turn === p.id) return { pose: "chin" };
  return {};
}

// a topic's emoji, drawn small and blown up so it turns into chunky pixels like the rest of the 8-bit look
const iconCache = new Map();
function pixIcon(emoji) {
  if (!iconCache.has(emoji)) {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const x = c.getContext("2d");
    x.font = "13px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(emoji, 8, 9);
    iconCache.set(emoji, c.toDataURL());
  }
  return iconCache.get(emoji);
}

function render(v) {
  prev = view; view = v;
  const g = v.game, pg = prev?.game;
  const me = v.players.find((p) => p.id === v.you);
  const nameOf = (id) => (id === v.you ? "You" : v.players.find((p) => p.id === id)?.name ?? "Someone");
  const host = v.hostId === v.you;
  const key = `${v.phase}:${g?.turn}:${g?.cycle}`;
  const left = v.left || v.startsIn;
  if (!prev || key !== `${prev.phase}:${pg?.turn}:${pg?.cycle}` || !endsAt) span = left;
  endsAt = left ? Date.now() + left : 0;
  const newGame = g ? g.order.join() + g.topic.name : "";
  if (newGame !== gameKey) { gameKey = newGame; seenClues = -1; }

  sounds(prev, v);
  music.play(["lobby", "reveal"].includes(v.phase) ? "menu" : "game");

  /* bar */
  paint("pips", g ? Array.from({ length: g.maxCycles }, (_, i) => `<i class="${i + 1 < g.cycle ? "done" : i + 1 === g.cycle ? "now" : ""}"></i>`).join("") : "");
  paint("bannerText", esc(banner(v, nameOf)));

  /* lobby */
  $("lobby").hidden = v.phase !== "lobby";
  if (v.phase === "lobby") {
    const s = v.settings;
    let html = "";
    if (v.kind === "party") html += `<div class="ticket"><div><div class="k">Party code</div><div class="code">${esc(v.code)}</div></div><button class="btn yellow" data-act="copy">Invite</button></div>`;
    if (v.kind === "quick") html += `<div class="waiting">${v.startsIn ? `Starting in <b data-count></b>s.` : `Finding players<span class="dots"><b>.</b><b>.</b><b>.</b></span>`} Bots fill any empty seats.</div>`;
    const count = `<div class="partyHead"><span class="k">The party</span><b>${v.players.length}<i>/${MAX_PLAYERS}</i></b><span class="k">players</span></div>`;
    if (host) {
      const topics = [["random", { name: "Random", icon: "🎲" }], ...Object.entries(TOPICS)];
      html += `<div class="opts">${count}
        <div class="optLab">Pick a topic</div>
        <div class="topics">${topics.map(([k, t]) => `<button data-act="topic" data-id="${k}" class="topicTile ${s.topic === k ? "on" : ""}"><img src="${pixIcon(t.icon)}" alt=""><span>${esc(t.name)}</span></button>`).join("")}</div>
        <div class="optLab">Time per clue</div><div class="chips">${[15, 30, 60].map((n) => `<button data-act="time" data-id="${n}" class="${s.clueTime === n ? "on" : ""}">${n}s</button>`).join("")}</div>
        <div class="row" style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center">
        <button class="btn" data-act="addbot" ${v.players.length >= MAX_PLAYERS ? "disabled" : ""}>Add bot</button>
        <button class="btn pink big" data-act="start" ${v.kind === "party" && v.players.length < MIN_PLAYERS ? "disabled" : ""}>Start game →</button></div>
        ${v.kind === "party" && v.players.length < MIN_PLAYERS ? `<div class="waiting">You need at least ${MIN_PLAYERS} players: invite friends or add bots.</div>` : ""}</div>`;
    } else if (v.kind !== "quick") {
      const t = TOPICS[s.topic] || { name: "Random", icon: "🎲" };
      html += `<div class="opts">${count}<div class="topicNow"><img src="${pixIcon(t.icon)}" alt=""><span>${esc(t.name)}</span><em>${s.clueTime}s per clue</em></div>
        <div class="waiting">Waiting for ${esc(nameOf(v.hostId))} to start<span class="dots"><b>.</b><b>.</b><b>.</b></span></div></div>`;
    }
    paint("lobby", html);
  }

  /* chat → speech bubbles over seats */
  const lastN = v.chat.length ? v.chat[v.chat.length - 1].n : 0;
  if (chatSeen < 0) chatSeen = lastN;
  for (const c of v.chat) {
    if (c.n <= chatSeen || !c.from) continue;
    talk.set(c.from, { text: c.text, until: Date.now() + 3800 });
    setTimeout(() => view && render(view), 3900);
    if (c.from !== v.you) { SFX.chat(); if (!$("chatBox").classList.contains("open")) $("unread").hidden = false; }
  }
  if (lastN !== chatSeen || !$("chat").innerHTML) {
    chatSeen = lastN;
    $("chat").innerHTML = v.chat.map((c) => {
      const p = c.from && v.players.find((x) => x.id === c.from);
      if (!c.from) return `<div class="sys">${esc(c.text)}</div>`;
      return `<div class="msg">${p ? avatar(p.color, p.hat) : ""}<div><b>${esc(p ? p.name : "Someone")}</b>${esc(c.text)}</div></div>`;
    }).join("");
    $("chat").scrollTop = 1e6;
  }

  /* seats */
  const clueCount = g ? g.clues.length : 0;
  const freshFrom = seenClues < 0 ? clueCount : seenClues;
  const rows = g ? [...g.order.map((id) => v.players.find((p) => p.id === id)).filter(Boolean), ...v.players.filter((p) => !g.order.includes(p.id))] : v.players;
  const iVote = v.phase === "vote" && g.alive.includes(v.you);
  let seats = rows.map((p, idx) => {
    const inGame = g?.order.includes(p.id);
    const out = inGame && !g.alive.includes(p.id);
    const isBluffr = g?.bluffr === p.id;
    const votable = iVote && inGame && !out && p.id !== v.you;
    const cls = ["seat", p.id === v.you && "me", g?.turn === p.id && "turn", out && "out", !p.connected && "away", votable && "votable", votable && g.myVote === p.id && "picked", isBluffr && "bluffr", !seenPlayers.has(p.id) && "enter"].filter(Boolean).join(" ");
    let bubble = "";
    if (g && inGame) {
      const now = g.clues.map((c, i) => ({ ...c, i })).filter((c) => c.pid === p.id && c.cycle === g.cycle).pop();
      if (now) bubble = `<div class="bubble ${now.text === "…" ? "skip" : ""} ${now.i >= freshFrom ? "pop" : ""}">${now.text === "…" ? "(no clue)" : esc(now.text)}</div>`;
      else if (g.turn === p.id) bubble = `<div class="bubble dots"><b>•</b><b>•</b><b>•</b></div>`;
    }
    const t = talk.get(p.id);
    const chatty = t && t.until > Date.now() ? `<div class="talk">${esc(t.text.slice(0, 40))}</div>` : "";
    const oldWord = (c) => { const w = g.oldWords?.[c.cycle - 1]; return w != null ? ` title="about ${esc(g.topic.words[w])}"` : ""; };
    const past = g ? g.clues.filter((c) => c.pid === p.id && c.cycle < g.cycle).map((c) => `<span${oldWord(c)}>${esc(c.text)}</span>`).join("") : "";
    const tags = [p.id === v.you && "YOU", p.bot && "bot", p.left ? "left" : !p.connected && "away", inGame === false && "watching"].filter(Boolean).join(" · ");
    let extra = "";
    if (v.phase === "vote" && inGame && g.voted.includes(p.id)) extra += `<div class="check">✔</div>`;
    if (g?.lastVote) {
      const from = Object.entries(g.lastVote).filter(([, t2]) => t2 === p.id).map(([id], n) => `<i style="--c:${v.players.find((x) => x.id === id)?.color ?? "#888"};--n:${n}" title="${esc(nameOf(id))}"></i>`).join("");
      if (from) extra += `<div class="tokens">${from}</div>`;
    }
    if (v.phase === "lobby" && host && p.id !== v.you && !p.left) extra += `<button class="kick" data-act="kick" data-id="${p.id}" aria-label="Remove ${esc(p.name)}">✕</button>`;
    const crown = v.phase === "lobby" && p.id === v.hostId ? `<div class="crown">host</div>` : "";
    const sub = g ? `<span class="pts">${p.score} pts</span>${tags ? `<span>${tags}</span>` : ""}` : tags;
    const tag = votable ? "button" : "div";
    return `<${tag} class="${cls}" style="--c:${p.color};--blink:${(idx * 0.7) % 4}s" ${votable ? `data-act="vote" data-id="${p.id}" aria-label="Vote out ${esc(p.name)}"` : ""}>
      ${crown}${bubble}${chatty}<div class="av">${avatar(p.color, p.hat, moodOf(v, p), 0, bodyOf(v, p))}</div>${extra}
      <div class="plate">${esc(p.name)}</div><div class="sub">${sub}</div>${past ? `<div class="past">${past}</div>` : ""}</${tag}>`;
  }).join("");
  if (v.phase === "lobby" && v.kind === "party" && v.players.length < MAX_PLAYERS) seats += `<button class="seat empty" data-act="copy" aria-label="Invite a friend"><div class="av">＋</div><div class="sub">invite</div></button>`;
  // the rest of the open spots on stage, so you can see how many more can join
  if (v.phase === "lobby") {
    const open = MAX_PLAYERS - v.players.length - (v.kind === "party" ? 1 : 0);
    for (let i = 0; i < open; i++) seats += host && v.kind !== "quick" && i === 0
      ? `<button class="seat empty spot" data-act="addbot" aria-label="Add a bot"><div class="av">＋</div><div class="sub">add bot</div></button>`
      : `<div class="seat empty spot" aria-hidden="true"><div class="av"></div><div class="sub">open</div></div>`;
  }
  $("stage").classList.toggle("onStage", v.phase === "lobby");
  paint("stage", seats);
  for (const p of v.players) seenPlayers.add(p.id);
  seenClues = clueCount;

  /* your card and what to do */
  let desk = "";
  if (g && v.phase !== "lobby") {
    const word = g.secret !== null ? g.topic.words[g.secret] : null;
    let card;
    if (!g.playing) card = `<div class="card watch"><div class="k">${esc(g.topic.name)}</div><div class="w">Watching</div></div>`;
    else if (g.isBluffr) card = `<div class="card bluffr"><div class="m">${MASK}</div><div class="w">BLUFFR</div><div class="k">Topic: ${esc(g.topic.name)}</div></div>`;
    else card = `<div class="card ${g.cycle > 1 ? "fresh" : ""}">${g.cycle > 1 ? `<div class="newTag">New word!</div>` : ""}<div class="k">Secret word${g.cycle > 1 ? ` · round ${g.cycle}` : ""}</div><div class="w">${esc(word ?? "?")}</div></div>`;
    let act = "";
    const imIn = g.alive.includes(v.you);
    const lastWord = g.oldWords?.length && v.phase === "clue" ? `<div class="hint was">Last round's word was <b>${esc(g.topic.words[g.oldWords[g.oldWords.length - 1]])}</b>. ${g.isBluffr ? "This round has a new one." : "Here's a new one."}</div>` : "";
    if (v.phase === "clue") {
      if (g.turn === v.you) act = `<form id="clueForm" class="clue"><input id="clue" maxlength="20" placeholder="${g.isBluffr ? "Fake it…" : "One word…"}" autocomplete="off" aria-label="Your clue"><button class="btn">Say it</button></form>
        <div class="hint">${g.isBluffr ? "Listen to the others and say something that fits. Don't get caught!" : `One word about <b>${esc(word)}</b>. Not too obvious!`}</div>`;
      else act = `<div class="hint">${esc(nameOf(g.turn))} is thinking of a clue…<br>${g.isBluffr ? "Which word could they all mean?" : "Watch for clues that don't quite fit."}</div>`;
    } else if (v.phase === "vote") {
      if (!imIn) act = `<div class="hint">You're out. Help the table in chat, or leave.</div><div class="row"><button class="btn" data-act="home">Leave game</button></div>`;
      else {
        const picks = g.order.filter((id) => id !== v.you && g.alive.includes(id)).map((id) => {
          const p = v.players.find((x) => x.id === id);
          const on = g.myVote === id;
          return `<button class="btn pick ${on ? "on" : ""}" style="--c:${p?.color ?? "#888"}" data-act="vote" data-id="${id}"><i></i>${esc(nameOf(id))}${on ? " ✓" : ""}</button>`;
        }).join("");
        const keep = g.cycle < g.maxCycles
          ? `<button class="btn keep ${g.myVote === "skip" ? "on" : ""}" data-act="vote" data-id="skip">Keep going${g.myVote === "skip" ? " ✓" : ""}<small>new word, more clues</small></button>`
          : "";
        act = `<div class="hint loud vote">${g.myVote ? "Vote in! You can still change it." : "Vote now! Who's the Bluffr?"}</div>
          <div class="picks">${picks}</div>${keep ? `<div class="row">${keep}</div>` : `<div class="hint">Last round: you <b>have to</b> pick someone.</div>`}`;
      }
    } else if (v.phase === "guess") {
      act = g.isBluffr ? `<div class="hint loud">You're caught! Tap the secret word below to steal the win.</div>` : `<div class="hint">${esc(nameOf(g.bluffr))} is guessing the word…</div>`;
    } else if (v.phase === "role") act = `<div class="hint">Get ready…</div>`;
    desk = card + (act || lastWord ? `<div class="act">${lastWord}${act}</div>` : "");
  }
  if (paint("desk", desk) && v.phase === "clue" && g.turn === v.you) setTimeout(() => $("clue")?.focus({ preventScroll: matchMedia("(pointer: coarse)").matches }));

  /* the word board */
  let board = "";
  if (g && v.phase !== "lobby") {
    const guessing = v.phase === "guess" && g.isBluffr;
    board = `<div class="head"><span>${esc(g.topic.name)}</span><small>${guessing ? "Which one is it?" : g.isBluffr && v.phase !== "reveal" ? "One of these is the secret" : ""}</small></div>` +
      g.topic.words.map((w, i) => {
        const round = g.oldWords?.indexOf(i) ?? -1;
        const cls = `tile ${g.secret === i ? "secret" : ""} ${g.guess === i && g.guess !== g.secret ? "wrong" : ""} ${round >= 0 && g.secret !== i ? "used" : ""}`;
        if (round >= 0 && g.secret !== i && !guessing) return `<div class="${cls}" style="--i:${i}" title="Round ${round + 1}'s word"><span>${esc(w)}</span><em>round ${round + 1}</em></div>`;
        return guessing ? `<button class="${cls}" style="--i:${i}" data-act="guess" data-id="${i}"><span>${esc(w)}</span></button>` : `<div class="${cls}" style="--i:${i}"><span>${esc(w)}</span></div>`;
      }).join("");
    $("board").classList.toggle("guessing", guessing);
  }
  paint("board", board);

  /* big moments */
  paint("moment", moment(v, nameOf, me));
  $("moment").hidden = !painted.get("moment");
  tickTimer();
}

function moment(v, nameOf) {
  const g = v.game;
  if (!g) return "";
  const P = (id) => v.players.find((p) => p.id === id);
  if (v.phase === "role" && g.playing) {
    const front = g.isBluffr
      ? `<div class="face front bluffr"><div class="big">${avatar(P(v.you)?.color ?? COLORS[0], 1, "sly")}</div><div class="w">You're the<br>Bluffr!</div><div class="p">You don't know the word. Topic: ${esc(g.topic.name)}. Listen, blend in, fake it.</div></div>`
      : `<div class="face front"><div class="k">The secret word is</div><div class="topic">${esc(g.topic.name)}</div><div class="w">${esc(g.topic.words[g.secret])}</div><div class="p">One player doesn't know it. Prove you do, without giving it away!</div></div>`;
    return `<div class="flip"><div class="inner"><div class="face back"><div class="m">${MASK}</div></div>${front}</div></div>`;
  }
  if (v.phase === "result") {
    const tally = Object.values(g.lastVote || {});
    const skips = tally.filter((t) => t === "skip").length;
    const line = `${tally.length - skips} vote${tally.length - skips === 1 ? "" : "s"} · ${skips} kept going`;
    if (!g.accused) {
      const alive = g.alive.map(P).filter(Boolean).slice(0, 5);
      return `<div class="verdict"><div class="row">${alive.map((p) => avatar(p.color, p.hat, "think")).join("")}</div>
        <h2>Nobody's out!</h2><p>${line}</p><p>${g.cycle < g.maxCycles ? "Next round: a brand new word!" : ""}</p></div>`;
    }
    const p = P(g.accused);
    const caught = g.accused === g.bluffr;
    return `<div class="verdict"><div class="who">${avatar(p?.color ?? "#888", p?.hat ?? 0, caught ? "shock" : "sad", 0, caught ? { pose: "up", tell: ["nose", "sweat"] } : { tell: ["sweat"] })}<div class="stamp ${caught ? "yes" : "no"}">${caught ? "BLUFFR!" : "INNOCENT"}</div></div>
      <h2>${esc(nameOf(g.accused))} ${g.accused === v.you ? "were" : "was"} ${caught ? "the Bluffr!" : "innocent"}</h2>
      <p>${caught ? "But the Bluffr gets one guess at the word…" : "The Bluffr is still at the table…"}</p><p>${line}</p></div>`;
  }
  if (v.phase === "reveal") {
    if (closedFor === gameKey) return `<button class="btn pink peek" data-act="unpeek">Results</button>`;
    const b = P(g.bluffr);
    const head = g.winner === "crew" ? "The table wins!" : g.winner === "steal" ? "Stolen!" : "The Bluffr wins!";
    const iWon = won(g);
    const scores = [...v.players].sort((a, z) => z.score - a.score).map((p, i) => `<div class="r ${p.id === v.you ? "mine" : ""}" style="--i:${i}">${avatar(p.color, p.hat, g.points[p.id] ? "grin" : "happy")}<span class="n">${esc(p.name)}${p.id === g.bluffr ? " (bluffr)" : ""}</span>${g.points[p.id] ? `<span class="plus">+${g.points[p.id]}</span>` : ""}<span class="tot">${p.score}</span></div>`).join("");
    const host = v.hostId === v.you;
    const btns = host
      ? `<button class="btn pink big" data-act="again">Play again →</button><button class="btn" data-act="lobby">Lobby</button>`
      : v.kind === "quick" ? `<div class="why">Next game in <b data-count></b>s</div>` : `<div class="why">Waiting for the host…</div>`;
    return `<div class="final sheet"><button class="link close" data-act="peek" aria-label="See the table">close</button>
      <div class="head"><span class="ink" data-text="${esc(head)}">${esc(head)}</span></div>
      ${g.playing ? `<div class="you ${iWon ? "" : "lose"}"><span>${iWon ? "You won" : "You lost"}</span></div>` : ""}
      <div class="reveal"><div class="who">${avatar(b?.color ?? "#888", b?.hat ?? 1, g.winner === "crew" ? "sad" : "grin", 0, g.winner === "crew" ? { tell: ["nose"] } : { pose: "cheer", tell: ["sparkle"] })}<div>${esc(nameOf(g.bluffr))} ${g.bluffr === v.you ? "were" : "was"} the Bluffr</div></div>
        <div class="card"><div class="k">The word was</div><div class="w">${esc(g.topic.words[g.secret])}</div></div></div>
      <div class="why">${esc(g.why)}</div>
      <div class="scores">${scores}</div>
      <div class="row">${btns}<button class="btn leave" data-act="home">Leave game</button></div></div>`;
  }
  return "";
}

function sounds(p, v) {
  if (!p) return;
  const g = v.game, pg = p.game;
  if (v.players.length > p.players.length && v.phase === "lobby") SFX.join();
  if (v.phase !== p.phase) {
    if (v.phase === "role") SFX.whoosh();
    if (v.phase === "vote" && g.alive.includes(v.you)) { SFX.turn(); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([60, 60, 60]); }
    if (v.phase === "clue" && pg && g.cycle > pg.cycle && g.playing) SFX.whoosh();
    if (v.phase === "result") (g.accused && g.accused === g.bluffr ? SFX.caught : g.accused ? SFX.miss : SFX.click)();
    if (v.phase === "reveal" && g.playing) {
      if (won(g)) { SFX.win(); confetti(); } else SFX.lose();
    }
  }
  if (g && v.phase === "clue" && g.turn === v.you && pg?.turn !== v.you) { SFX.turn(); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(80); }
  if (g && pg && g.clues.length > pg.clues.length) SFX.pop();
  if (g && pg && v.phase === "vote" && g.voted.length > (pg.voted?.length ?? 0)) SFX.click();
}

function banner(v, nameOf) {
  const g = v.game;
  if (v.phase === "lobby") return v.startsIn ? "Game starting soon!" : v.kind === "party" ? "Party lobby" : "Getting ready";
  if (v.phase === "role") return "Check your card…";
  if (v.phase === "clue") return g.turn === v.you ? "Your turn: give one word!" : `${nameOf(g.turn)} is giving a clue`;
  if (v.phase === "vote") return !g.alive.includes(v.you) ? "The table is voting…" : g.myVote ? "Waiting for votes…" : "Vote now!";
  if (v.phase === "result") return !g.accused ? "No one is out" : g.accused === g.bluffr ? "Caught!" : "Wrong person!";
  if (v.phase === "guess") return g.isBluffr ? "Guess the word to steal it!" : "Last chance for the Bluffr…";
  return g.winner === "crew" ? "The table wins!" : g.winner === "steal" ? "The Bluffr stole it!" : "The Bluffr wins!";
}

let lastSec = -1;
function tickTimer() {
  const left = Math.max(0, endsAt - Date.now());
  // a computer player's turn has a long safety deadline but answers in a few seconds, so its countdown would mislead
  const botTurn = view?.phase === "clue" && view.players.find((p) => p.id === view.game?.turn)?.bot;
  const show = !!(endsAt && span && view && !botTurn && view.phase !== "lobby" && view.phase !== "reveal" && view.phase !== "role");
  $("clock").hidden = !show;
  for (const el of document.querySelectorAll("[data-count]")) el.textContent = Math.ceil(left / 1000);
  if (!show) return;
  const sec = Math.ceil(left / 1000);
  $("clockNum").textContent = sec;
  $("clockRun").style.strokeDashoffset = 100.5 * (1 - Math.min(1, left / span));
  const g = view.game;
  const mine = (view.phase === "clue" && g.turn === view.you) || (view.phase === "vote" && g.alive.includes(view.you) && !g.voted.includes(view.you)) || (view.phase === "guess" && g.isBluffr);
  const hurry = mine && sec <= 5;
  $("clock").classList.toggle("hurry", hurry);
  if (hurry && sec !== lastSec && sec > 0) SFX.tick();
  lastSec = sec;
}
setInterval(tickTimer, 250);

let toastTimer;
function toast(text) {
  $("toast").textContent = text; $("toast").hidden = false;
  $("toast").style.animation = "none"; void $("toast").offsetWidth; $("toast").style.animation = "";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3200);
}

// invite links and refreshes drop straight back into the room. On a party's own address (kgjvp.bluffr.party)
// the server marks the page with that party's code while the party is open.
const invited = (params.get("room") || document.querySelector('meta[name="bluffr-room"]')?.content || "").toUpperCase();
if (/^[A-Z]{5,6}$/.test(invited) && !offline) {
  if ($("name").value) enter(invited, null);
  else { $("code").value = invited; toast("Pick a name, then press Join!"); $("name").focus(); }
}

/* ---------- the secret stats board: double-click the N of the NO PEEKING sign ---------- */
let statsTimer = 0;
async function loadStats() {
  try {
    const s = await (await fetch(`${API}/stats`, { cache: "no-store" })).json();
    const n = (x) => Number(x || 0).toLocaleString();
    const top = Math.max(1, ...s.days.map((d) => d.players));
    const label = (day) => new Date(day + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" });
    $("statsBody").innerHTML = `
      <div class="statGrid">
        <div class="stat hot"><b>${n(s.online.people)}</b><span>online now</span><i>in ${n(s.online.rooms)} ${s.online.rooms === 1 ? "room" : "rooms"}</i></div>
        <div class="stat"><b>${n(s.today.players)}</b><span>played today</span><i>${n(s.today.games)} ${s.today.games === 1 ? "game" : "games"} · most at once ${n(s.today.peak)}</i></div>
        <div class="stat"><b>${n(s.total.players)}</b><span>have ever played</span><i>${n(s.total.games)} ${s.total.games === 1 ? "game" : "games"} in all</i></div>
      </div>
      <h3>Players, last 14 days</h3>
      <div class="statBars">${s.days.map((d) => `<div class="sBar" title="${esc(d.day)}: ${d.players} players, ${d.games} games"><em>${d.players || ""}</em><s style="height:${Math.round((d.players / top) * 72)}%"></s><u>${label(d.day)}</u></div>`).join("")}</div>
      <h3>Players by domain</h3>
      <div class="siteList">${(s.sites || []).length ? s.sites.map((d, k) => `<div class="siteRow${k === 0 && s.sites.length > 1 ? " top" : ""}${d.site === location.hostname.replace(/^.*?([^.]+\.[^.]+)$/, "$1") ? " here" : ""}"><b>${esc(d.site)}</b><span>${n(d.today)} today</span><span>${n(d.week)} this week</span><span>${n(d.total)} all time</span></div>`).join("") : `<p class="statsNote">Nobody yet.</p>`}</div>
      <p class="statsNote">Counting since ${s.since ? esc(new Date(s.since + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })) : "today"}. Bots don't count. Updates every 10 seconds.</p>`;
  } catch {
    $("statsBody").innerHTML = `<p class="statsNote">Couldn't reach the server.</p>`;
  }
}
function openStats() {
  const box = $("statsBox");
  if (box.open) return;
  box.showModal(); SFX.pop();
  loadStats();
  statsTimer = setInterval(loadStats, 10000);
}
$("statsBox").addEventListener("close", () => clearInterval(statsTimer));
$("statsClose").onclick = () => $("statsBox").close();
$("statsBox").addEventListener("click", (e) => { if (e.target === $("statsBox")) $("statsBox").close(); });
document.addEventListener("dblclick", (e) => {
  if (document.documentElement.dataset.theme !== "bit") return;
  const n = $("scene")?.hot?.();
  const pad = 8;
  if (!n || e.clientX < n[0] - pad || e.clientX > n[0] + n[2] + pad || e.clientY < n[1] - pad || e.clientY > n[1] + n[3] + pad) return;
  getSelection()?.removeAllRanges();
  openStats();
});
