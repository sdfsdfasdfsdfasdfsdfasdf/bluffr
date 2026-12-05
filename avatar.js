// Little blob characters, drawn as SVG. `hat` picks an accessory, `mood` the face.
const INK = "#1b0f2e";

const HAT_NAMES = ["Plain", "Masquerade", "Top hat", "Bow", "Specs", "Crown", "Beanie", "Headphones", "Mustache", "Party hat"];
export { HAT_NAMES };

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `rgb(${c.join(",")})`;
}

const MOUTHS = {
  happy: `<path d="M41 66 Q50 75 59 66" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  grin: `<path d="M39 64 Q50 80 61 64 Z" fill="${INK}"/><path d="M44 70 Q50 74 56 70" fill="#ff7a9c"/>`,
  sly: `<path d="M41 68 Q53 71 60 63" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  sad: `<path d="M42 71 Q50 63 58 71" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  shock: `<ellipse cx="50" cy="69" rx="5" ry="6.5" fill="${INK}"/>`,
  think: `<path d="M43 68 L57 66" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
};

function eyes(mood) {
  const look = mood === "sly" ? 2.5 : mood === "think" ? -1.5 : 0;
  const up = mood === "think" ? -2.5 : 0;
  const lid = mood === "sly" ? `<path d="M29 44 h18 v5 h-18z M53 44 h18 v5 h-18z" fill="currentColor"/>` : "";
  const brows = mood === "sad" || mood === "shock"
    ? `<path d="M31 37 L44 33 M69 37 L56 33" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` : "";
  return `<g class="eyes">
    <ellipse cx="38" cy="50" rx="7.5" ry="8.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="62" cy="50" rx="7.5" ry="8.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="${39 + look}" cy="${51 + up}" r="3.8" fill="${INK}"/><circle cx="${63 + look}" cy="${51 + up}" r="3.8" fill="${INK}"/>
    <circle cx="${40.5 + look}" cy="${49.2 + up}" r="1.3" fill="#fff"/><circle cx="${64.5 + look}" cy="${49.2 + up}" r="1.3" fill="#fff"/>
    ${lid}</g>${brows}`;
}

// [drawn before the eyes, drawn after]
function accessory(h) {
  switch (h) {
    case 1: return [`<path d="M19 46 Q27 34 41 39 Q50 43 59 39 Q73 34 81 46 Q79 61 63 60 Q54 59 50 53 Q46 59 37 60 Q21 61 19 46Z" fill="#7b2ff2" stroke="${INK}" stroke-width="3"/>
      <circle cx="24" cy="47" r="2" fill="#ffc93c"/><circle cx="76" cy="47" r="2" fill="#ffc93c"/><path d="M81 44 Q92 30 90 18" fill="none" stroke="#ff4f9a" stroke-width="3" stroke-linecap="round"/>`, ""];
    case 2: return ["", `<path d="M30 16 h40 l-3 -26 h-34z" fill="#2a1d3d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="31" y="5" width="38" height="7" fill="#ff4f9a"/><ellipse cx="50" cy="17" rx="29" ry="6" fill="#2a1d3d" stroke="${INK}" stroke-width="3"/>`];
    case 3: return ["", `<g transform="translate(70 18) rotate(18)"><path d="M0 0 L-15 -9 L-15 9Z M0 0 L15 -9 L15 9Z" fill="#ff4f9a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle r="4.5" fill="#ff86b8" stroke="${INK}" stroke-width="2.5"/></g>`];
    case 4: return ["", `<g fill="rgba(255,255,255,.18)" stroke="${INK}" stroke-width="3.5"><circle cx="38" cy="50" r="11"/><circle cx="62" cy="50" r="11"/></g><path d="M49 49 h2" stroke="${INK}" stroke-width="3.5"/>`];
    case 5: return ["", `<path d="M32 18 L30 -2 L41 8 L50 -6 L59 8 L70 -2 L68 18Z" fill="#ffc93c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="10" r="3" fill="#ff4f9a"/>`];
    case 6: return ["", `<path d="M22 28 Q24 2 50 2 Q76 2 78 28Z" fill="#2fd3c4" stroke="${INK}" stroke-width="3"/><rect x="20" y="24" width="60" height="9" rx="4.5" fill="#1fa99c" stroke="${INK}" stroke-width="3"/><circle cx="50" cy="-1" r="7" fill="#fff6e8" stroke="${INK}" stroke-width="3"/>`];
    case 7: return ["", `<path d="M16 50 Q14 6 50 6 Q86 6 84 50" fill="none" stroke="${INK}" stroke-width="5"/><rect x="8" y="40" width="14" height="22" rx="6" fill="#ff4f9a" stroke="${INK}" stroke-width="3"/><rect x="78" y="40" width="14" height="22" rx="6" fill="#ff4f9a" stroke="${INK}" stroke-width="3"/>`];
    case 8: return ["", `<path d="M50 63 Q42 58 34 64 Q38 70 46 66 Q49 64 50 63 Q51 64 54 66 Q62 70 66 64 Q58 58 50 63Z" fill="#4a2c1d" stroke="${INK}" stroke-width="2"/>`];
    case 9: return ["", `<g transform="rotate(-14 50 14)"><path d="M36 18 L50 -16 L64 18Z" fill="#ffc93c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M41 6 L59 6 M45 -4 L55 -4" stroke="#ff4f9a" stroke-width="4"/><circle cx="50" cy="-17" r="5" fill="#2fd3c4" stroke="${INK}" stroke-width="2.5"/></g>`];
    default: return ["", ""];
  }
}

export function avatar(color, hat = 0, mood = "happy") {
  const [under, over] = accessory(hat);
  const mouth = hat === 8 && mood === "happy" ? "" : MOUTHS[mood] || MOUTHS.happy;
  return `<svg class="blob" viewBox="-6 -22 112 124" aria-hidden="true" style="color:${color}">
    <ellipse class="shadow" cx="50" cy="96" rx="30" ry="5" fill="rgba(0,0,0,.35)"/>
    <g class="body">
      <path d="M50 14 C80 14 90 38 90 62 C90 86 74 94 50 94 C26 94 10 86 10 62 C10 38 20 14 50 14Z" fill="${color}" stroke="${INK}" stroke-width="3.5"/>
      <path d="M17 66 C20 86 36 91 50 91 C64 91 80 86 83 66 C74 80 26 80 17 66Z" fill="${shade(color, -0.22)}"/>
      <ellipse cx="33" cy="30" rx="10" ry="6" transform="rotate(-25 33 30)" fill="#fff" opacity=".45"/>
      <ellipse cx="27" cy="63" rx="6" ry="3.5" fill="#ff6f9f" opacity=".45"/><ellipse cx="73" cy="63" rx="6" ry="3.5" fill="#ff6f9f" opacity=".45"/>
      ${under}${eyes(mood)}${mouth}${over}
    </g>
  </svg>`;
}

// the mask used as the game's logo and for the Bluffr
export const MASK = `<svg viewBox="0 0 100 60" aria-hidden="true"><path d="M4 22 Q14 2 36 10 Q50 16 64 10 Q86 2 96 22 Q94 48 70 47 Q56 46 50 36 Q44 46 30 47 Q6 48 4 22Z" fill="#7b2ff2" stroke="#1b0f2e" stroke-width="4"/>
  <ellipse cx="30" cy="27" rx="10" ry="7" fill="#1b0f2e"/><ellipse cx="70" cy="27" rx="10" ry="7" fill="#1b0f2e"/>
  <circle cx="12" cy="22" r="3" fill="#ffc93c"/><circle cx="88" cy="22" r="3" fill="#ffc93c"/><circle cx="50" cy="20" r="3" fill="#ffc93c"/></svg>`;
