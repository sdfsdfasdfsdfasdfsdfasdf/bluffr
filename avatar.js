// Doodled characters in a risograph style: a flat ink fill printed slightly off its outline.
// The outline goes through the page's #rough filter so lines look hand-drawn.
import { pixelAvatar, PIXEL_MASK } from "./pixel.js";

const INK = "#1f3fa0";
const PINK = "#ff48b0";
const YELLOW = "#ffe14d";

const HAT_NAMES = ["Plain", "Masquerade", "Top hat", "Bow", "Specs", "Crown", "Beanie", "Headphones", "Mustache", "Party hat"];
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
    default: return ["", ""];
  }
}

// the 8-bit look swaps in pixel-art characters
const BIT = typeof document !== "undefined" && document.documentElement.dataset.theme === "bit";

export function avatar(color, hat = 0, mood = "happy", seed = 0) {
  if (BIT) return pixelAvatar(color, hat, mood);
  const [fill, line] = accessory(hat);
  const head = HEADS[[...color].reduce((a, c) => a + c.charCodeAt(0), seed) % HEADS.length];
  const mouth = hat === 8 && mood === "happy" ? "" : MOUTHS[mood] || MOUTHS.happy;
  return `<svg class="blob" viewBox="-6 -22 112 124" aria-hidden="true">
    <g class="body">
      <g class="ink2" transform="translate(4 3)"><path d="${head}" fill="${color}"/>${fill}</g>
      <g class="ink1" filter="url(#rough)"><path d="${head}" fill="none" ${S}/>
        <path d="M24 64 q3 3 6 0 M70 64 q3 3 6 0" fill="none" stroke="${PINK}" stroke-width="2.5" stroke-linecap="round"/>
        ${eyes(mood)}${mouth}${line}</g>
    </g>
  </svg>`;
}

export const MASK = BIT ? PIXEL_MASK : `<svg viewBox="-4 -4 108 64" aria-hidden="true">
  <path transform="translate(4 3)" d="M4 22 Q14 2 36 10 Q50 16 64 10 Q86 2 96 22 Q94 48 70 47 Q56 46 50 36 Q44 46 30 47 Q6 48 4 22Z" fill="${PINK}"/>
  <g filter="url(#rough)"><path d="M4 22 Q14 2 36 10 Q50 16 64 10 Q86 2 96 22 Q94 48 70 47 Q56 46 50 36 Q44 46 30 47 Q6 48 4 22Z" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="30" cy="27" rx="10" ry="7" fill="${INK}"/><ellipse cx="70" cy="27" rx="10" ry="7" fill="${INK}"/></g></svg>`;
