// bluffr.party server: one Durable Object per game room, plus one that matches quick-play players.
import { DurableObject } from "cloudflare:workers";
import { Room, freshState, MAX_PLAYERS } from "../../shared/room.js";
import { makeBrain } from "../../shared/brain.js";

// Every domain the site runs on. To add one: put it in Cloudflare, add it here and its two routes in
// wrangler.jsonc (example.com/* and *.example.com/*). The stats board counts players for each domain.
const SITES = ["bluffr.party", "joinbluffr.com"];
const MAIN = SITES[0]; // where the pages are fetched from
const siteOf = (host) => SITES.find((s) => host === s || host.endsWith("." + s)) || "";
const isLocal = (host) => host === "localhost" || host === "127.0.0.1";
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const newCode = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => LETTERS[b % LETTERS.length]).join("");
const MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
// which site a request came from, by its Origin header ("" if it isn't one of ours)
function originSite(origin) {
  try { const u = new URL(origin); return isLocal(u.hostname) ? "localhost" : siteOf(u.hostname); } catch { return ""; }
}

// The Worker stands in front of the whole site on every domain and subdomain. The pages live on
// GitHub Pages; Cloudflare's proxy hides that origin, and every page gets security headers.
// On a subdomain the site stays at that address; if it's a live party's code (kgjvp.bluffr.party), the page joins it.
const SECURITY = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};
async function serveSite(req, url, env, site) {
  if (url.hostname === "www." + site) return Response.redirect(`https://${site}${url.pathname}${url.search}`, 301);
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
  // on the main domain this goes straight to the origin (GitHub Pages); from another domain it passes through here once more
  const res = await fetch(`https://${MAIN}${url.pathname}${url.search}`, { method: req.method, headers: { Accept: req.headers.get("Accept") || "*/*" }, redirect: "follow" });
  const page = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY)) page.headers.set(k, v);
  page.headers.delete("x-github-request-id");
  if (!(res.headers.get("Content-Type") || "").includes("text/html")) return page;
  page.headers.set("Cache-Control", "no-store");
  const sub = url.hostname === site ? "" : url.hostname.slice(0, -(site.length + 1)).split(".").pop().toUpperCase();
  let live = false;
  if (sub.length === 5 && [...sub].every((ch) => LETTERS.includes(ch))) live = await env.ROOM.get(env.ROOM.idFromName(sub)).isOpenParty().catch(() => false);
  if (!live) return page;
  return new HTMLRewriter().on("head", { element: (head) => head.append(`<meta name="bluffr-room" content="${sub}">`, { html: true }) }).transform(page);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const site = siteOf(url.hostname);
    if (site && url.hostname !== "api." + MAIN) return serveSite(req, url, env, site);
    const origin = req.headers.get("Origin") || "";
    if (url.pathname === "/") return new Response("bluffr server is up");
    if (!originSite(origin)) return new Response("forbidden", { status: 403 });
    const cors = { "Access-Control-Allow-Origin": origin, "Cache-Control": "no-store" };
    const lobby = env.LOBBY.get(env.LOBBY.idFromName("main"));
    if (url.pathname === "/quick") return Response.json({ code: await lobby.quick() }, { headers: cors });
    if (url.pathname === "/stats") return Response.json(await env.STATS.get(env.STATS.idFromName("main")).read(), { headers: cors });
    // party and solo codes are longer than they look guessable: 5 letters, and never listed anywhere
    if (url.pathname === "/new") return Response.json({ code: newCode(5) }, { headers: cors });
    if (url.pathname === "/ws") {
      const code = (url.searchParams.get("room") || "").toUpperCase();
      if (!/^[A-Z]{5,6}$/.test(code)) return new Response("bad room", { status: 400 });
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
    }
    return new Response("not found", { status: 404, headers: cors });
  },
};

// Keeps a list of public games that are still filling up. Quick-play codes have 6 letters.
export class Lobby extends DurableObject {
  async quick() {
    const now = Date.now();
    const open = (await this.ctx.storage.get("open")) || {};
    for (const [code, r] of Object.entries(open)) if (now - r.at > 120000) delete open[code];
    // fill the busiest waiting game first, so people end up together
    let code = Object.keys(open)
      .filter((c) => open[c].waiting && open[c].count < MAX_PLAYERS)
      .sort((a, b) => open[b].count - open[a].count)[0];
    if (!code) { code = newCode(6); open[code] = { count: 0, waiting: true, at: now }; }
    open[code].count++;
    open[code].at = now;
    await this.ctx.storage.put("open", open);
    return code;
  }

  async report(code, count, waiting) {
    const open = (await this.ctx.storage.get("open")) || {};
    if (count === 0) delete open[code];
    else open[code] = { count, waiting, at: Date.now() };
    await this.ctx.storage.put("open", open);
  }
}

// Counts for the stats board: who has played (by a hash of their browser's token, never the token itself),
// games started, and who is connected right now. Days run on Texas time.
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" });
const dayOf = (t) => DAY.format(t);
export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS seen (id TEXT PRIMARY KEY, day TEXT);
      CREATE TABLE IF NOT EXISTS seen_day (id TEXT, day TEXT, PRIMARY KEY (id, day));
      CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, players INTEGER DEFAULT 0, games INTEGER DEFAULT 0, peak INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS online (code TEXT PRIMARY KEY, n INTEGER, at INTEGER);
      CREATE TABLE IF NOT EXISTS site_seen (site TEXT, id TEXT, PRIMARY KEY (site, id));
      CREATE TABLE IF NOT EXISTS site_day (site TEXT, id TEXT, day TEXT, PRIMARY KEY (site, id, day));`);
  }
  bump(day, col, by = 1) {
    this.sql.exec(`INSERT INTO days (day, ${col}) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET ${col} = ${col} + ?`, day, by, by);
  }
  player(id, site = "") {
    const day = dayOf(Date.now());
    this.sql.exec("INSERT OR IGNORE INTO seen (id, day) VALUES (?, ?)", id, day);
    if (this.sql.exec("INSERT OR IGNORE INTO seen_day (id, day) VALUES (?, ?)", id, day).rowsWritten) this.bump(day, "players");
    // the same person can count once for each domain they play on
    if (site && site !== "localhost") { this.sql.exec("INSERT OR IGNORE INTO site_seen (site, id) VALUES (?, ?)", site, id); this.sql.exec("INSERT OR IGNORE INTO site_day (site, id, day) VALUES (?, ?, ?)", site, id, day); }
  }
  game() {
    const day = dayOf(Date.now());
    this.bump(day, "games");
  }
  room(code, n) {
    if (n > 0) this.sql.exec("INSERT OR REPLACE INTO online (code, n, at) VALUES (?, ?, ?)", code, n, Date.now());
    else this.sql.exec("DELETE FROM online WHERE code = ?", code);
    const now = this.count();
    const day = dayOf(Date.now());
    this.sql.exec("INSERT INTO days (day, peak) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET peak = MAX(peak, ?)", day, now.people, now.people);
  }
  count() {
    // a room that hasn't said anything for 3 hours is taken as gone
    const cut = Date.now() - 3 * 3600e3;
    this.sql.exec("DELETE FROM online WHERE at < ?", cut);
    const { people, rooms } = this.sql.exec("SELECT COALESCE(SUM(n), 0) AS people, COUNT(*) AS rooms FROM online").one();
    return { people, rooms };
  }
  read() {
    const now = Date.now(), today = dayOf(now);
    const days = [];
    for (let k = 13; k >= 0; k--) {
      const day = dayOf(now - k * 864e5);
      const row = this.sql.exec("SELECT players, games, peak FROM days WHERE day = ?", day).toArray()[0] || { players: 0, games: 0, peak: 0 };
      days.push({ day, ...row });
    }
    const all = this.sql.exec("SELECT COUNT(*) AS n FROM seen").one().n;
    const games = this.sql.exec("SELECT COALESCE(SUM(games), 0) AS n FROM days").one().n;
    const first = this.sql.exec("SELECT MIN(day) AS d FROM days").one().d;
    // old per-day lists aren't needed once the day's count is saved
    this.sql.exec("DELETE FROM seen_day WHERE day < ?", dayOf(now - 40 * 864e5));
    this.sql.exec("DELETE FROM site_day WHERE day < ?", dayOf(now - 40 * 864e5));
    const sites = this.sql.exec(`SELECT site, COUNT(*) AS total, (SELECT COUNT(*) FROM site_day d WHERE d.site = s.site AND d.day = ?) AS today,
      (SELECT COUNT(DISTINCT id) FROM site_day d WHERE d.site = s.site AND d.day >= ?) AS week FROM site_seen s GROUP BY site ORDER BY total DESC`, today, dayOf(now - 6 * 864e5)).toArray();
    return { online: this.count(), today: days.find((d) => d.day === today), days, total: { players: all, games }, since: first, sites };
  }
}

async function tokenId(token) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bluffr:" + token)));
  return Array.from(h.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    this.reported = "";
    // keep-alive pings are answered without waking the room
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    const ai = env.AI && (async (prompt) => (await env.AI.run(MODEL, { messages: [{ role: "user", content: prompt }], max_tokens: 80, temperature: 0.2 })).response);
    this.brain = makeBrain(ai || null);
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("state");
      if (saved) this.room = new Room(saved, this.brain);
    });
  }

  // is this a party with people in it (for code.bluffr.party links)
  isOpenParty() {
    return !!this.room && this.room.s.kind === "party" && this.room.s.players.length > 0;
  }

  async fetch(req) {
    const code = new URL(req.url).searchParams.get("room").toUpperCase();
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, id: null, site: originSite(req.headers.get("Origin") || "") });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 600) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const att = ws.deserializeAttachment();
    const now = Date.now();
    if (m.t === "ping") return ws.send('{"t":"pong"}');
    if (m.t === "join") {
      if (att.id || typeof m.token !== "string" || m.token.length < 8 || m.token.length > 64) return;
      if (!this.room) {
        const kind = att.code.length === 6 ? "quick" : m.create === "solo" ? "solo" : m.create === "party" ? "party" : null;
        if (!kind) return this.refuse(ws, "No party with that code.");
        this.room = new Room(freshState(att.code, kind, now), this.brain);
      }
      const look = m.look && typeof m.look === "object" ? { c: m.look.c, h: m.look.h } : {};
      const res = this.room.join(m.token, m.name, now, look);
      if (res.error) return this.refuse(ws, res.error);
      // the same player opening a second tab takes over from the first
      for (const other of this.ctx.getWebSockets()) {
        if (other !== ws && other.deserializeAttachment()?.id === res.id) { other.serializeAttachment({ code: att.code, id: null }); this.refuse(other, "You joined from another tab."); }
      }
      ws.serializeAttachment({ code: att.code, id: res.id, site: att.site });
      await this.stats().player(await tokenId(m.token), att.site || "").catch(() => {});
      return this.after();
    }
    if (!att.id || !this.room) return;
    const error = this.room.handle(att.id, m, now);
    if (error) ws.send(JSON.stringify({ t: "error", text: error }));
    if (m.t === "leave" || m.t === "kick") this.dropMissing();
    return this.after();
  }

  refuse(ws, text) {
    try { ws.send(JSON.stringify({ t: "gone", text })); ws.close(1000, "refused"); } catch {}
  }

  dropMissing() {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (att?.id && (!this.room.player(att.id) || this.room.player(att.id).left)) { ws.serializeAttachment({ code: att.code, id: null }); this.refuse(ws, "You left the game."); }
    }
  }

  async webSocketClose(ws) { return this.lost(ws); }
  async webSocketError(ws) { return this.lost(ws); }

  async lost(ws) {
    const id = ws.deserializeAttachment()?.id;
    try { ws.close(); } catch {}
    if (!id || !this.room) return;
    this.room.disconnect(id, Date.now());
    return this.after();
  }

  async alarm() {
    if (!this.room) return;
    await this.room.tick(Date.now());
    return this.after();
  }

  // after anything happens: tell everyone, save, and set the next wake-up
  async after() {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    if (room.dead) {
      this.room = null;
      await this.tellStats(room.s.code, 0);
      await this.tellLobby(room.s.code, 0, false, room.s.kind);
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }
    for (const ws of this.ctx.getWebSockets()) {
      const id = ws.deserializeAttachment()?.id;
      if (id) { try { ws.send(JSON.stringify({ t: "state", state: room.view(id, now) })); } catch {} }
    }
    await this.ctx.storage.put("state", room.s);
    const next = room.nextWake();
    // while a computer player is still thinking, that tick sets the alarm when it finishes
    if (next && !room.busy) await this.ctx.storage.setAlarm(Math.max(next, now + 50));
    const people = room.humans().filter((p) => p.connected).length;
    // each new game is counted once: the room remembers how many it has already told about
    if ((room.s.played || 0) > (room.s.told || 0)) {
      room.s.told = room.s.played;
      await this.ctx.storage.put("state", room.s);
      await this.stats().game().catch(() => {});
    }
    await this.tellStats(room.s.code, people);
    await this.tellLobby(room.s.code, people, !room.inPlay(), room.s.kind);
  }

  stats() { return this.env.STATS.get(this.env.STATS.idFromName("main")); }

  async tellStats(code, people) {
    // say when the number changes, and at least every half hour so the board knows the room is still there
    if (people === this.online && Date.now() - (this.onlineAt || 0) < 30 * 60e3) return;
    this.online = people; this.onlineAt = Date.now();
    await this.stats().room(code, people).catch(() => {});
  }

  async tellLobby(code, count, waiting, kind) {
    if (kind !== "quick") return;
    const key = `${count}:${waiting}`;
    if (key === this.reported) return;
    this.reported = key;
    await this.env.LOBBY.get(this.env.LOBBY.idFromName("main")).report(code, count, waiting);
  }
}
