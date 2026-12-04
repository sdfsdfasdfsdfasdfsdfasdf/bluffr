import { Room, freshState, MIN_PLAYERS, MAX_PLAYERS } from "./shared/room.js";
import { makeBrain } from "./shared/brain.js";
import { TOPICS } from "./shared/words.js";

const API = "https://api.bluffr.party";
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const params = new URLSearchParams(location.search);
const offline = params.has("local");

const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v); } catch { return null; } };
// kept per tab, so a refresh keeps your seat and two tabs are two players
const token = store(sessionStorage, "bluffr.token") || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
store(sessionStorage, "bluffr.token", token);

let link = null, view = null, endsAt = 0, span = 0, phaseKey = "", chatSeen = "";

/* ---------- connections: the server, or the same rules run inside this page ---------- */

function serverLink(code, create, name) {
  let ws, tries = 0, done = false, ping, joined = false;
  const open = () => {
    ws = new WebSocket(`${API.replace(/^http/, "ws")}/ws?room=${code}`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: "join", token, name, create }));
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
  const me = room.join(token, name, Date.now()).id;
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
  view = null; phaseKey = ""; chatSeen = "";
  $("home").hidden = true; $("room").hidden = false;
  $("bannerText").textContent = "Connecting…";
  for (const id of ["card", "grid", "players", "buttons", "chat", "lobby"]) $(id).innerHTML = "";
  $("clueForm").hidden = true; $("lobby").hidden = true;
  if (code) {
    history.replaceState(null, "", `?room=${code}`);
    link = serverLink(code, create, myName());
  } else link = localLink(myName());
}

function goHome() {
  link?.close(); link = null; view = null; endsAt = 0;
  history.replaceState(null, "", offline ? "?local" : location.pathname);
  $("home").hidden = false; $("room").hidden = true; $("roomTag").hidden = true;
}

async function play(kind) {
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
  enter(code, null);
};
$("logo").onclick = () => {
  if (!link) return;
  if (view && view.phase !== "lobby" && view.phase !== "reveal" && !confirm("Leave this game?")) return;
  link.send({ t: "leave" });
  goHome();
};
$("name").value = store(localStorage, "bluffr.name") || "";

/* ---------- room ---------- */

$("clueForm").onsubmit = (e) => {
  e.preventDefault();
  const text = $("clue").value.trim();
  if (text) link.send({ t: "clue", text });
};
$("chatForm").onsubmit = (e) => {
  e.preventDefault();
  const text = $("msg").value.trim();
  if (text) { link.send({ t: "chat", text }); $("msg").value = ""; }
};

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || !link) return;
  const { act, id } = el.dataset;
  if (act === "vote") link.send({ t: "vote", target: id });
  else if (act === "guess") link.send({ t: "guess", i: +id });
  else if (act === "kick") link.send({ t: "kick", id });
  else if (act === "home") { link.send({ t: "leave" }); goHome(); }
  else if (act === "copy") {
    const url = `${location.origin}${location.pathname}?room=${view.code}`;
    try { await navigator.clipboard.writeText(url); toast("Invite link copied"); } catch { prompt("Copy this invite link:", url); }
  } else link.send({ t: act });
});
document.addEventListener("change", (e) => {
  if (e.target.id === "topic") link.send({ t: "settings", topic: e.target.value });
  if (e.target.id === "clueTime") link.send({ t: "settings", clueTime: +e.target.value });
});

// only touch the page when something changed, so buttons don't jump out from under a click
const painted = new Map();
function paint(id, html) {
  const el = $(id);
  if (painted.get(id) !== html || (html && !el.innerHTML)) { el.innerHTML = html; painted.set(id, html); }
}

const button = (act, label, cls = "", extra = "") => `<button data-act="${act}" class="${cls}" ${extra}>${label}</button>`;

function render(v) {
  view = v;
  const g = v.game;
  const nameOf = (id) => v.players.find((p) => p.id === id)?.name ?? "Someone";
  const host = v.hostId === v.you;
  const key = `${v.phase}:${g?.turn}:${g?.cycle}`;
  const left = v.left || v.startsIn;
  if (key !== phaseKey || !endsAt) span = left;
  endsAt = left ? Date.now() + left : 0;

  if (key !== phaseKey) {
    phaseKey = key;
    if (v.phase === "clue" && g.turn === v.you) { $("clue").value = ""; setTimeout(() => $("clue").focus({ preventScroll: true })); }
  }

  $("roomTag").hidden = v.kind !== "party";
  $("roomTag").textContent = v.code;
  paint("bannerText", esc(banner(v, nameOf)));

  // lobby
  $("lobby").hidden = v.phase !== "lobby";
  if (v.phase === "lobby") {
    const s = v.settings;
    let html = "";
    if (v.kind === "party") html += `<div class="muted">Party code</div><div class="bigcode">${esc(v.code)}</div><div class="row">${button("copy", "🔗 Copy invite link")}</div>`;
    if (v.kind === "quick") html += `<div>Looking for players. Computer players fill any empty seats.</div>`;
    if (host) {
      const topics = [["random", "🎲 Random topic"], ...Object.entries(TOPICS).map(([k, t]) => [k, `${t.icon} ${t.name}`])];
      html += `<div class="row"><select id="topic" aria-label="Topic">${topics.map(([k, n]) => `<option value="${k}" ${s.topic === k ? "selected" : ""}>${n}</option>`).join("")}</select>
        <select id="clueTime" aria-label="Time per clue">${[15, 30, 60].map((n) => `<option value="${n}" ${s.clueTime === n ? "selected" : ""}>${n}s per clue</option>`).join("")}</select></div>
        <div class="row">${button("addbot", "🤖 Add computer player", "", v.players.length >= MAX_PLAYERS ? "disabled" : "")}
        ${button("start", "Start game", "primary", v.kind === "party" && v.players.length < MIN_PLAYERS ? "disabled" : "")}</div>
        ${v.kind === "party" && v.players.length < MIN_PLAYERS ? `<div class="muted">You need at least ${MIN_PLAYERS} players.</div>` : ""}`;
    } else if (v.kind !== "quick") html += `<div class="muted">Waiting for ${esc(nameOf(v.hostId))} to start…</div>`;
    paint("lobby", html);
  }

  // your card and the word grid
  const card = $("card"), grid = $("grid");
  if (!g) { paint("card", ""); paint("grid", ""); card.className = ""; }
  else {
    card.className = g.isBluffr && v.phase !== "reveal" ? "bluffr" : "";
    const word = g.secret !== null ? g.topic.words[g.secret] : null;
    const topic = `${g.topic.icon} ${esc(g.topic.name)}`;
    let html;
    if (v.phase === "reveal") html = `<div class="label">${topic} · the word was</div><div class="secret">${esc(word)}</div><div>${esc(g.why)}</div>`;
    else if (!g.playing) html = `<div class="label">${topic}</div><div>You're watching. You'll join the next game.</div>`;
    else if (g.isBluffr) html = `<div class="label">${topic}</div><div class="secret">You are the Bluffr 🎭</div><div class="muted">You don't know the word. Blend in, and work it out.</div>`;
    else html = `<div class="label">${topic} · the secret word</div><div class="secret">${esc(word)}</div><div class="muted">One of you doesn't know it.</div>`;
    paint("card", html);
    const guessing = v.phase === "guess" && g.isBluffr;
    paint("grid", g.topic.words.map((w, i) => {
      const cls = `word ${g.secret === i ? "secret" : ""} ${g.guess === i && g.guess !== g.secret ? "guessed" : ""}`;
      return guessing ? `<button class="${cls}" data-act="guess" data-id="${i}">${esc(w)}</button>` : `<div class="${cls}">${esc(w)}</div>`;
    }).join(""));
  }

  // actions
  const myTurn = v.phase === "clue" && g.turn === v.you;
  $("clueForm").hidden = !myTurn;
  let actions = "";
  if (v.phase === "vote" && g.alive.includes(v.you)) {
    actions = g.cycle < g.maxCycles
      ? button("vote", "🔁 Keep going: no suspect yet", g.myVote === "skip" ? "on" : "", 'data-id="skip"')
      : `<div class="muted">Last round: you have to pick someone.</div>`;
  }
  if (v.phase === "reveal") {
    if (host) actions = button("again", "Play again", "primary") + button("lobby", "Back to lobby");
    else if (v.kind !== "quick") actions = `<div class="muted">Waiting for the host…</div>`;
    actions += button("home", "Leave");
  }
  paint("buttons", actions);

  // players
  const rows = g ? [...g.order.map((id) => v.players.find((p) => p.id === id)).filter(Boolean), ...v.players.filter((p) => !g.order.includes(p.id))] : v.players;
  paint("players", rows.map((p) => {
    const inGame = g?.order.includes(p.id);
    const out = inGame && !g.alive.includes(p.id);
    const isBluffr = g?.bluffr === p.id;
    const cls = ["player", g?.turn === p.id && "turn", out && "out", isBluffr && "isBluffr"].filter(Boolean).join(" ");
    const tags = [p.id === v.you && "you", p.bot && "AI", p.id === v.hostId && "host", !p.connected && "away", out && "voted out", inGame === false && "watching", isBluffr && "🎭 Bluffr"].filter(Boolean).join(" · ");
    const clues = g ? g.clues.filter((c) => c.pid === p.id).map((c) => `<span class="chip">${esc(c.text)}</span>`).join("") : "";
    let extra = "";
    if (v.phase === "vote" && inGame && !out) {
      if (p.id !== v.you && g.alive.includes(v.you)) extra = button("vote", g.myVote === p.id ? "✓ Your vote" : "Vote out", g.myVote === p.id ? "on" : "", `data-id="${p.id}"`);
      if (g.voted.includes(p.id)) extra += `<div class="voters">✔ has voted</div>`;
    }
    if (g?.lastVote) {
      const from = Object.entries(g.lastVote).filter(([, t]) => t === p.id).map(([id]) => nameOf(id));
      const mine = g.lastVote[p.id] === "skip" ? "chose to keep going" : "";
      extra = [from.length && `Votes from ${from.map(esc).join(", ")}`, mine].filter(Boolean).map((t) => `<div class="voters">${t}</div>`).join("");
    }
    if (v.phase === "reveal" && g.points[p.id]) extra += `<div class="voters">+${g.points[p.id]} points</div>`;
    if (v.phase === "lobby" && host && p.id !== v.you) extra = button("kick", "Remove", "", `data-id="${p.id}"`);
    return `<div class="${cls}">
      <div class="who"><span class="dot" style="background:${p.color}">${esc([...p.name][0].toUpperCase())}</span><span class="name">${esc(p.name)}</span><span class="score">★ ${p.score}</span></div>
      ${tags ? `<div class="tag">${tags}</div>` : ""}${g ? `<div class="clues">${clues}</div>` : ""}${extra}</div>`;
  }).join(""));

  // chat
  const seen = v.chat.length ? v.chat[v.chat.length - 1].n : 0;
  if (`${seen}` !== chatSeen) {
    chatSeen = `${seen}`;
    const log = $("chat");
    log.innerHTML = v.chat.map((c) => {
      const p = c.from && v.players.find((x) => x.id === c.from);
      return c.from ? `<p><b style="color:${p ? p.color : "inherit"}">${esc(p ? p.name : "Someone")}:</b> ${esc(c.text)}</p>` : `<p class="sys">${esc(c.text)}</p>`;
    }).join("");
    log.scrollTop = log.scrollHeight;
  }
  tickTimer();
}

function banner(v, nameOf) {
  const g = v.game;
  if (v.phase === "lobby") return v.startsIn ? "Game starting soon…" : "Waiting in the lobby";
  const you = (id) => (id === v.you ? "You" : nameOf(id));
  if (v.phase === "role") return "Check your card";
  if (v.phase === "clue") return g.turn === v.you ? "Your turn: give one word" : `Round ${g.cycle} of ${g.maxCycles}: ${nameOf(g.turn)} is thinking…`;
  if (v.phase === "vote") return "Who's bluffing? Talk it over and vote";
  if (v.phase === "result") {
    if (!g.accused) return "No one is voted out";
    const was = g.accused === v.you ? "were" : "was";
    return g.accused === g.bluffr ? `${you(g.accused)} ${was} the Bluffr! 🎯` : `${you(g.accused)} ${was} not the Bluffr`;
  }
  if (v.phase === "guess") return g.isBluffr ? "Caught! Tap the secret word to steal the win" : `${nameOf(g.bluffr)} is guessing the word…`;
  const iWon = g.playing && (g.winner === "crew") !== g.isBluffr;
  const headline = g.winner === "crew" ? "The table wins" : g.winner === "steal" ? "The Bluffr steals it" : "The Bluffr wins";
  return `${headline}${g.playing ? (iWon ? " 🏆" : "") : ""}`;
}

function tickTimer() {
  const bar = $("timer").firstElementChild;
  const left = Math.max(0, endsAt - Date.now());
  bar.style.width = endsAt && span ? `${Math.min(100, (left / span) * 100)}%` : "0";
}
setInterval(tickTimer, 250);

let toastTimer;
function toast(text) {
  $("toast").textContent = text; $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3200);
}

// invite links and refreshes drop straight back into the room
const invited = (params.get("room") || "").toUpperCase();
if (/^[A-Z]{5,6}$/.test(invited) && !offline) {
  if ($("name").value) enter(invited, null);
  else { $("code").value = invited; toast("Type your name, then press Join."); $("name").focus(); }
}
