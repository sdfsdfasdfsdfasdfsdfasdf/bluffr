// 8-bit characters for the "bit" theme: little sprites on a 26×29 pixel grid.
// Every part is filled in first; then each sprite gets a 1-pixel dark outline round its edge, the classic sprite look.
// The player's colour sets the head; the body is a darker shade of it.

import { COLORS } from "./shared/room.js";

const W = 26, H = 29;
const PAL = {
  o: "#120a1e", k: "#120a1e", w: "#ffffff", p: "#ff48b0", r: "#ff3b4e", y: "#ffe14d", Y: "#d9a520",
  b: "#8fd8ff", B: "#2b2238", n: "#b0743a", N: "#6b3f19", u: "#6b3fd1", U: "#9d7ad2", W: "#f4f0ff", g: "#9aa0b5", s: "rgba(0,0,0,.35)",
};

function hex6(c) {
  const h = String(c || "#888").replace("#", "");
  return "#" + (h.length === 3 ? [...h].map((x) => x + x).join("") : h.slice(0, 6));
}
function mix(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  return "#" + [16, 8, 0].map((s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0")).join("");
}

class Grid {
  constructor() { this.m = new Map(); }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < W && y < H) this.m.set(y * W + x, c); }
  get(x, y) { return this.m.get(y * W + x); }
  has(x, y) { return this.m.has(y * W + x); }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // the same rectangle on both sides of the sprite
  rect2(x, y, w, h, c) { this.rect(x, y, w, h, c); this.rect(W - x - w, y, w, h, c); }
  pts(list, c) { for (const [x, y] of list) this.set(x, y, c); }
  pts2(list, c) { for (const [x, y] of list) { this.set(x, y, c); this.set(W - 1 - x, y, c); } }
  // a dark edge round everything drawn so far (or round this layer, leaving what's already drawn under it alone)
  outline(under) {
    const add = [];
    for (const key of this.m.keys()) {
      const x = key % W, y = (key - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || this.has(nx, ny) || (under && under.has(nx, ny))) continue;
        add.push([nx, ny]);
      }
    }
    for (const [x, y] of add) this.set(x, y, "o");
    return this;
  }
  svg(pal) {
    let s = "";
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      const c = this.get(x, y);
      if (!c) { x++; continue; }
      let e = x + 1;
      while (e < W && this.get(e, y) === c) e++;
      s += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${pal[c]}"/>`;
      x = e;
    }
    return s;
  }
}

/* ---------- four kinds of character; the head runs from row 8 to row 19, each number is half its width ---------- */
const KINDS = [
  { name: "kid", head: [3, 5, 6, 6, 7, 7, 7, 7, 7, 7, 6, 5], extra: (g) => g.pts([[13, 7], [14, 6], [14, 5], [15, 5]], "d") },
  { name: "cat", head: [4, 6, 6, 7, 7, 7, 7, 7, 7, 7, 6, 5], extra: (g) => { g.pts2([[9, 7], [8, 7], [7, 7], [7, 6], [8, 6], [7, 5]], "c"); g.pts2([[8, 7]], "p"); } },
  { name: "bot", head: [6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 6], extra: (g) => { g.rect(12, 5, 2, 3, "g"); g.rect(11, 3, 4, 2, "r"); g.rect2(5, 12, 1, 3, "g"); } },
  { name: "bean", head: [2, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 5], extra: (g) => g.pts([[11, 7], [10, 6], [11, 6], [12, 7]], "d") },
];
export const KIND_NAMES = KINDS.map((k) => k.name);

/* ---------- hats, drawn before the outline so they get one too ---------- */
function hatOn(g, h) {
  switch (h) {
    case 2: g.rect(7, 7, 12, 1, "B"); g.rect(9, 1, 8, 6, "B"); g.rect(9, 5, 8, 1, "p"); g.rect(10, 2, 1, 2, "g"); break; // top hat
    case 3: g.rect(14, 5, 2, 3, "p"); g.rect(18, 5, 2, 3, "p"); g.rect(16, 6, 2, 1, "r"); break; // bow
    case 5: g.rect(8, 6, 10, 2, "y"); g.rect(8, 7, 10, 1, "Y"); g.pts([8, 9, 11, 12, 13, 14, 16, 17].map((x) => [x, 5]), "y"); g.pts([[8, 4], [12, 4], [13, 4], [17, 4]], "y"); g.rect(12, 6, 2, 1, "r"); break; // crown
    case 6: g.rect(7, 8, 12, 2, "U"); g.rect(8, 6, 10, 2, "u"); g.rect(9, 5, 8, 1, "u"); g.rect(11, 4, 4, 1, "u"); g.rect(12, 2, 2, 2, "W"); break; // beanie
    case 7: g.rect(9, 5, 8, 1, "B"); g.pts2([[8, 6], [7, 7], [7, 8], [7, 9]], "B"); g.rect2(5, 10, 3, 5, "r"); g.rect2(5, 11, 1, 3, "B"); break; // headphones
    case 9: g.rect(9, 7, 8, 1, "y"); g.rect(10, 5, 6, 2, "y"); g.rect(11, 3, 4, 2, "y"); g.rect(12, 1, 2, 2, "y"); g.rect(10, 6, 6, 1, "p"); g.rect(11, 3, 4, 1, "p"); g.rect(12, 0, 2, 1, "p"); break; // party hat
    case 10: // detective's deerstalker, checked, with a peak at each end
      g.rect(8, 5, 10, 3, "n"); g.rect(10, 4, 6, 1, "n"); g.rect2(4, 7, 4, 2, "n");
      for (let y = 5; y < 8; y++) for (let x = 8; x < 18; x++) if ((x + y) % 2 === 0) g.set(x, y, "N");
      g.rect(12, 3, 2, 1, "N"); break;
    case 11: // wizard, tip flopping over
      g.rect(6, 7, 14, 1, "u"); g.rect(9, 5, 8, 2, "u"); g.rect(10, 3, 6, 2, "u"); g.rect(11, 2, 4, 1, "u"); g.rect(13, 1, 3, 1, "u"); g.rect(15, 0, 3, 1, "u");
      g.rect(9, 6, 8, 1, "U"); g.pts([[11, 5], [14, 3], [12, 4]], "y"); break;
    case 12: // cowboy
      g.rect(5, 7, 16, 1, "n"); g.pts2([[4, 6], [4, 5]], "n"); g.rect(9, 4, 8, 3, "n"); g.pts([[9, 3], [10, 3], [11, 3], [14, 3], [15, 3], [16, 3]], "n"); g.rect(9, 6, 8, 1, "N"); break;
    case 13: // pirate bandana, knotted at the side
      g.rect(9, 7, 8, 1, "r"); g.rect(8, 8, 10, 1, "r"); g.rect(7, 9, 12, 1, "r"); g.pts([[10, 8], [14, 8], [12, 9], [16, 9], [13, 7]], "W");
      g.rect(4, 9, 3, 2, "r"); g.pts([[3, 11], [4, 12]], "r"); break;
    case 14: g.pts2([[9, 7], [10, 7], [8, 6], [9, 6], [7, 5], [8, 5], [7, 4]], "r"); break; // devil horns
    case 15: g.rect(10, 1, 6, 1, "y"); g.pts2([[8, 2], [9, 2]], "y"); g.rect(10, 3, 6, 1, "y"); break; // halo
  }
}
// things worn on the face: under the eyes (a mask) or over them (specs, a mustache, an eye patch)
function faceUnder(g, h) {
  if (h === 1) { g.rect(8, 11, 10, 1, "p"); g.rect(7, 12, 12, 2, "p"); g.rect2(8, 14, 4, 1, "p"); g.pts2([[7, 11], [6, 11]], "p"); }
}
function faceOver(g, h) {
  if (h === 4) { for (const x0 of [8, 14]) { g.rect(x0, 11, 4, 1, "B"); g.rect(x0, 14, 4, 1, "B"); g.rect(x0, 12, 1, 2, "B"); g.rect(x0 + 3, 12, 1, 2, "B"); } g.rect(12, 12, 2, 1, "B"); }
  if (h === 8) { g.rect(9, 15, 8, 1, "N"); g.pts2([[8, 16], [9, 16]], "N"); }
  if (h === 13) { g.rect(14, 11, 4, 3, "B"); g.pts([[13, 11], [12, 10], [11, 10]], "B"); }
}

/* ---------- faces ---------- */
function face(g, mood, hat) {
  const k = (list, c = "k") => g.pts(list, c);
  switch (mood) {
    case "grin": k([[9, 13], [10, 12], [11, 13], [14, 13], [15, 12], [16, 13]]); k([[10, 15], [11, 15], [12, 15], [13, 15], [14, 15], [15, 15], [11, 16], [14, 16], [12, 17], [13, 17]]); k([[12, 16], [13, 16]], "p"); break;
    case "sly": k([[9, 12], [10, 12], [11, 12], [10, 13], [11, 13], [14, 12], [15, 12], [16, 12], [14, 13], [15, 13]]); k([[11, 16], [12, 16], [13, 16], [14, 15]]); break;
    case "sad": k([[10, 12], [10, 13], [15, 12], [15, 13], [9, 11], [16, 11]]); k([[12, 15], [13, 15], [11, 16], [14, 16]]); break;
    case "shock": k([[9, 12], [10, 12], [9, 13], [10, 13], [15, 12], [16, 12], [15, 13], [16, 13]]); k([[9, 12], [15, 12]], "w"); k([[12, 15], [13, 15], [11, 16], [14, 16], [12, 17], [13, 17]]); k([[12, 16], [13, 16]], "p"); break;
    case "think": k([[11, 11], [11, 12], [16, 11], [16, 12]]); k([[11, 16], [12, 16], [13, 15], [14, 15]]); break;
    default: k([[10, 12], [10, 13], [15, 12], [15, 13]]); if (hat !== 8) k([[10, 15], [15, 15], [11, 16], [12, 16], [13, 16], [14, 16]]);
  }
  g.pts2([[8, 15]], "p");
}

/* ---------- arms: each is a run of pixels from the shoulder and a 2×2 hand; `mirror` copies it to the other side ---------- */
const REST = { cells: [[8, 20], [7, 21], [7, 22]], hand: [6, 23], mirror: true };
const POSES = {
  rest: [REST],
  wave: [{ ...REST, mirror: false },
    { cells: [[17, 20], [18, 19], [19, 18], [20, 17], [21, 16], [21, 15], [21, 14], [21, 13], [21, 12]], hand: [21, 10], frame: 1 },
    { cells: [[17, 20], [18, 19], [19, 18], [20, 17], [21, 16], [22, 15], [22, 14], [23, 13], [23, 12]], hand: [23, 10], frame: 2 }],
  point: [{ ...REST, mirror: false }, { cells: [[17, 20], [18, 20], [19, 20], [20, 20], [21, 20]], hand: [22, 19], finger: [24, 19] }],
  shrug: [{ cells: [[8, 20], [7, 20], [6, 19], [5, 18]], hand: [3, 16], mirror: true }],
  up: [{ cells: [[8, 20], [7, 19], [6, 18], [5, 17], [4, 16], [4, 15], [4, 14], [4, 13], [4, 12], [4, 11]], hand: [3, 9], mirror: true }],
  cheer: [{ cells: [[8, 20], [7, 19], [6, 18], [5, 17], [4, 16], [4, 15], [4, 14], [4, 13], [4, 12], [4, 11]], hand: [3, 9], mirror: true, frame: 1 },
    { cells: [[8, 20], [7, 19], [6, 18], [5, 17], [4, 16], [3, 15], [3, 14], [2, 13], [2, 12], [2, 11]], hand: [1, 9], mirror: true, frame: 2 }],
  chin: [{ ...REST, mirror: false }, { cells: [[17, 20], [18, 21], [17, 19]], hand: [15, 17], front: true }],
};
function arm(g, a) {
  const sides = a.mirror ? [false, true] : [false];
  for (const m of sides) {
    const X = (x, w = 1) => (m ? W - x - w : x);
    for (const [x, y] of a.cells) g.set(X(x), y, "d");
    g.rect(X(a.hand[0], 2), a.hand[1], 2, 2, "c");
    if (a.finger) g.set(X(a.finger[0]), a.finger[1], "c");
  }
}

export function pixelAvatar(color, hat = 0, mood = "happy", seed = 0, { pose = null, tell = [] } = {}) {
  const C = hex6(color);
  const pal = { ...PAL, c: C, d: mix(C, "#120a1e", 0.38), l: mix(C, "#ffffff", 0.5) };
  // the 8 colours take turns: kid, cat, bot, bean, kid, cat...
  const at = COLORS.indexOf(color), kind = KINDS[((at >= 0 ? at : [...String(color)].reduce((a, ch) => a + ch.charCodeAt(0), 0)) + seed) % KINDS.length];
  const arms = POSES[pose] || POSES.rest;
  const g = new Grid();

  // shoes, body, head
  g.rect2(8, 25, 4, 1, "B"); g.rect2(7, 26, 5, 1, "B"); g.rect2(8, 25, 1, 1, "g");
  [4, 4, 5, 5, 5].forEach((h, i) => { g.rect(13 - h, 20 + i, 2 * h, 1, "d"); g.set(13 - h, 20 + i, "c"); });
  kind.head.forEach((h, i) => {
    g.rect(13 - h, 8 + i, 2 * h, 1, "c");
    if (i >= 1 && i <= 3) g.set(14 - h, 8 + i, "l");
    if (i >= 5) g.set(12 + h, 8 + i, "d");
  });
  kind.extra(g);
  hatOn(g, hat);
  for (const a of arms) if (!a.frame && !a.front) arm(g, a);
  g.outline();

  // the face and anything worn on it
  faceUnder(g, hat);
  face(g, mood, hat);
  faceOver(g, hat);
  if (tell.includes("blush")) g.rect2(7, 15, 2, 1, "p");
  if (tell.includes("nose")) { g.rect(12, 14, 12, 1, "l"); g.rect(20, 13, 4, 1, "o"); g.rect(20, 15, 4, 1, "o"); g.set(24, 14, "o"); g.set(23, 14, "p"); }

  // an arm drawn across the face (a hand on the chin) gets its own edge
  for (const a of arms) if (a.front) {
    const f = new Grid();
    arm(f, a);
    const ring = new Grid();
    for (const key of f.m.keys()) ring.m.set(key, f.m.get(key));
    ring.outline();
    for (const [key, c] of ring.m) g.m.set(key, c);
  }

  // moving parts: arm frames that take turns, sweat, sparkles
  let anim = "";
  for (const n of [1, 2]) {
    const parts = arms.filter((a) => a.frame === n);
    if (!parts.length) continue;
    const f = new Grid();
    for (const a of parts) arm(f, a);
    anim += `<g class="pf${n}">${f.outline(g).svg(pal)}</g>`;
  }
  if (tell.includes("sweat")) {
    const s = new Grid();
    s.pts([[21, 8], [20, 9], [21, 9], [22, 9], [20, 10], [21, 10], [22, 10], [21, 11], [3, 11], [2, 12], [3, 12]], "b");
    s.pts([[20, 9]], "w");
    anim += `<g class="psweat">${s.svg(pal)}</g>`;
  }
  if (tell.includes("sparkle")) {
    const star = (s, x, y) => { s.pts([[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]], "y"); s.set(x, y, "W"); };
    const a = new Grid(), b = new Grid();
    star(a, 3, 4); star(a, 23, 22); star(b, 22, 2); star(b, 2, 20);
    anim += `<g class="pspark">${a.svg(pal)}</g><g class="pspark late">${b.svg(pal)}</g>`;
  }

  const shadow = `<rect x="6" y="27.6" width="14" height="1.4" fill="${PAL.s}"/>`;
  return `<svg class="blob pix ${pose ? "px-" + pose : ""}" viewBox="0 -1 26 30" shape-rendering="crispEdges" aria-hidden="true"><g class="body">${shadow}${g.svg(pal)}${anim}</g></svg>`;
}
