// Pixel-art backdrops for the 8-bit look. Each scene draws its still parts once into a back layer,
// then paints the moving bits about 12 times a second. All of them stay dim so the menus read easily.
//   lounge:     a late-night card room: a poker lamp over a green table, rain on the window, a neon mask
//   carnival:   a fair at night: a turning Ferris wheel, striped tents, string lights, fireworks
//   ballroom:   a masquerade: tall moonlit windows, a chandelier, masked couples dancing on a chequered floor

const P = 4; // screen pixels per art pixel
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const SCENES = [
  { id: "lounge", name: "Card room" },
  { id: "carnival", name: "Carnival" },
  { id: "ballroom", name: "Ballroom" },
];

// the same random numbers every time, so a scene looks the same after a resize
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// a steady random number for a pair of whole numbers
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// little bitmaps: one character per pixel, "." is see-through
const MASK_ART = ["..XXXX...XXXX..", ".XXXXXX.XXXXXX.", "XXX..XXXXX..XXX", "XX....XXX....XX", "XXX..XX.XX..XXX", ".XXXXX...XXXXX.", "..XXX.....XXX.."];
const SMALL_MASK = ["XXX.XXX", "X.XXX.X", ".XX.XX."];
// a dancing pair: a man in a top hat and a woman in a gown, both masked
const COUPLE = [
  "..HHH.........", "..HHH....hh...", ".HHHHH..hhhh..", "..KMK...hMMh..", "..KKK....KK...",
  ".SSSSS..GGGG..", "SSSSSSKKGGGGG.", "S.SSS...GGGG..", "..SSS...GGGG..", "..SSS..GGGGGG.",
  "..SSS..GGGGGG.", "..S.S.GGGGGGGg", "..S.S.GGGGGGgg", "..S.S.GGGGGggg", ".SS.SSGGGGgggg",
];
const FONT = {
  N: ["X.X", "XXX", "XXX", "XXX", "X.X"], O: ["XXX", "X.X", "X.X", "X.X", "XXX"], P: ["XXX", "X.X", "XXX", "X..", "X.."],
  E: ["XXX", "X..", "XX.", "X..", "XXX"], K: ["X.X", "X.X", "XX.", "X.X", "X.X"], I: ["XXX", ".X.", ".X.", ".X.", "XXX"],
  G: ["XXX", "X..", "X.X", "X.X", "XXX"], " ": ["...", "...", "...", "...", "..."],
};

export function startScene(box, name) {
  if (!box) return;
  const gen = (box._gen = (box._gen || 0) + 1);
  box.replaceChildren();
  const scene = DRAW[name] || DRAW.lounge;
  const cv = document.createElement("canvas");
  box.append(cv);
  const back = document.createElement("canvas");
  const main = cv.getContext("2d");
  const d = { x: main, W: 0, H: 0 };
  d.r = (a, b, w, h, col, alpha = 1) => { d.x.globalAlpha = alpha; d.x.fillStyle = col; d.x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); d.x.globalAlpha = 1; };
  // a filled pixel circle
  d.disc = (cx, cy, rad, col, alpha = 1) => { for (let dy = -rad; dy <= rad; dy++) { const h = Math.floor(Math.sqrt(rad * rad - dy * dy)); d.r(cx - h, cy + dy, h * 2 + 1, 1, col, alpha); } };
  // a bitmap; `cols` maps each letter to a colour, `s` is how many art pixels each cell takes
  d.art = (rows, x, y, cols, s = 1, alpha = 1) => { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = cols[row[i]]; if (c) d.r(x + i * s, y + j * s, s, s, c, alpha); } }); };
  // a line one art pixel wide
  d.line = (x0, y0, x1, y1, col, alpha = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) d.r(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, 1, 1, col, alpha); };
  // a sky in bands of colour, dithered where the bands meet
  d.bands = (cols, y0, y1) => {
    const n = cols.length, span = y1 - y0;
    for (let b = 0; b < n; b++) {
      const a = y0 + Math.floor((b / n) * span), z = y0 + Math.floor(((b + 1) / n) * span);
      d.r(0, a, d.W, z - a, cols[b]);
      if (b) for (let i = 0; i < d.W; i += 2) d.r(i + (a % 2), a, 1, 1, cols[b - 1]);
    }
  };
  d.text = (str, x, y, col, alpha = 1) => { for (const ch of str) { d.art(FONT[ch] || FONT[" "], x, y, { X: col }, 1, alpha); x += 4; } };

  // where the N of the neon sign is on screen, if this scene has one
  box.hot = () => d.hot && d.hot.map((v) => v * P);
  function size() {
    if (box._gen !== gen) return removeEventListener("resize", size);
    d.W = Math.ceil(innerWidth / P); d.H = Math.ceil(innerHeight / P);
    for (const c of [cv, back]) { c.width = d.W; c.height = d.H; }
    cv.style.width = d.W * P + "px"; cv.style.height = d.H * P + "px";
    d.hot = null;
    d.x = back.getContext("2d");
    scene.back(d);
    d.x = main;
    paint(performance.now());
  }
  function paint(now) {
    d.x.drawImage(back, 0, 0);
    scene.paint(d, still ? 0 : now);
  }
  size();
  addEventListener("resize", size);
  let last = 0;
  const loop = (now) => { if (box._gen !== gen) return; requestAnimationFrame(loop); if (now - last < 80) return; last = now; paint(now); };
  if (!still) requestAnimationFrame(loop);
}

const DRAW = {
  /* ---------- a late-night card room ---------- */
  lounge: {
    back(d) {
      const { W, H, r } = d, R = rng(3);
      const wain = Math.round(H * 0.7), floorY = H - Math.max(8, Math.round(H * 0.05));
      // striped wallpaper with little diamonds, like the back of a deck of cards
      r(0, 0, W, wain, "#22152d");
      for (let i = 0; i < W; i += 14) r(i, 0, 7, wain, "#271a37");
      for (let j = 14, row = 0; j < wain - 6; j += 14, row++) for (let i = (row % 2) * 7 + 2; i < W; i += 14) { r(i + 1, j, 1, 1, "#34244b"); r(i, j + 1, 3, 1, "#34244b"); r(i + 1, j + 2, 1, 1, "#34244b"); }
      r(0, Math.round(H * 0.07), W, 2, "#382645"); r(0, Math.round(H * 0.07) + 2, W, 1, "#160d1d");
      // wood panelling, then a dark floor
      r(0, wain, W, floorY - wain, "#2d1a24"); r(0, wain, W, 2, "#5b3a3a"); r(0, wain + 2, W, 1, "#170c12");
      for (let i = 3; i < W; i += 24) { r(i, wain + 6, 18, floorY - wain - 10, "#26151e"); r(i, wain + 6, 18, 1, "#170c12"); r(i, floorY - 5, 18, 1, "#3e2530"); }
      r(0, floorY, W, H - floorY, "#1a0f15"); r(0, floorY, W, 1, "#3a222c");
      for (let j = floorY + 3; j < H; j += 3) for (let i = (j % 6) * 4; i < W; i += 22) r(i, j, 1, 2, "#120a0f");

      // the window, with a rainy city outside
      const wx = Math.round(W * 0.06), wy = Math.round(H * 0.15), ww = Math.max(24, Math.round(W * 0.13)), wh = Math.round(H * 0.36);
      r(wx - 3, wy - 3, ww + 6, wh + 6, "#4a2c2e");
      for (let j = 0; j < wh; j++) r(wx, wy + j, ww, 1, mix("#0e1130", "#3a1d4e", j / wh));
      for (let i = 0; i < 14; i++) r(wx + R() * ww, wy + R() * wh * 0.5, 1, 1, "#e6ecff", 0.4);
      for (let i = 0; i < ww; i += 3 + Math.floor(R() * 5)) {
        const h = 5 + Math.floor(R() * wh * 0.4), bw = 3 + Math.floor(R() * 3);
        r(wx + i, wy + wh - h, bw, h, R() < 0.5 ? "#0b0c22" : "#120f2a");
        for (let k = 2; k < h - 1; k += 3) if (R() < 0.35) r(wx + i + 1, wy + wh - h + k, 1, 1, R() < 0.3 ? "#ff6fbf" : "#ffd98a", 0.75);
      }
      r(wx, wy + wh - 3, ww, 3, "#ff4fa3", 0.12);
      r(wx + Math.floor(ww / 2) - 1, wy, 2, wh, "#4a2c2e"); r(wx, wy + Math.floor(wh * 0.45), ww, 2, "#4a2c2e");
      r(wx - 5, wy + wh + 3, ww + 10, 3, "#5b3a3a");
      d.win = [wx, wy, ww, wh];
      d.drops = Array.from({ length: 30 }, () => ({ x: R(), y: R(), s: 0.005 + R() * 0.004 }));

      // a portrait of somebody in a mask, on wide screens
      if (W >= 300) {
        const fx = wx + ww + Math.round(W * 0.07), fy = Math.round(H * 0.2), fw = 20, fh = 25;
        r(fx - 2, fy - 2, fw + 4, fh + 4, "#9a7a3a"); r(fx - 1, fy - 1, fw + 2, fh + 2, "#5e4620"); r(fx, fy, fw, fh, "#1d2440");
        r(fx + 4, fy + 17, 12, 8, "#3a2a5a");
        d.disc(fx + 10, fy + 11, 6, "#7a5ab0");
        d.art(SMALL_MASK, fx + 7, fy + 9, { X: "#ff4fa3" });
        r(fx + 7, fy + 4, 7, 2, "#141019"); r(fx + 8, fy + 1, 5, 3, "#141019");
      }

      // the poker lamp, hanging over the table
      const cx = Math.round(W / 2), ly = Math.round(H * 0.17);
      r(cx, 0, 1, ly, "#0f0a12");
      for (let k = 0; k < 7; k++) { const half = 5 + k * 1.6; r(cx - half, ly + k, half * 2 + 1, 1, k < 2 ? "#3c9a70" : k < 6 ? "#1f6a4a" : "#c9a24a"); }
      d.lamp = [cx, ly + 7];

      // the card table: a green felt oval with a wooden rim
      const rx = Math.round(Math.min(W * 0.47, H * 1.2)), ry = Math.max(14, Math.round(H * 0.2)), ty0 = H + Math.round(H * 0.03);
      for (let y = ty0 - ry; y < H; y++) {
        const t = (y - ty0) / ry, h = Math.floor(rx * Math.sqrt(Math.max(0, 1 - t * t)));
        r(cx - h, y, h * 2 + 1, 1, "#4a2a1e");
        const ti = (y - ty0) / (ry - 3), hi = Math.floor((rx - 5) * Math.sqrt(Math.max(0, 1 - ti * ti)));
        if (y > ty0 - ry + 2) r(cx - hi, y, hi * 2 + 1, 1, mix("#185a3e", "#1f7350", Math.min(1, (y - (ty0 - ry)) / (ry * 0.6))));
      }
      const top = ty0 - ry;
      r(cx - rx * 0.6, top, rx * 1.2, 1, "#7a4a30");
      // a ring printed on the felt
      for (let a = 0; a < Math.PI * 2; a += 0.02) { const x = cx + Math.cos(a) * rx * 0.62, y = ty0 + Math.sin(a) * ry * 0.62; if (y > top + 3) r(x, y, 1, 1, "#2a8a60", 0.6); }
      // a fan of cards, chips, a face-down deck and a mask left on the felt
      const card = (x, y, suit) => { r(x, y, 6, 8, "#b7a8cc"); r(x + 1, y, 4, 8, "#f1ebf8"); r(x, y + 1, 6, 6, "#f1ebf8"); r(x + 2, y + 3, 2, 2, suit); };
      const fanX = cx - Math.round(rx * 0.42);
      card(fanX, top + 6, "#d23a5a"); card(fanX + 4, top + 5, "#1a1424"); card(fanX + 8, top + 6, "#d23a5a");
      r(cx - 4, top + 5, 7, 9, "#3a2a6a"); r(cx - 3, top + 4, 7, 9, "#5a3fa0"); for (let j = 0; j < 7; j += 2) r(cx - 2 + (j % 4) / 2, top + 5 + j, 5, 1, "#7a5fc8");
      const chips = (x, n, a, b) => { for (let k = 0; k < n; k++) { r(x, top + 14 - k * 2, 6, 2, k % 2 ? a : b); r(x + 1, top + 14 - k * 2, 1, 1, "#ffffff", 0.35); } };
      const chipX = cx + Math.round(rx * 0.3);
      chips(chipX, 5, "#ff4fa3", "#c23a7e"); chips(chipX + 7, 3, "#3a86ff", "#2a5fc0"); chips(chipX + 3, 7, "#ffd23f", "#c9a020");
      d.art(SMALL_MASK, cx + Math.round(rx * 0.12), top + 11, { X: "#ff4fa3" });
      d.tableTop = top; d.rx = rx;

      // a neon mask on the right wall, with a sign under it on wide screens
      const big = W >= 150 ? 2 : 1, mw = 15 * big;
      d.neon = { x: W - mw - Math.max(6, Math.round(W * 0.08)), y: Math.round(H * 0.3), s: big, text: W >= 200 };
      r(d.neon.x + 2, d.neon.y - 4, mw - 4, 1, "#3a2a40");

      // a jukebox in the right corner on wide screens
      if (W >= 260) {
        const jx = W - 34, jy = floorY - 40;
        r(jx, jy + 8, 24, 32, "#3a1e2a");
        d.disc(jx + 12, jy + 10, 12, "#3a1e2a");
        r(jx, jy + 10, 24, 30, "#3a1e2a");
        r(jx + 3, jy + 14, 18, 10, "#1a0e14"); r(jx + 4, jy + 26, 16, 10, "#2a141e");
        for (let k = 0; k < 4; k++) r(jx + 6 + k * 3, jy + 28, 2, 6, "#5a3040");
        d.juke = [jx, jy];
      }
      d.motes = Array.from({ length: 22 }, () => ({ x: R() * 2 - 1, y: R(), s: 0.00002 + R() * 0.00004, p: R() * 6 }));
    },
    paint(d, now) {
      const { r } = d;
      // rain running down the window
      const [wx, wy, ww, wh] = d.win;
      for (const p of d.drops) { const y = (p.y + (now * p.s) / 16) % 1; r(wx + p.x * ww, wy + y * wh, 1, 2, "#9fb4e6", 0.45); }
      // the warm cone of light from the lamp down to the table
      const [lx, ly] = d.lamp, top = d.tableTop, g = 0.92 + 0.08 * Math.sin(now / 1900);
      const span = Math.max(1, top - ly);
      for (let y = ly; y < top + 4; y++) {
        const t = (y - ly) / span, half = 7 + t * d.rx * 0.75;
        r(lx - half, y, half * 2, 1, "#ffd98a", 0.035 * g);
        r(lx - half * 0.6, y, half * 1.2, 1, "#ffd98a", 0.03 * g);
      }
      d.disc(lx, ly, 3, "#fff1c4", 0.9); d.disc(lx, ly, 7, "#ffd98a", 0.12 * g);
      // dust floating in the light
      for (const m of d.motes) {
        const t = 1 - ((m.y + now * m.s) % 1), y = ly + 6 + t * (span - 8), half = 7 + (t * d.rx * 0.75) * 0.9;
        r(lx + m.x * half + Math.sin(now / 1500 + m.p) * 2, y, 1, 1, "#fff1c4", 0.25 + 0.25 * Math.sin(now / 700 + m.p));
      }
      // the neon mask, buzzing and now and then flickering
      const n = d.neon, slot = Math.floor(now / 70);
      const on = now === 0 || !(hash(slot, 3) < 0.05 || (hash(Math.floor(now / 4000), 9) < 0.35 && (now % 4000) < 380 && hash(slot, 5) < 0.6));
      const mw = 15 * n.s, mh = 7 * n.s;
      if (on) for (let k = 3; k > 0; k--) d.disc(n.x + mw / 2, n.y + mh / 2, Math.round(mw * 0.45) + k * 4, "#ff4fa3", 0.05);
      d.art(MASK_ART, n.x, n.y, { X: on ? "#ff5fb0" : "#4a2040" }, n.s);
      if (on) d.art(MASK_ART, n.x, n.y, { X: "#ffc2e2" }, n.s, 0.25);
      if (n.text) {
        const ton = now === 0 || hash(Math.floor(now / 110), 11) > 0.03;
        const tx = n.x + mw / 2 - 20, ty = n.y + mh + 5;
        if (ton) r(tx - 2, ty - 2, 43, 9, "#3df5e0", 0.06);
        d.text("NO PEEKING", tx, ty, ton ? "#5ef0e0" : "#1f4a48");
        d.hot = [tx, ty, 3, 5]; // the N, for the secret stats board
      }
      // the jukebox's light tubes cycling through colours
      if (d.juke) {
        const [jx, jy] = d.juke, cols = ["#ff4fa3", "#ffd23f", "#2ec4b6", "#8b5cf6"], c0 = Math.floor(now / 600);
        for (let k = 0; k < 5; k++) { const c = cols[(c0 + k) % 4]; r(jx + 1, jy + 14 + k * 5, 2, 5, c, 0.8); r(jx + 21, jy + 14 + k * 5, 2, 5, c, 0.8); }
        for (let a = 0; a < Math.PI; a += 0.12) r(jx + 12 + Math.cos(a + Math.PI) * 11, jy + 10 + Math.sin(a + Math.PI) * 11, 1, 1, cols[(c0 + Math.floor(a * 3)) % 4], 0.9);
        r(jx + 4, jy + 15, 16, 8, cols[c0 % 4], 0.1);
      }
    },
  },

  /* ---------- a fair at night ---------- */
  carnival: {
    back(d) {
      const { W, H, r } = d, R = rng(21);
      const hz = Math.round(H * 0.74);
      d.hz = hz;
      d.bands(["#0d0920", "#140d2c", "#1c1139", "#261546", "#341a52", "#47205c", "#5c2762", "#712f66"], 0, hz);
      d.stars = Array.from({ length: Math.round(W * 0.5) }, () => ({ x: R() * W, y: R() * hz * 0.55, a: 0.15 + R() * 0.5, p: R() * 9 }));
      // the moon
      const mx = Math.round(W * (W >= 200 ? 0.58 : 0.8)), my = Math.round(H * 0.13), mr = Math.max(5, Math.min(10, Math.round(H * 0.05)));
      for (let k = 3; k > 0; k--) d.disc(mx, my, mr + k * 4, "#ffe9b8", 0.04);
      d.disc(mx, my, mr, "#f6e7c8"); d.disc(mx - 2, my - 1, 2, "#e2d0ac"); d.disc(mx + 3, my + 2, 1, "#e2d0ac");
      // trees far away
      for (let i = 0; i < W; i++) { const h = 4 + Math.round(3 * Math.sin(i / 5) + 2 * Math.sin(i / 2.3) + R() * 2); r(i, hz - h, 1, h, "#1a1030"); }
      // the fairground
      r(0, hz, W, H - hz, "#160c22"); r(0, hz, W, 1, "#2a1838");
      for (let j = hz + 3; j < H; j += 3) for (let i = (j % 9) * 3; i < W; i += 17) r(i, j, 2, 1, "#1d1029");
      // the Ferris wheel's frame; the wheel itself turns in paint
      const wr = Math.round(Math.min(H * 0.3, W * 0.2, 78)), wx = Math.max(wr + 8, Math.round(W >= 200 ? W * 0.17 : W * 0.12)), wy = hz - wr - 5;
      d.wheel = [wx, wy, wr];
      d.line(wx, wy, wx - wr * 0.55, hz, "#2c1d44"); d.line(wx + 1, wy, wx - wr * 0.55 + 1, hz, "#2c1d44");
      d.line(wx, wy, wx + wr * 0.55, hz, "#2c1d44"); d.line(wx + 1, wy, wx + wr * 0.55 + 1, hz, "#2c1d44");
      r(wx - wr * 0.7, hz - 2, wr * 1.4, 3, "#2c1d44");
      // striped tents
      const tent = (cx, w, h, a, b, flag) => {
        const roofH = Math.round(h * 0.45), wallH = h - roofH, base = hz + 3;
        for (let y = 0; y < roofH; y++) {
          const half = Math.round((w / 2) * ((y + 1) / roofH));
          for (let x = -half; x <= half; x++) r(cx + x, base - h + y, 1, 1, Math.floor(((x / (half || 1)) + 1) * 3) % 2 ? a : b);
        }
        for (let x = -w / 2; x <= w / 2; x++) r(cx + x, base - wallH, 1, wallH, Math.floor((x + w / 2) / 4) % 2 ? a : b);
        for (let x = -w / 2; x <= w / 2; x += 3) r(cx + x, base - wallH, 2, 2, b);
        const dw = Math.round(w * 0.16);
        for (let y = 0; y < wallH - 1; y++) { const half = Math.round(dw * (y / wallH)) + 1; r(cx - half, base - wallH + 1 + y, half * 2, 1, "#ffcf7a", 0.75); }
        r(cx, base - h - 8, 1, 8, "#2a1d36");
        if (flag) d.flags.push([cx + 1, base - h - 8, flag]);
      };
      d.flags = [];
      const tw = Math.round(Math.min(W * 0.3, 92));
      tent(Math.round(W * 0.8), tw, Math.round(tw * 0.72), "#a33550", "#d6c6ab", "#ffd23f");
      if (W >= 220) tent(Math.round(W * 0.55), Math.round(tw * 0.6), Math.round(tw * 0.5), "#1f8a80", "#d6c6ab", "#ff4fa3");
      // a string of lights across the top
      d.bulbs = [];
      for (let i = 0; i <= W; i += 6) { const t = i / W; d.bulbs.push([i, Math.round(H * 0.06 + Math.sin(t * Math.PI * 2) ** 2 * H * 0.06)]); }
    },
    paint(d, now) {
      const { W, H, r } = d;
      for (const s of d.stars) r(s.x, s.y, 1, 1, "#f3ecff", s.a * (0.6 + 0.4 * Math.sin(now / 900 + s.p)));
      // fireworks: a rocket goes up, then bursts
      const T = 3000, k = Math.floor(now / T), t = now % T;
      if (now) {
        const fx = W * (0.3 + hash(k, 1) * 0.65), fy = H * (0.1 + hash(k, 2) * 0.22), col = ["#ff4fa3", "#ffd23f", "#2ec4b6", "#8b5cf6", "#ff8a5c"][Math.floor(hash(k, 3) * 5)];
        if (t < 600) r(fx, d.hz - (d.hz - fy) * (t / 600), 1, 2, "#ffe9b8", 0.9);
        else if (t < 2200) {
          const a = (t - 600) / 1600, rad = 4 + a * Math.min(26, H * 0.14);
          for (let i = 0; i < 22; i++) { const ang = (i / 22) * Math.PI * 2; r(fx + Math.cos(ang) * rad, fy + Math.sin(ang) * rad + a * a * 8, 1, 1, col, 1 - a); }
          if (a < 0.2) d.disc(fx, fy, 3, "#fff", 0.5 - a * 2);
        }
      }
      // the Ferris wheel, slowly turning, with its lights chasing round the rim
      const [wx, wy, wr] = d.wheel, rot = now / 9000, cols = ["#ff4fa3", "#ffd23f", "#2ec4b6", "#8b5cf6"];
      for (let a = 0; a < Math.PI * 2; a += 0.6 / wr) r(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, 1, 1, "#3a2a58");
      for (let a = 0; a < Math.PI * 2; a += 0.6 / wr) r(wx + Math.cos(a) * wr * 0.4, wy + Math.sin(a) * wr * 0.4, 1, 1, "#3a2a58");
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * Math.PI * 2, ex = wx + Math.cos(a) * wr, ey = wy + Math.sin(a) * wr;
        d.line(wx, wy, ex, ey, "#33244f");
        r(ex - 3, ey + 1, 7, 5, cols[i % 4], 0.85); r(ex - 3, ey + 1, 7, 1, "#ffffff", 0.3); r(ex, ey, 1, 2, "#33244f");
      }
      const lights = 30, chase = Math.floor(now / 140);
      for (let i = 0; i < lights; i++) { const a = rot + (i / lights) * Math.PI * 2, lit = (i + chase) % 3 === 0; r(wx + Math.cos(a) * (wr + 1), wy + Math.sin(a) * (wr + 1), 1, 1, lit ? "#fff1b0" : "#8a6a3a"); }
      d.disc(wx, wy, 2, "#ffd23f");
      // string lights blinking in turns
      const blink = Math.floor(now / 500) % 2;
      for (let i = 0; i < d.bulbs.length - 1; i++) {
        const [x0, y0] = d.bulbs[i], [x1, y1] = d.bulbs[i + 1];
        d.line(x0, y0, x1, y1, "#1a1026");
        const c = cols[i % 4], on = (i % 2) === blink || now === 0;
        r(x0, y0 + 1, 2, 2, c, on ? 1 : 0.35);
        if (on) d.disc(x0 + 1, y0 + 2, 3, c, 0.08);
      }
      // flags fluttering on the tents
      for (const [x, y, c] of d.flags) for (let i = 0; i < 6; i++) r(x + i, y + Math.round(Math.sin(now / 200 + i * 0.9)), 1, 3 - Math.floor(i / 3), c);
    },
  },

  /* ---------- a masquerade ball ---------- */
  ballroom: {
    back(d) {
      const { W, H, r } = d, R = rng(33);
      const fy = Math.round(H * 0.66);
      d.fy = fy;
      r(0, 0, W, fy, "#1b1230");
      for (let i = 0; i < W; i += 4) r(i, 0, 1, fy, "#1e1435");
      r(0, Math.round(H * 0.05), W, 3, "#3a2a58"); r(0, fy - 4, W, 4, "#2a1e44");
      // tall arched windows full of moonlit sky, with pillars between them
      const n = Math.max(2, Math.min(6, Math.round(W / 70))), gap = W / n, ww = Math.round(Math.min(26, gap * 0.45)), wy = Math.round(H * 0.15), wh = Math.round(H * 0.42);
      d.windows = [];
      for (let k = 0; k < n; k++) {
        const x = Math.round(gap * k + gap / 2 - ww / 2), half = ww / 2;
        // the arch
        for (let y = 0; y < wh; y++) {
          let w = ww;
          if (y < half) w = Math.floor(Math.sqrt(half * half - (half - y) ** 2) * 2);
          r(x + half - w / 2 - 2, wy + y, w + 4, 1, "#3a2a58");
          r(x + half - w / 2, wy + y, w, 1, mix("#101a44", "#2a2560", y / wh));
        }
        for (let s = 0; s < 6; s++) r(x + R() * ww, wy + half + R() * wh * 0.5, 1, 1, "#e6ecff", 0.5);
        r(x + half - 1, wy + 2, 1, wh - 2, "#3a2a58"); r(x, wy + Math.round(wh * 0.55), ww, 1, "#3a2a58");
        r(x - 4, wy + wh, ww + 8, 3, "#4a3870");
        d.windows.push([x, wy, ww, wh]);
        // a pillar halfway to the next window
        const px = Math.round(gap * (k + 1) - 3);
        if (k < n - 1) { r(px, Math.round(H * 0.08), 6, fy - Math.round(H * 0.08), "#271a42"); r(px + 1, Math.round(H * 0.08), 1, fy - Math.round(H * 0.08), "#34255a"); r(px - 2, Math.round(H * 0.08), 10, 3, "#3a2a58"); r(px - 2, fy - 7, 10, 3, "#3a2a58"); }
      }
      // the moon in one window
      const mw = d.windows[n - 1];
      d.disc(mw[0] + mw[2] / 2, mw[1] + mw[2] * 0.75, Math.max(3, Math.round(mw[2] * 0.22)), "#f2e6c8");
      // a chequered floor running away into the room
      const vx = W / 2;
      for (let y = fy; y < H; y++) {
        const t = (y - fy + 1) / (H - fy), z = 1 / (0.15 + t * 1.2), sc = 1 / z;
        const row = Math.floor(z * 3);
        for (let x = 0; x < W; x += 1) {
          const col = Math.floor((x - vx) / (10 * sc * 1.6) + 1000);
          if ((row + col) % 2) r(x, y, 1, 1, "#140d22");
        }
      }
      // fill the other squares and a moonlit sheen under each window
      d.x.globalCompositeOperation = "destination-over";
      r(0, fy, W, H - fy, mix("#2c2048", "#3a2a5e", 0.5));
      d.x.globalCompositeOperation = "source-over";
      for (const [x, , w2] of d.windows) for (let y = fy; y < H; y++) { const t = (y - fy) / (H - fy); r(x - 2 + t * 10, y, w2 + 4 + t * 12, 1, "#a8b4ff", 0.05 * (1 - t)); }
      r(0, fy, W, 1, "#4a3870");
      // every couple dances in a spot of its own, out by the walls where the menus don't cover them,
      // and sways only within it, so two couples never walk through each other
      const spots = W >= 200 ? [0.08, 0.24, 0.76, 0.92] : [0.14, 0.86];
      const sc = W >= 150 ? 2 : 1, room = Math.min(...spots.slice(1).map((s, i) => (s - spots[i]) * W).filter((g) => g > 0));
      d.coupleScale = sc;
      d.couples = spots.map((at, i) => ({
        x: Math.round(at * W), y: fy + 12 + (i === 1 || i === 2 ? Math.round((H - fy) * 0.4) : 0),
        swing: Math.max(0, Math.min(10, (room - 14 * sc) / 2 - 2)), p: R() * 9, s: 0.7 + R() * 0.5,
        mask: ["#ffd23f", "#ff4fa3", "#ffd23f", "#2ec4b6"][i % 4],
        gown: [["#8a2f63", "#5e1e44"], ["#1f6a66", "#154a48"], ["#5a3a9a", "#3e2870"], ["#8a6a22", "#5e4816"]][i % 4],
      })).sort((a, b) => a.y - b.y);
      d.glitter = Array.from({ length: 36 }, () => ({ x: R() * W, y: R(), s: 0.00003 + R() * 0.00004, p: R() * 6, c: ["#ffd23f", "#ff4fa3", "#f3ecff"][Math.floor(R() * 3)] }));
    },
    paint(d, now) {
      const { W, H, r } = d;
      // couples waltzing back and forth
      for (const c of d.couples) {
        const t = now / 1000, sc = d.coupleScale;
        const x = Math.round(c.x + Math.sin(t * 0.8 * c.s + c.p) * c.swing), bob = Math.round(Math.abs(Math.sin(t * 2.4 + c.p)));
        const top = c.y - bob - COUPLE.length * sc;
        d.disc(x, c.y, 5 * sc, "#0b0714", 0.25);
        d.art(COUPLE, x - 7 * sc, top, { H: "#0e0a1a", S: "#1f1a3c", K: "#a87e72", M: c.mask, h: "#2a1622", G: c.gown[0], g: c.gown[1] }, sc);
      }
      // the chandelier, its candles flickering
      const cx = Math.round(W / 2), cy = Math.round(H * 0.16), cw = Math.round(Math.min(W * 0.22, 46));
      r(cx, 0, 1, cy - 4, "#8a6a2a");
      for (let k = 0; k < 3; k++) { const half = Math.round(cw / 2 - k * cw * 0.15); r(cx - half, cy + k * 5, half * 2, 1, "#c9a24a"); r(cx - half, cy + k * 5 + 1, half * 2, 1, "#6a4a1a"); }
      r(cx - 2, cy - 4, 5, 18, "#c9a24a");
      for (let k = 0; k < 3; k++) {
        const half = Math.round(cw / 2 - k * cw * 0.15);
        for (let x = -half; x <= half; x += 6) {
          const fl = hash(Math.floor(now / 120), x * 7 + k) < 0.5;
          r(cx + x, cy + k * 5 - 3, 1, 3, "#efe3c6");
          r(cx + x, cy + k * 5 - 5 - (fl ? 1 : 0), 1, 2, fl ? "#ffd98a" : "#ffb34a");
          d.disc(cx + x, cy + k * 5 - 5, 3, "#ffd98a", 0.09);
          if (hash(Math.floor(now / 300), x + k * 31) < 0.15) r(cx + x + 1, cy + k * 5 + 3, 1, 1, "#ffffff", 0.8);
        }
      }
      d.disc(cx, cy + 5, Math.round(cw * 0.7), "#ffd98a", 0.04);
      // glitter drifting down
      for (const g of d.glitter) { const y = ((g.y + now * g.s) % 1) * H; r(g.x + Math.sin(now / 900 + g.p) * 3, y, 1, 1, g.c, 0.35 + 0.35 * Math.sin(now / 300 + g.p)); }
    },
  },
};
