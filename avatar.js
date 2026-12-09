import { pixelAvatar } from "./pixel.js";
// the 8-bit theme (the default) draws pixel sprites; the print style keeps the hand-drawn blobs
const PIXEL = typeof document !== "undefined" && document.documentElement.dataset.theme === "bit";
// Doodled characters in a risograph style: a flat ink fill printed slightly off its outline.
// The outline goes through the page's #rough filter so lines look hand-drawn.
const INK = "#1f3fa0";
const PINK = "#ff48b0";
const YELLOW = "#ffe14d";

const HAT_NAMES = ["Plain", "Masquerade", "Top hat", "Bow", "Specs", "Crown", "Beanie", "Headphones", "Mustache", "Party hat",
  "Detective", "Wizard", "Cowboy", "Pirate", "Devil", "Angel"];
const SWEAT = "#8fd8ff";
export { HAT_NAMES };

const S = `stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"`;

// a slightly lumpy head, different per colour so the cast doesn't look stamped out
const HEADS = [
  "M50 16 C74 14 88 34 87 58 C86 82 70 92 49 91 C27 90 13 80 13 57 C13 33 27 17 50 16Z",
  "M48 13 C72 15 86 30 88 55 C90 80 74 93 51 92 C26 91 11 79 12 55 C13 31 26 12 48 13Z",
  "M52 17 C75 19 86 38 85 61 C84 83 69 91 49 91 C29 91 14 82 14 60 C14 35 30 15 52 17Z",
  "M50 15 C70 13 84 27 86 50 C88 77 73 92 50 92 C28 92 12 78 13 52 C14 29 30 17 50 15Z",
];

const MOUTHS = {
  happy: `<path d="M41 67 Q50 74 59 66" fill="none" ${S}/>`,
  grin: `<path d="M38 64 Q50 80 62 64 Z" fill="${PINK}" ${S}/>`,
  sly: `<path d="M41 69 Q52 70 60 63" fill="none" ${S}/>`,
  sad: `<path d="M42 72 Q50 64 58 71" fill="none" ${S}/>`,
  shock: `<ellipse cx="50" cy="70" rx="5" ry="7" fill="none" ${S}/>`,
  think: `<path d="M43 69 Q47 66 51 69 T58 68" fill="none" ${S}/>`,
};

function eyes(mood) {
  const dx = mood === "sly" ? 3 : mood === "think" ? -2 : 0;
  const dy = mood === "think" ? -3 : 0;
  if (mood === "sly") return `<g class="eyes"><path d="M31 50 Q38 46 45 50 M55 50 Q62 46 69 50" fill="none" ${S}/><circle cx="${39 + dx}" cy="52" r="3" fill="${INK}"/><circle cx="${63 + dx}" cy="52" r="3" fill="${INK}"/></g>`;
  const brows = mood === "sad" || mood === "shock" ? `<path d="M30 38 L43 35 M70 38 L57 35" fill="none" ${S}/>` : "";
  return `<g class="eyes"><circle cx="${38 + dx}" cy="${50 + dy}" r="${mood === "shock" ? 5 : 4}" fill="${INK}"/><circle cx="${62 + dx}" cy="${50 + dy}" r="${mood === "shock" ? 5 : 4}" fill="${INK}"/></g>${brows}`;
}

// [fill shapes printed in a second ink, outlines]
function accessory(h) {
  switch (h) {
    case 1: return [`<path d="M20 47 Q28 36 41 40 Q50 44 59 40 Q72 36 80 47 Q78 60 63 59 Q54 58 50 52 Q46 58 37 59 Q22 60 20 47Z" fill="${PINK}"/>`,
      `<path d="M20 47 Q28 36 41 40 Q50 44 59 40 Q72 36 80 47 Q78 60 63 59 Q54 58 50 52 Q46 58 37 59 Q22 60 20 47Z" fill="none" ${S}/><path d="M80 45 Q90 32 88 20" fill="none" ${S}/>`];
    case 2: return [`<path d="M32 17 h36 l-3 -26 h-30z" fill="${INK}"/>`, `<path d="M32 17 h36 l-3 -26 h-30z" fill="none" ${S}/><path d="M33 7 h34" stroke="${PINK}" stroke-width="5"/><path d="M20 18 Q50 12 80 18" fill="none" ${S}/>`];
    case 3: return [`<path d="M70 20 L56 11 L57 29Z M70 20 L84 11 L83 29Z" fill="${PINK}"/>`, `<path d="M70 20 L56 11 L57 29Z M70 20 L84 11 L83 29Z" fill="none" ${S}/><circle cx="70" cy="20" r="3.5" fill="${INK}"/>`];
    case 4: return [`<circle cx="38" cy="50" r="11" fill="${YELLOW}" opacity=".7"/><circle cx="62" cy="50" r="11" fill="${YELLOW}" opacity=".7"/>`, `<circle cx="38" cy="50" r="11" fill="none" ${S}/><circle cx="62" cy="50" r="11" fill="none" ${S}/><path d="M49 49 h2" ${S}/>`];
    case 5: return [`<path d="M33 18 L31 -1 L42 8 L50 -5 L58 8 L69 -1 L67 18Z" fill="${YELLOW}"/>`, `<path d="M33 18 L31 -1 L42 8 L50 -5 L58 8 L69 -1 L67 18Z" fill="none" ${S}/>`];
    case 6: return [`<path d="M23 28 Q25 4 50 4 Q75 4 77 28Z" fill="${PINK}"/>`, `<path d="M23 28 Q25 4 50 4 Q75 4 77 28Z M21 28 h58" fill="none" ${S}/><circle cx="50" cy="0" r="6" fill="none" ${S}/><path d="M35 10 v16 M50 6 v20 M65 10 v16" ${S} stroke-width="1.6"/>`];
    case 7: return [`<rect x="9" y="41" width="13" height="21" rx="5" fill="${PINK}"/><rect x="78" y="41" width="13" height="21" rx="5" fill="${PINK}"/>`, `<path d="M16 48 Q14 8 50 8 Q86 8 84 48" fill="none" ${S}/><rect x="9" y="41" width="13" height="21" rx="5" fill="none" ${S}/><rect x="78" y="41" width="13" height="21" rx="5" fill="none" ${S}/>`];
    case 8: return [`<path d="M50 63 Q42 57 33 64 Q38 71 47 66 Z M50 63 Q58 57 67 64 Q62 71 53 66 Z" fill="${INK}"/>`, ""];
    case 9: return [`<path d="M37 19 L50 -15 L63 19Z" fill="${YELLOW}"/>`, `<path d="M37 19 L50 -15 L63 19Z" fill="none" ${S}/><path d="M42 7 L58 7 M46 -4 L54 -4" stroke="${PINK}" stroke-width="3"/><circle cx="50" cy="-17" r="4" fill="${PINK}"/>`];
    // a deerstalker: a checked cap with a peak at the front and the back, and a little bow on top
    case 10: {
      const cap = "M24 24 Q25 1 50 0 Q75 1 76 24Z M70 21 Q86 19 93 27 Q82 30 68 26Z M30 21 Q14 19 7 27 Q18 30 32 26Z";
      return [`<path d="${cap}" fill="${YELLOW}"/>`, `<path d="${cap}" fill="none" ${S}/><path d="M36 4 L36 22 M50 1 L50 22 M64 4 L64 22 M26 12 H74" stroke="${INK}" stroke-width="1.6" opacity=".7"/><path d="M45 -2 Q50 -9 55 -2 Q50 3 45 -2Z" fill="${PINK}" ${S} stroke-width="2"/>`];
    }
    // a wizard's hat, bent at the tip, with stars
    case 11: {
      const hat = "M22 24 Q36 -4 58 -24 Q57 -2 78 24Z";
      const star = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3}Z" fill="${YELLOW}"/>`;
      return [`<path d="${hat}" fill="${PINK}"/>${star(44, 8, 6)}${star(60, 14, 4)}${star(52, -6, 3.5)}`, `<path d="${hat}" fill="none" ${S}/><path d="M14 24 Q50 32 86 24" fill="none" ${S}/>`];
    }
    // a cowboy hat with a wide curled brim
    case 12: {
      const crown = "M30 20 Q29 -1 41 1 Q50 6 59 1 Q71 -1 70 20Z", brim = "M4 18 Q14 30 50 26 Q86 30 96 18 Q88 24 72 19 Q50 15 28 19 Q12 24 4 18Z";
      return [`<path d="${crown}" fill="${YELLOW}"/><path d="${brim}" fill="${YELLOW}"/><path d="M30 14 Q50 18 70 14 L70 19 Q50 22 30 19Z" fill="${PINK}"/>`, `<path d="${crown}" fill="none" ${S}/><path d="${brim}" fill="none" ${S}/>`];
    }
    // a pirate: a spotted bandana with its knot at the side, and a patch over one eye
    case 13: {
      const band = "M18 32 Q20 7 50 5 Q80 7 82 32 Q50 22 18 32Z";
      return [`<path d="${band}" fill="${PINK}"/><circle cx="36" cy="15" r="2.5" fill="#fff"/><circle cx="52" cy="12" r="2.5" fill="#fff"/><circle cx="66" cy="18" r="2.5" fill="#fff"/><circle cx="44" cy="23" r="2" fill="#fff"/>`,
        `<path d="${band}" fill="none" ${S}/><path d="M18 30 Q8 34 4 44 M18 30 Q10 26 2 32" fill="none" ${S}/><path d="M20 38 L86 47" ${S}/><ellipse cx="62" cy="50" rx="9" ry="8" fill="${INK}"/>`];
    }
    // little devil horns
    case 14: {
      const horns = "M30 25 Q20 12 25 -2 Q31 12 42 19Z M70 25 Q80 12 75 -2 Q69 12 58 19Z";
      return [`<path d="${horns}" fill="${PINK}"/>`, `<path d="${horns}" fill="none" ${S}/>`];
    }
    // an angel's halo, floating a little above the head
    case 15: return [`<ellipse cx="50" cy="0" rx="24" ry="7" fill="none" stroke="${YELLOW}" stroke-width="7"/>`, `<ellipse cx="50" cy="0" rx="28" ry="10" fill="none" ${S} stroke-width="2.4"/><ellipse cx="50" cy="0" rx="20" ry="4" fill="none" ${S} stroke-width="2.4"/>`];
    default: return ["", ""];
  }
}

/* ---------- body language: little arms and feet, only while the character is reacting to something ----------
   each arm runs from a shoulder at the side of the head to a mitten hand */
const POSES = {
  rest: [{ d: "M16 66 Q8 72 7 82", hand: [7, 85] }, { d: "M84 66 Q92 72 93 82", hand: [93, 85] }],
  wave: [{ d: "M16 66 Q8 72 7 82", hand: [7, 85] }, { d: "M84 64 Q98 58 99 40", hand: [99, 36], cls: "wave" }],
  point: [{ d: "M16 66 Q8 72 7 82", hand: [7, 85] }, { d: "M84 64 Q96 62 102 58", hand: [104, 57], finger: "M108 56 L115 54" }],
  shrug: [{ d: "M16 64 Q4 64 2 50", hand: [2, 46] }, { d: "M84 64 Q96 64 98 50", hand: [98, 46] }],
  up: [{ d: "M18 58 Q6 46 4 24", hand: [4, 20] }, { d: "M82 58 Q94 46 96 24", hand: [96, 20] }],
  cheer: [{ d: "M18 58 Q4 44 0 26", hand: [0, 22] }, { d: "M82 58 Q96 44 100 26", hand: [100, 22] }],
  chin: [{ d: "M16 66 Q8 72 7 82", hand: [7, 85] }, { d: "M86 64 Q100 86 70 85", hand: [64, 82], front: true }],
};
function limbs(pose, color) {
  const arms = POSES[pose];
  if (!arms) return ["", "", "", "", ""];
  // feet peek out under the head; hands sit in front of it, so a hand on the chin shows
  const feet = [36, 64].map((x) => `<ellipse cx="${x}" cy="99" rx="10" ry="5.5"`);
  const hand = (a, more) => `<circle cx="${a.hand[0]}" cy="${a.hand[1]}" r="7.5" ${more}/>`;
  const feetFill = feet.map((f) => `${f} fill="${color}"/>`).join("");
  const handFill = arms.map((a) => `<g class="arm ${a.cls || ""}">${hand(a, `fill="${color}"`)}</g>`).join("");
  const feetLine = feet.map((f) => `${f} class="lo" fill="none" ${S}/>`).join("");
  const stroke = (a) => `<path class="lo" d="${a.d}" fill="none" ${S}/>`;
  const back = arms.filter((a) => !a.front).map((a) => `<g class="arm ${a.cls || ""}">${stroke(a)}</g>`).join("");
  const front = arms.map((a) => `<g class="arm ${a.cls || ""}">${a.front ? stroke(a) : ""}${hand(a, `class="lo" fill="none" ${S}`)}${a.finger ? `<path class="lo" d="${a.finger}" ${S}/>` : ""}</g>`).join("");
  return [feetFill, feetLine, handFill, back, front];
}

/* ---------- tells: little giveaways drawn round the face ---------- */
function tells(list, color) {
  let fill = "", line = "";
  for (const t of list) {
    if (t === "sweat") {
      const drop = (x, y, s) => `M${x} ${y} Q${x + 6 * s} ${y + 10 * s} ${x} ${y + 14 * s} Q${x - 6 * s} ${y + 10 * s} ${x} ${y}Z`;
      fill += `<g class="tell sweat"><path d="${drop(86, 16, 1.4)}" fill="${SWEAT}"/><path d="${drop(13, 28, 1)}" fill="${SWEAT}"/></g>`;
      line += `<g class="tell sweat"><path class="lo" d="${drop(86, 16, 1.4)}" fill="none" ${S} stroke-width="2.2"/><path class="lo" d="${drop(13, 28, 1)}" fill="none" ${S} stroke-width="2"/></g>`;
    }
    if (t === "blush") fill += `<ellipse cx="27" cy="64" rx="8" ry="4.5" fill="${PINK}" opacity=".75"/><ellipse cx="73" cy="64" rx="8" ry="4.5" fill="${PINK}" opacity=".75"/>`;
    if (t === "sparkle") {
      const star = (x, y, r, n) => `<path class="tw" style="--d:${n * 0.3}s" d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z"`;
      const stars = [[6, 6, 8, 0], [96, -6, 6, 1], [100, 70, 7, 2]];
      fill += `<g class="tell sparkle">${stars.map((s) => `${star(...s)} fill="${YELLOW}"/>`).join("")}</g>`;
      line += `<g class="tell sparkle">${stars.map((s) => `${star(...s)} class="lo" fill="none" ${S} stroke-width="2"/>`).join("")}</g>`;
    }
    if (t === "nose") {
      // a fibber's nose, grown long
      const nose = "M47 51 Q52 48 57 52 L95 55 Q104 59 95 64 L57 68 Q50 71 46 65Z";
      fill += `<g class="tell nose"><path d="${nose}" fill="${color}"/><circle cx="97" cy="59.5" r="4" fill="${PINK}"/></g>`;
      line += `<path class="tell nose lo" d="${nose}" fill="none" ${S}/>`;
    }
  }
  return [fill, line];
}

// `pose` adds arms and feet (see POSES); `tell` is a list of giveaways: sweat, blush, sparkle, nose
export function avatar(color, hat = 0, mood = "happy", seed = 0, { pose = null, tell = [] } = {}) {
  if (PIXEL) return pixelAvatar(color, hat, mood, seed, { pose, tell });
  const [fill, line] = accessory(hat);
  const head = HEADS[[...color].reduce((a, c) => a + c.charCodeAt(0), seed) % HEADS.length];
  const mouth = hat === 8 && mood === "happy" ? "" : MOUTHS[mood] || MOUTHS.happy;
  const [feetFill, feetLine, handFill, limbBack, limbFront] = limbs(pose, color);
  const [tellFill, tellLine] = tells(tell, color);
  return `<svg class="blob ${pose ? "posed pose-" + pose : ""}" viewBox="-6 -22 112 124" aria-hidden="true">
    <g class="body">
      <g class="ink1" filter="url(#rough)">${limbBack}</g>
      ${pose ? `<g class="ink2" transform="translate(4 3)">${feetFill}</g><g class="ink1" filter="url(#rough)">${feetLine}</g>` : ""}
      <g class="ink2" transform="translate(4 3)"><path d="${head}" fill="${color}"/>${fill}${tellFill}${handFill}</g>
      <g class="ink1" filter="url(#rough)"><path d="${head}" fill="none" ${S}/>
        <path d="M24 64 q3 3 6 0 M70 64 q3 3 6 0" fill="none" stroke="${PINK}" stroke-width="2.5" stroke-linecap="round"/>
        ${eyes(mood)}${mouth}${line}${tellLine}${limbFront}</g>
    </g>
  </svg>`;
}

export const MASK = `<svg viewBox="-4 -4 108 64" aria-hidden="true">
  <path transform="translate(4 3)" d="M4 22 Q14 2 36 10 Q50 16 64 10 Q86 2 96 22 Q94 48 70 47 Q56 46 50 36 Q44 46 30 47 Q6 48 4 22Z" fill="${PINK}"/>
  <g filter="url(#rough)"><path d="M4 22 Q14 2 36 10 Q50 16 64 10 Q86 2 96 22 Q94 48 70 47 Q56 46 50 36 Q44 46 30 47 Q6 48 4 22Z" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="30" cy="27" rx="10" ry="7" fill="${INK}"/><ellipse cx="70" cy="27" rx="10" ry="7" fill="${INK}"/></g></svg>`;
