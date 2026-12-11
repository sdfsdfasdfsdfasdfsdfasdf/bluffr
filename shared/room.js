// The whole game, with no network or platform code, so the server and the in-browser
// offline mode run exactly the same rules. All state is plain JSON in `this.s`.
import { TOPICS, TOPIC_IDS } from "./words.js";
import { norm, tooClose } from "./brain.js";

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 3;
export const MAX_CYCLES = 3;
const QUICK_SIZE = 5;
const BOT_NAMES = ["Milo", "Juniper", "Pip", "Nova", "Biscuit", "Remy", "Sunny", "Ziggy", "Clover", "Otto", "Mango", "Wren"];
export const COLORS = ["#ff48b0", "#ffe14d", "#5ec8e5", "#00a95c", "#ff6c2f", "#9d7ad2", "#ff665e", "#82d8d5"];
export const HATS = 16;
const T = { role: 6000, vote: 45000, result: 5500, guess: 25000, quickStart: 15000, quickAgain: 18000, lobbyGrace: 20000, empty: 90000, awayTurn: 4000 };
const BAD = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w*|fag\w*|retard\w*|rape\w*|whore\w*|slut\w*|dick|cock|pussy)\b/gi;

export const cleanText = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).replace(BAD, "***");
const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
const between = (a, b) => a + rand(b - a);

export function freshState(code, kind, now) {
  return {
    code, kind, // "party" | "quick" | "solo"
    players: [], hostId: null, nextId: 1,
    settings: { clueTime: 30, topic: "random" },
    phase: "lobby", game: null, deadline: 0, botAt: 0, startAt: 0, emptyAt: now + T.empty,
    chat: [], chatId: 0, stamp: 0, recent: [],
  };
}

export class Room {
  constructor(state, brain) {
    this.s = state;
    this.brain = brain;
    this.busy = false;
  }

  player(id) { return this.s.players.find((p) => p.id === id); }
  humans() { return this.s.players.filter((p) => !p.bot); }
  alive() { const g = this.s.game; return g ? g.alive.map((id) => this.player(id)).filter(Boolean) : []; }
  inPlay() { return !["lobby", "reveal"].includes(this.s.phase); }

  say(text, from = null) {
    this.s.chat.push({ n: ++this.s.chatId, from, text });
    if (this.s.chat.length > 60) this.s.chat.shift();
  }

  addPlayer(name, token, bot, look = {}) {
    const used = new Set(this.s.players.map((p) => p.color));
    const taken = new Set(this.s.players.map((p) => p.name.toLowerCase()));
    let n = name, i = 2;
    while (taken.has(n.toLowerCase())) n = `${name} ${i++}`;
    const p = { id: "p" + this.s.nextId++, token, name: n, color: (!used.has(COLORS[look.c]) && COLORS[look.c]) || COLORS.find((c) => !used.has(c)) || COLORS[0], hat: Number.isInteger(look.h) && look.h >= 0 && look.h < HATS ? look.h : rand(HATS), bot, connected: true, score: 0, goneAt: 0, lastChat: 0 };
    this.s.players.push(p);
    return p;
  }

  addBot() {
    if (this.s.players.length >= MAX_PLAYERS) return null;
    const taken = new Set(this.s.players.map((p) => p.name));
    const free = BOT_NAMES.filter((n) => !taken.has(n));
    return this.addPlayer(pick(free.length ? free : BOT_NAMES), null, true);
  }

  join(token, name, now, look) {
    let p = this.s.players.find((x) => !x.bot && x.token === token);
    if (p) {
      p.connected = true; p.goneAt = 0;
    } else {
      // a full room makes space for a real person by dropping a computer player between games
      if (!this.inPlay()) this.prune();
      if (this.s.players.length >= MAX_PLAYERS) {
        const bot = !this.inPlay() && this.s.players.find((x) => x.bot);
        if (!bot) return { error: "That party is full." };
        this.remove(bot.id, now);
      }
      p = this.addPlayer(cleanText(name, 16) || "Player", token, false, look || {});
      this.say(`${p.name} joined`);
    }
    if (!this.player(this.s.hostId) || this.player(this.s.hostId).bot) this.s.hostId = p.id;
    this.s.emptyAt = 0;
    if (this.s.kind === "quick" && !this.inPlay() && !this.s.startAt) this.s.startAt = now + T.quickStart;
    if (this.s.kind === "solo" && this.s.phase === "lobby") while (this.s.players.length < QUICK_SIZE) this.addBot();
    return { id: p.id };
  }

  disconnect(id, now) {
    const p = this.player(id);
    if (!p || p.bot) return;
    p.connected = false; p.goneAt = now;
    this.passHost();
    if (!this.humans().some((x) => x.connected)) this.s.emptyAt = now + T.empty;
    if (this.s.phase === "clue" && this.s.game.turn === id) this.s.deadline = Math.min(this.s.deadline, now + T.awayTurn);
    if (this.s.phase === "vote") this.hurryVote(now);
  }

  passHost() {
    const h = this.player(this.s.hostId);
    if (h && h.connected) return;
    const next = this.humans().find((p) => p.connected);
    if (next) this.s.hostId = next.id;
  }

  remove(id, now) {
    const i = this.s.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    const p = this.s.players[i];
    const g0 = this.s.game;
    // someone who walks out of a game stays on the table, marked as gone, until the next game,
    // so their clues and the results still make sense to everyone else
    if (!p.bot && g0 && this.s.phase !== "lobby" && g0.order.includes(id)) { p.left = true; p.connected = false; p.token = null; p.goneAt = now; }
    else this.s.players.splice(i, 1);
    if (!p.bot) this.say(`${p.name} left`);
    this.passHost();
    if (!this.humans().some((x) => x.connected)) { this.s.emptyAt = now + (this.humans().some((x) => !x.left) ? T.empty : 500); this.s.startAt = 0; }
    const g = this.s.game;
    if (!g || !this.inPlay() || !g.alive.includes(id)) return;
    const turnAt = g.order.indexOf(id);
    g.alive = g.alive.filter((x) => x !== id);
    delete g.votes[id];
    for (const k of Object.keys(g.votes)) if (g.votes[k] === id) delete g.votes[k];
    if (id === g.bluffr) return this.finish("crew", `${p.name} was the Bluffr, and ran away.`, now);
    if (this.s.phase === "guess") return;
    if (g.alive.length <= 2) return this.finish("bluffr", "Too few players are left to catch the Bluffr.", now);
    if (this.s.phase === "clue" && g.turn === id) this.nextTurn(turnAt + 1, now);
    if (this.s.phase === "vote") this.hurryVote(now);
  }

  start(now) {
    if (this.inPlay()) return;
    this.s.players = this.s.players.filter((p) => p.bot || p.connected);
    if (this.s.kind !== "party") while (this.s.players.length < QUICK_SIZE) this.addBot();
    if (this.s.players.length < MIN_PLAYERS) return;
    const topicId = TOPICS[this.s.settings.topic] ? this.s.settings.topic : pick(TOPIC_IDS);
    const topic = TOPICS[topicId];
    let secret;
    do secret = rand(topic.words.length); while (this.s.recent.includes(topicId + secret));
    this.s.recent = [...this.s.recent.slice(-20), topicId + secret];
    const ids = this.s.players.map((p) => p.id);
    const bluffr = pick(ids);
    const order = [...ids].sort(() => Math.random() - 0.5);
    // the Bluffr never has to go first: they would have nothing to go on
    if (order[0] === bluffr) order.push(order.shift());
    this.s.game = { topic: topicId, secret, words: [secret], bluffr, order, alive: [...ids], turn: null, cycle: 1, clues: [], votes: {}, lastVote: null, accused: null, guess: null, winner: null, why: "", points: {} };
    this.s.phase = "role";
    this.s.played = (this.s.played || 0) + 1;
    this.s.deadline = now + T.role;
    this.s.botAt = 0; this.s.startAt = 0; this.s.stamp++;
  }

  startClues(now) {
    this.s.phase = "clue";
    this.s.game.votes = {};
    this.nextTurn(0, now);
  }

  // gives the turn to the first living player at or after position `from` in the speaking order
  nextTurn(from, now) {
    const g = this.s.game;
    this.s.stamp++;
    for (let i = from; i < g.order.length; i++) {
      if (!g.alive.includes(g.order[i])) continue;
      const p = this.player(g.order[i]);
      g.turn = p.id;
      this.s.deadline = now + (p.bot ? 30000 : p.connected ? this.s.settings.clueTime * 1000 : T.awayTurn);
      this.s.botAt = p.bot ? now + between(1800, 4200) : 0;
      return;
    }
    this.startVote(now);
  }

  addClue(id, text, now) {
    const g = this.s.game;
    g.clues.push({ pid: id, text, cycle: g.cycle });
    this.nextTurn(g.order.indexOf(id) + 1, now);
  }

  startVote(now) {
    const g = this.s.game;
    this.s.phase = "vote"; g.turn = null; g.votes = {}; this.s.stamp++;
    this.s.deadline = now + T.vote;
    this.s.botAt = this.alive().some((p) => p.bot) ? now + between(4000, 8000) : 0;
  }

  hurryVote(now) {
    const g = this.s.game;
    const waiting = this.alive().filter((p) => !(p.id in g.votes) && (p.bot || p.connected));
    if (!waiting.length) this.s.deadline = Math.min(this.s.deadline, now + 1500);
    else if (waiting.every((p) => p.bot)) this.s.botAt = Math.min(this.s.botAt || Infinity, now + 1200);
  }

  vote(id, target, now) {
    const g = this.s.game;
    if (this.s.phase !== "vote" || !g.alive.includes(id)) return;
    if (target === "skip") { if (g.cycle >= MAX_CYCLES) return; }
    else if (!g.alive.includes(target) || target === id) return;
    g.votes[id] = target;
    this.hurryVote(now);
  }

  resolveVote(now) {
    const g = this.s.game;
    const tally = {};
    for (const t of Object.values(g.votes)) tally[t] = (tally[t] || 0) + 1;
    const people = Object.entries(tally).filter(([k]) => k !== "skip").sort((a, b) => b[1] - a[1]);
    const top = people[0];
    const out = top && top[1] > (tally.skip || 0) && !(people[1] && people[1][1] === top[1]) ? top[0] : null;
    g.lastVote = { ...g.votes };
    g.accused = out;
    this.s.phase = "result"; this.s.deadline = now + T.result; this.s.botAt = 0; this.s.stamp++;
    if (out && out !== g.bluffr) g.alive = g.alive.filter((x) => x !== out);
  }

  afterResult(now) {
    const g = this.s.game;
    if (g.accused === g.bluffr) {
      this.s.phase = "guess"; this.s.stamp++;
      const b = this.player(g.bluffr);
      this.s.deadline = now + T.guess;
      this.s.botAt = b.bot ? now + between(3000, 6000) : 0;
      return;
    }
    if (g.alive.length <= 2) return this.finish("bluffr", "Only the Bluffr and one other player are left.", now);
    if (g.cycle >= MAX_CYCLES) return this.finish("bluffr", "The last vote missed.", now);
    g.cycle++; g.accused = null;
    // every new round of clues is about a fresh secret word from the same topic
    g.words ||= [g.secret];
    const n = TOPICS[g.topic].words.length;
    const fresh = [...Array(n).keys()].filter((i) => !g.words.includes(i));
    if (fresh.length) { g.secret = pick(fresh); g.words.push(g.secret); this.s.recent = [...this.s.recent.slice(-20), g.topic + g.secret]; }
    this.startClues(now);
  }

  makeGuess(i, now) {
    const g = this.s.game;
    g.guess = i;
    const word = TOPICS[g.topic].words[g.secret].word;
    if (i === g.secret) this.finish("steal", `Caught, but they guessed the word: ${word}.`, now);
    else this.finish("crew", i === null ? "Caught, and out of time to guess." : `Caught, and guessed wrong (${TOPICS[g.topic].words[i].word}).`, now);
  }

  finish(winner, why, now) {
    const g = this.s.game;
    g.winner = winner; g.why = why; g.turn = null; g.points = {};
    const give = (id, n) => { const p = this.player(id); if (p) { p.score += n; g.points[id] = (g.points[id] || 0) + n; } };
    if (winner === "bluffr") give(g.bluffr, 4);
    else if (winner === "steal") give(g.bluffr, 3);
    else for (const id of g.order) if (id !== g.bluffr) give(id, 2);
    // a point for anyone whose last vote was on the Bluffr
    if (g.lastVote) for (const [id, t] of Object.entries(g.lastVote)) if (t === g.bluffr && id !== g.bluffr) give(id, 1);
    this.s.phase = "reveal"; this.s.deadline = 0; this.s.botAt = 0; this.s.stamp++;
    this.s.startAt = this.s.kind === "quick" ? now + T.quickAgain : 0;
  }

  prune() { this.s.players = this.s.players.filter((p) => !p.left); }

  toLobby(now) {
    this.prune();
    this.s.phase = "lobby"; this.s.game = null; this.s.deadline = 0; this.s.botAt = 0; this.s.stamp++;
    this.s.startAt = this.s.kind === "quick" ? now + T.quickStart : 0;
  }

  // a message from a connected player; returns an error string to show only to them
  handle(id, m, now) {
    const p = this.player(id);
    if (!p || !m) return;
    const host = id === this.s.hostId && this.s.kind !== "quick";
    const g = this.s.game;
    switch (m.t) {
      case "start":
        if (!host || this.s.phase !== "lobby") return;
        if (this.s.kind === "party" && this.s.players.length < MIN_PLAYERS) return `You need ${MIN_PLAYERS} players. Add a computer player or invite a friend.`;
        return this.start(now);
      case "again":
        if (host && this.s.phase === "reveal") this.start(now);
        return;
      case "lobby":
        if (host && this.s.phase === "reveal") this.toLobby(now);
        return;
      case "addbot":
        if (host && !this.inPlay() && !this.addBot()) return "The party is full.";
        return;
      case "kick":
        if (host && !this.inPlay() && m.id !== id) { const k = this.player(m.id); if (k) { if (!k.bot) k.token = null; this.remove(m.id, now); return; } }
        return;
      case "settings":
        if (!host || this.inPlay()) return;
        if ([15, 30, 60].includes(m.clueTime)) this.s.settings.clueTime = m.clueTime;
        if (m.topic === "random" || TOPICS[m.topic]) this.s.settings.topic = m.topic;
        return;
      case "clue": {
        if (this.s.phase !== "clue" || g.turn !== id) return;
        const text = cleanText(m.text, 20);
        if (!/^[\p{L}\p{N}'’-]+$/u.test(text)) return "One word only: letters, numbers or hyphens.";
        if (g.clues.some((c) => norm(c.text) === norm(text))) return "Someone already said that.";
        // only people who know the word are blocked from saying it, so the check tells the Bluffr nothing
        if (id !== g.bluffr && tooClose(text, TOPICS[g.topic].words[g.secret].word)) return "That's too close to the secret word.";
        return this.addClue(id, text, now);
      }
      case "vote":
        return this.vote(id, m.target, now);
      case "guess":
        if (this.s.phase === "guess" && id === g.bluffr && Number.isInteger(m.i) && TOPICS[g.topic].words[m.i]) this.makeGuess(m.i, now);
        return;
      case "chat": {
        const text = cleanText(m.text, 120);
        if (!text || now - p.lastChat < 800) return;
        p.lastChat = now;
        return this.say(text, id);
      }
      case "leave":
        return this.remove(id, now);
    }
  }

  nextWake() {
    const s = this.s;
    const times = [s.deadline, s.botAt, s.startAt, s.emptyAt];
    if (s.phase === "lobby") for (const p of this.humans()) if (!p.connected) times.push(p.goneAt + T.lobbyGrace);
    const t = times.filter((x) => x > 0);
    return t.length ? Math.min(...t) : 0;
  }

  get dead() { return this.dying === true; }

  // runs whatever is due; safe to call early
  async tick(now) {
    if (this.busy) return;
    this.busy = true;
    try {
      const s = this.s;
      if (s.emptyAt && now >= s.emptyAt && !this.humans().some((p) => p.connected)) { this.dying = true; return; }
      if (s.phase === "lobby") for (const p of [...this.humans()]) if (!p.connected && now >= p.goneAt + T.lobbyGrace) this.remove(p.id, now);
      if (s.startAt && now >= s.startAt) {
        s.startAt = 0;
        if (this.humans().some((p) => p.connected)) this.start(now);
      }
      if (s.botAt && now >= s.botAt) { s.botAt = 0; await this.botAct(now); }
      if (s.deadline && now >= s.deadline) {
        const g = s.game;
        s.deadline = 0;
        if (s.phase === "role") this.startClues(now);
        else if (s.phase === "clue") this.addClue(g.turn, "…", now);
        else if (s.phase === "vote") this.resolveVote(now);
        else if (s.phase === "result") this.afterResult(now);
        else if (s.phase === "guess") this.makeGuess(null, now);
      }
    } finally {
      this.busy = false;
    }
  }

  // what a computer player is allowed to know: the Bluffr is never handed the secret
  botContext(id) {
    const g = this.s.game;
    return {
      me: id, topic: TOPICS[g.topic], isBluffr: id === g.bluffr, secret: id === g.bluffr ? null : g.secret,
      // the crew knows which word each earlier round was about; the Bluffr does not
      clues: g.clues.map((c) => ({ ...c, w: id === g.bluffr ? null : (g.words?.[c.cycle - 1] ?? g.secret) })), alive: [...g.alive], cycle: g.cycle, lastCycle: g.cycle >= MAX_CYCLES,
    };
  }

  async botAct(now) {
    const s = this.s, g = s.game, stamp = s.stamp;
    if (s.phase === "clue") {
      const id = g.turn;
      const text = await this.brain.clue(this.botContext(id));
      if (s.stamp === stamp) this.addClue(id, text, Math.max(now, Date.now()));
    } else if (s.phase === "vote") {
      const bot = this.alive().find((p) => p.bot && !(p.id in g.votes));
      if (!bot) return;
      const { target, line } = await this.brain.vote(this.botContext(bot.id), (id) => this.player(id)?.name);
      if (s.stamp !== stamp) return;
      if (line && Math.random() < 0.6) this.say(line, bot.id);
      this.vote(bot.id, target, now);
      if (this.alive().some((p) => p.bot && !(p.id in g.votes))) s.botAt = now + between(900, 3500);
    } else if (s.phase === "guess") {
      const i = await this.brain.guess(this.botContext(g.bluffr));
      if (s.stamp === stamp) this.makeGuess(i, now);
    }
  }

  // the room as one player is allowed to see it
  view(id, now) {
    const s = this.s, g = s.game;
    const open = s.phase === "reveal";
    const v = {
      code: s.code, kind: s.kind, phase: s.phase, you: id, hostId: s.kind === "quick" ? null : s.hostId, settings: s.settings,
      left: s.deadline ? Math.max(0, s.deadline - now) : 0,
      startsIn: s.startAt ? Math.max(0, s.startAt - now) : 0,
      players: s.players.map((p) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat ?? 0, bot: p.bot, connected: p.connected, left: !!p.left, score: p.score })),
      chat: s.chat,
    };
    if (!g) return v;
    const topic = TOPICS[g.topic];
    const playing = g.order.includes(id);
    const bluffr = id === g.bluffr;
    const caught = s.phase === "guess" || (s.phase === "result" && g.accused === g.bluffr);
    v.game = {
      topic: { name: topic.name, icon: topic.icon, words: topic.words.map((w) => w.word) },
      playing, isBluffr: bluffr,
      secret: open || (playing && !bluffr) ? g.secret : null,
      bluffr: open || caught ? g.bluffr : null,
      // the words of rounds that are over are no secret any more
      oldWords: (g.words || []).slice(0, open ? (g.words || []).length - 1 : g.cycle - 1),
      order: g.order, alive: g.alive, turn: g.turn, cycle: g.cycle, maxCycles: MAX_CYCLES, clues: g.clues,
      voted: Object.keys(g.votes), myVote: g.votes[id] ?? null,
      lastVote: ["result", "guess", "reveal"].includes(s.phase) ? g.lastVote : null,
      accused: g.accused, guess: g.guess, winner: g.winner, why: g.why, points: g.points,
    };
    return v;
  }
}
