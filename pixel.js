// 8-bit characters: each one is drawn on a 16×20 pixel grid. Head sits on rows 6–19, hats use rows 0–5.
const DARK = "#1a1c2c";
const WHITE = "#f4f4f4";
const PINK = "#ef7d57";
const RED = "#b13e53";
const YELLOW = "#ffcd75";
const CHEEK = "#ff9eb5";
const HATDARK = "#4b3a6e"; // dark hats in a lighter purple so they show on the night stage

const HEAD = [
  ".....XXXXXX.....",
  "...XXccccccXX...",
  "..XccccccccccX..",
  ".XccccccccccccX.",
  ".XccccccccccccX.",
  "XccccccccccccccX",
  "XccccccccccccccX",
  "XccccccccccccccX",
  "XccccccccccccccX",
  "XccccccccccccccX",
  ".XccccccccccccX.",
  ".XccccccccccccX.",
  "..XXccccccccXX..",
  "....XXXXXXXX....",
];
const TOP = 6; // first row of the head

// pixels are [x, y] in head coordinates (y = 0 is the head's top row) unless noted
const px = (list, color, dy = TOP) => list.map(([x, y]) => [x, y + dy, color]);
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);

const FACES = {
  happy: [[4, 5], [4, 6], [11, 5], [11, 6], [5, 9], [10, 9], ...row(10, 6, 9)],
  grin: [[4, 5], [4, 6], [11, 5], [11, 6], ...row(9, 5, 10), ...row(10, 6, 9)],
  sly: [...row(6, 3, 5), ...row(6, 10, 12), ...row(10, 7, 10), [11, 9]],
  sad: [[4, 5], [4, 6], [11, 5], [11, 6], ...row(9, 6, 9), [5, 10], [10, 10], [3, 3], [4, 3], [11, 3], [12, 3]],
  shock: [[4, 4], [5, 4], [4, 5], [5, 5], [10, 4], [11, 4], [10, 5], [11, 5], [7, 9], [8, 9], [7, 10], [8, 10], [7, 11], [8, 11]],
  think: [[3, 4], [3, 5], [9, 4], [9, 5], ...row(10, 6, 9), [10, 9]],
};
const GRIN_TEETH = row(9, 6, 9);

// hat pixels use whole-grid coordinates (dy = 0); each entry is [pixels, color]
function hat(h) {
  switch (h) {
    case 1: return { under: [[[...row(10, 2, 6), ...row(10, 9, 13), ...row(11, 1, 14), ...row(12, 2, 6), ...row(12, 9, 13)], PINK]], over: [[[[15, 10], [15, 9], [15, 8]], DARK]] };
    case 2: return { over: [[[...row(0, 5, 10), ...row(1, 5, 10), ...row(2, 5, 10), ...row(3, 5, 10), ...row(5, 3, 12), ...row(6, 4, 11)], HATDARK], [[...row(4, 5, 10)], RED], [[[6, 0], [6, 1], [6, 2]], "#6d5a94"]] };
    case 3: return { over: [[[[10, 5], [11, 5], [10, 6], [11, 6], [12, 6], [14, 5], [15, 5], [13, 6], [14, 6], [15, 6], [10, 7], [11, 7], [14, 7], [15, 7]], PINK], [[[12, 6], [13, 6]], DARK]] };
    case 4: return { under: [[[...row(10, 3, 5), ...row(11, 3, 5), ...row(10, 10, 12), ...row(11, 10, 12)], YELLOW]], over: [[[...row(9, 2, 6), ...row(12, 2, 6), [2, 10], [2, 11], [6, 10], [6, 11], ...row(9, 9, 13), ...row(12, 9, 13), [9, 10], [9, 11], [13, 10], [13, 11], [7, 10], [8, 10]], DARK]] };
    case 5: return { over: [[[...row(5, 4, 11), ...row(4, 4, 11), ...row(3, 4, 11), [4, 2], [7, 2], [8, 2], [11, 2], [4, 1], [11, 1], [7, 1], [8, 1]], YELLOW], [[[6, 4], [9, 4]], RED]] };
    case 6: return { over: [[[...row(3, 4, 11), ...row(4, 3, 12), ...row(5, 2, 13), ...row(6, 2, 13), ...row(7, 2, 13), [7, 2], [8, 2], [7, 1], [8, 1]], PINK], [[...row(6, 2, 13)], RED], [[[7, 1], [8, 1]], WHITE]] };
    case 7: return { over: [[[...row(3, 4, 11), [3, 4], [12, 4], [2, 5], [13, 5], [1, 6], [14, 6], [1, 7], [14, 7]], HATDARK], [[...[10, 11, 12, 13, 14].flatMap((y) => [[0, y], [1, y], [14, y], [15, y]])], PINK]] };
    case 8: return { mouth: true, over: [[[...row(15, 4, 11), ...row(16, 3, 5), ...row(16, 10, 12), [3, 17], [12, 17]], DARK]] };
    case 9: return { over: [[[[7, 1], [8, 1], ...row(2, 6, 9), ...row(3, 6, 9), ...row(4, 5, 10), ...row(5, 5, 10)], YELLOW], [[...row(3, 6, 9), [5, 5], [7, 5], [9, 5]], PINK], [[[7, 0], [8, 0]], RED]] };
    default: return {};
  }
}

function path(pixels) {
  const by = new Map();
  for (const [x, y, c] of pixels) {
    if (!by.has(c)) by.set(c, new Map());
    by.get(c).set(`${x},${y}`, [x, y]); // later pixels of the same colour just repeat
  }
  return [...by].map(([c, m]) => `<path fill="${c}" d="${[...m.values()].map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("")}"/>`).join("");
}

export function pixelAvatar(color, h = 0, mood = "happy") {
  const head = [];
  HEAD.forEach((line, y) => [...line].forEach((ch, x) => {
    if (ch === "X") head.push([x, y + TOP, DARK]);
    else if (ch === "c") head.push([x, y + TOP, color]);
  }));
  const shine = px([[4, 2], [3, 3], [3, 4]], WHITE);
  const cheeks = px([[2, 8], [3, 8], [12, 8], [13, 8]], CHEEK);
  const a = hat(h);
  const face = a.mouth && mood === "happy" ? FACES.happy.filter(([, y]) => y < 9) : FACES[mood] || FACES.happy;
  const layers = [
    ...head, ...shine, ...cheeks,
    ...(a.under || []).flatMap(([p, c]) => px(p, c, 0)),
    ...px(face, DARK),
    ...(mood === "grin" ? px(GRIN_TEETH, WHITE) : []),
    ...(a.over || []).flatMap(([p, c]) => px(p, c, 0)),
  ];
  let out = "", run = [], last = null;
  for (const p of layers) {
    if (p[2] !== last && run.length) { out += path(run); run = []; }
    run.push(p); last = p[2];
  }
  out += path(run);
  return `<svg class="blob pix" viewBox="-1 -1 18 22" shape-rendering="crispEdges" aria-hidden="true"><g class="body">${out}</g></svg>`;
}

// any little picture written as rows of letters, one letter per pixel; "." is empty
export function sprite(rows, pal, cls = "") {
  const pixels = rows.flatMap((line, y) => [...line].map((ch, x) => (pal[ch] ? [x, y, pal[ch]] : null)).filter(Boolean));
  return `<svg class="sprite ${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}" width="${rows[0].length}" height="${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${path(pixels)}</svg>`;
}

// props for the backstage scene around the 8-bit menu
const K = "#120a1c";
export const SCENE = {
  spot: sprite([
    ".....KK.....",
    ".....KK.....",
    "...KKKKKK...",
    "..KgggggGK..",
    "..KgggggGK..",
    "..KgggggGK..",
    ".KKKKKKKKKK.",
    ".KyyyyyyyyK.",
    "..KKKKKKKK..",
  ], { K, g: "#5b5470", G: "#8a83a0", y: "#ffe08a" }, "spot"),
  masks: sprite([
    ".KKKKKKKKK..........",
    "KyyyyyyyyyK.........",
    "KyKKyyyKKyK.........",
    "KyyyyyyyyKKKKKKKKK..",
    "KyyyyyyyKbbbbbbbbbK.",
    "KyKyyyyyKbbKbbbKbbK.",
    "KyyKKKKKKbKKbbbKKbK.",
    ".KyyyyyyKbbbbbbbbbK.",
    "..KyyyyyKbbbKKKbbbK.",
    "...KKKKKKbbKbbbKbbK.",
    ".........KbbbbbbbK..",
    "..........KbbbbbK...",
    "...........KKKKK....",
  ], { K, y: "#ffd23f", b: "#5aa9ff" }, "masks"),
  stool: sprite([
    "...KKKKKK...",
    "...KhhhhK...",
    "...KhhhHK...",
    "...KrrrrK...",
    ".KKKKKKKKKK.",
    "............",
    ".KKKKKKKKKK.",
    ".KwwwwwwwWK.",
    ".KKKKKKKKKK.",
    "..Kw....wK..",
    "..Kw....wK..",
    "..KwKKKKwK..",
    "..Kw....wK..",
    "..Kw....wK..",
    "..KK....KK..",
  ], { K, h: "#2b2140", H: "#4a3a6a", r: "#ff4fa3", w: "#9c6b3f", W: "#c48a52" }, "stool"),
  cards: sprite([
    "....KKKKKKK.",
    "..KKKwwwwwK.",
    ".KwwKwrwrwK.",
    ".KwrKwrrrwK.",
    ".KrrKwwrwwK.",
    ".KwrKwwwwwK.",
    ".KwwKKKKKKK.",
    ".KKKKKKK....",
  ], { K, w: "#f3ecff", r: "#ff4fa3" }, "cards"),
};

const MASK_ROWS = [
  "..XXXX....XXXX..",
  ".XppppX..XppppX.",
  "XppppppXXppppppX",
  "XpEEEppppppEEEpX",
  "XpEEEppppppEEEpX",
  "XppppppXXppppppX",
  ".XppppX..XppppX.",
  "..XXXX....XXXX..",
];
export const PIXEL_MASK = `<svg viewBox="-1 -1 18 10" shape-rendering="crispEdges" aria-hidden="true">${path(MASK_ROWS.flatMap((line, y) => [...line].map((ch, x) => (ch === "X" ? [x, y, WHITE] : ch === "E" ? [x, y, DARK] : ch === "p" ? [x, y, PINK] : null)).filter(Boolean)))}</svg>`;
