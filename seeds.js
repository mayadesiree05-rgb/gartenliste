// Sorten und SVG-Zeichnungen. Jede Zeichnung: draw(stage) -> SVG-Innenleben (viewBox 0 0 100 100, Boden bei y=72)
// stage: 0 Samen, 1 Keimling, 2 Pflanze, 3 fast reif, 4 reif (geerntet werden kann)
// Blätter liegen in <g class="lf l|r">, Köpfe/Kronen in <g class="hd"> – so können sie bei Warnung hängen.
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

const C = { leaf: "#58a63f", leaf2: "#3f8530", soil: "#8a5a2b", stem: "#4a8f35" };

// Blatt: Ansatz (x,y), Länge, Breite, Winkel von der Senkrechten (negativ = links)
function leaf(x, y, len, wid, ang, col = C.leaf) {
  const a = ang * Math.PI / 180;
  const cx = x + Math.sin(a) * len / 2, cy = y - Math.cos(a) * len / 2;
  const rot = Math.atan2(-Math.cos(a), Math.sin(a)) * 180 / Math.PI;
  return `<g class="lf ${ang < 0 ? "l" : "r"}" style="transform-origin:${x}px ${y}px">` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${len / 2}" ry="${wid}" transform="rotate(${rot} ${cx} ${cy})" fill="${col}"/>` +
    `<path d="M${x} ${y} L${x + Math.sin(a) * len * .95} ${y - Math.cos(a) * len * .95}" stroke="${C.leaf2}" stroke-width="1" opacity=".6"/></g>`;
}
const sparkle = (x, y, s = 1) =>
  `<path class="spark" d="M${x} ${y - 5 * s} L${x + 1.6 * s} ${y - 1.6 * s} L${x + 5 * s} ${y} L${x + 1.6 * s} ${y + 1.6 * s} L${x} ${y + 5 * s} L${x - 1.6 * s} ${y + 1.6 * s} L${x - 5 * s} ${y} L${x - 1.6 * s} ${y - 1.6 * s}Z" fill="#ffe27a"/>`;
const seedDot = `<ellipse cx="50" cy="73" rx="10" ry="4" fill="#6f4520"/><ellipse cx="50" cy="70" rx="3.2" ry="2.2" fill="#ead7a2"/>`;

const SEEDS = {
  radish: {
    name: "Radieschen", label: "30 Minuten", ms: 30 * MIN, pack: "#f3c6d0",
    draw(s) {
      if (s === 0) return seedDot;
      if (s === 1) return `<path d="M50 72 V60" stroke="${C.stem}" stroke-width="2.5" stroke-linecap="round"/>` +
        leaf(50, 61, 11, 4, -55) + leaf(50, 61, 11, 4, 55);
      if (s === 2) return leaf(50, 70, 20, 5, -60) + leaf(50, 70, 22, 5.5, -22) + leaf(50, 70, 22, 5.5, 22) + leaf(50, 70, 20, 5, 60) +
        `<path d="M44 72 A6 6 0 0 1 56 72Z" fill="#d83a5a"/>`;
      if (s === 3) return leaf(50, 68, 28, 6.5, -65) + leaf(50, 68, 31, 7, -28) + leaf(50, 68, 31, 7, 28) + leaf(50, 68, 28, 6.5, 65) +
        `<path d="M40 72 A10 9 0 0 1 60 72Z" fill="#d83a5a"/><path d="M45 66 q5 -3 10 0" stroke="#f08aa0" stroke-width="1.5" fill="none"/>`;
      // reif: Radieschen liegt gezogen da
      return leaf(50, 52, 30, 6.5, -50) + leaf(50, 52, 34, 7, -18) + leaf(50, 52, 34, 7, 18) + leaf(50, 52, 30, 6.5, 50) +
        `<path d="M50 90 q-1 5 1 8" stroke="#f3e6e6" stroke-width="2" fill="none" stroke-linecap="round"/>` +
        `<path d="M50 54 C30 54 30 82 50 92 C70 82 70 54 50 54Z" fill="#d83a5a"/>` +
        `<path d="M50 80 C46 86 49 91 50 92 C51 91 54 86 50 80Z" fill="#f3e6e6"/>` +
        `<ellipse cx="42" cy="66" rx="3" ry="6" fill="#fff" opacity=".35"/>` + sparkle(24, 40) + sparkle(78, 46, .8);
    }
  },

  lettuce: {
    name: "Salatkopf", label: "1 Stunde", ms: HOUR, pack: "#d4efb0",
    draw(s) {
      const L1 = "#6bbf45", L2 = "#8fd05a", L3 = "#b4e47a", D = "#4f9e36";
      if (s === 0) return seedDot;
      if (s === 1) return `<path d="M50 72 V63" stroke="${C.stem}" stroke-width="2.2" stroke-linecap="round"/>` + leaf(50, 64, 11, 4, -55, L2) + leaf(50, 64, 11, 4, 55, L2);
      if (s === 2) return leaf(50, 71, 19, 5.5, -68, L1) + leaf(50, 71, 19, 5.5, 68, L1) + leaf(50, 71, 17, 5, -32, L2) + leaf(50, 71, 17, 5, 32, L2) +
        `<ellipse cx="50" cy="69" rx="5" ry="4" fill="${L3}"/>`;
      if (s === 3) return leaf(50, 72, 28, 7, -70, D) + leaf(50, 72, 28, 7, 70, D) + leaf(50, 72, 27, 7, -38, L1) + leaf(50, 72, 27, 7, 38, L1) + leaf(50, 72, 22, 6, -12, L2) + leaf(50, 72, 22, 6, 12, L2) +
        `<ellipse cx="50" cy="63" rx="9" ry="9" fill="${L3}"/>`;
      // reif: dicker Salatkopf
      return leaf(50, 80, 36, 9, -75, D) + leaf(50, 80, 36, 9, 75, D) +
        `<path d="M44 84 h12 l-1.5 9 h-9z" fill="#efe2c0"/>` +
        `<g class="hd" style="transform-origin:50px 84px"><ellipse cx="50" cy="62" rx="27" ry="23" fill="${L1}"/><ellipse cx="38" cy="60" rx="14" ry="18" fill="${L2}"/><ellipse cx="62" cy="60" rx="14" ry="18" fill="${L2}"/>` +
        `<ellipse cx="50" cy="56" rx="14" ry="18" fill="${L3}"/><path d="M50 40 V74 M40 46 Q43 60 46 74 M60 46 Q57 60 54 74" stroke="${D}" stroke-width="1.2" fill="none" opacity=".55"/>` +
        `<ellipse cx="41" cy="50" rx="3" ry="6" fill="#fff" opacity=".3"/></g>` + sparkle(20, 40) + sparkle(82, 44, .8);
    }
  },

  carrot: {
    name: "Karotte", label: "3 Stunden", ms: 3 * HOUR, pack: "#fbd3a0",
    draw(s) {
      const fern = (y, k) => leaf(50, y, 20 * k, 3, -30) + leaf(50, y, 24 * k, 3, 0) + leaf(50, y, 20 * k, 3, 30) + leaf(50, y, 16 * k, 2.6, -62) + leaf(50, y, 16 * k, 2.6, 62);
      if (s === 0) return seedDot;
      if (s === 1) return `<path d="M50 72 V62" stroke="${C.stem}" stroke-width="2" stroke-linecap="round"/>` + leaf(50, 63, 12, 2.2, -35) + leaf(50, 63, 12, 2.2, 35);
      if (s === 2) return fern(70, 1) + `<path d="M45 72 A5 4 0 0 1 55 72Z" fill="#f39a2b"/>`;
      if (s === 3) return fern(69, 1.35) + `<path d="M41 72 A9 7 0 0 1 59 72Z" fill="#f08a1c"/><path d="M45 69 q5 -2 10 0" stroke="#fbc16b" stroke-width="1.5" fill="none"/>`;
      return fern(50, 1.3) + `<path d="M38 52 Q50 48 62 52 Q58 78 50 96 Q42 78 38 52Z" fill="#f08a1c"/>` +
        `<path d="M42 62 h7 M52 72 h6 M45 80 h5" stroke="#c96a0d" stroke-width="1.5" stroke-linecap="round"/>` +
        `<ellipse cx="44" cy="58" rx="2.5" ry="5" fill="#fff" opacity=".3"/>` + sparkle(24, 42) + sparkle(78, 48, .8);
    }
  },

  sunflower: {
    name: "Sonnenblume", label: "1 Tag", ms: DAY, pack: "#fbe58a",
    draw(s) {
      const petals = (cx, cy, r, n, col) => Array.from({ length: n }, (_, i) => {
        const a = i * 360 / n;
        return `<ellipse cx="${cx}" cy="${cy - r}" rx="${r * .32}" ry="${r * .55}" transform="rotate(${a} ${cx} ${cy})" fill="${col}"/>`;
      }).join("");
      if (s === 0) return seedDot;
      if (s === 1) return `<path d="M50 72 V56" stroke="${C.stem}" stroke-width="3" stroke-linecap="round"/>` + leaf(50, 58, 11, 4, -60) + leaf(50, 58, 11, 4, 60);
      if (s === 2) return `<path d="M50 72 V34" stroke="${C.stem}" stroke-width="4" stroke-linecap="round"/>` + leaf(50, 62, 20, 6, -65) + leaf(50, 52, 18, 5.5, 62) +
        `<g class="hd" style="transform-origin:50px 40px"><ellipse cx="50" cy="32" rx="8" ry="9" fill="#58a63f"/><path d="M42 28 q8 -9 16 0" fill="#3f8530"/></g>`;
      if (s === 3) return `<path d="M50 72 V26" stroke="${C.stem}" stroke-width="4.5" stroke-linecap="round"/>` + leaf(50, 64, 24, 7, -65) + leaf(50, 52, 22, 6.5, 62) + leaf(50, 42, 17, 5, -58) +
        `<g class="hd" style="transform-origin:50px 36px">${petals(50, 22, 14, 10, "#f2d34b")}<circle cx="50" cy="22" r="9" fill="#a8741a"/><path d="M38 14 q4 -4 8 -4" stroke="#fff" opacity=".4" fill="none"/></g>`;
      return `<path d="M50 94 V30" stroke="${C.stem}" stroke-width="5" stroke-linecap="round"/>` + leaf(50, 78, 26, 7, -65) + leaf(50, 62, 24, 6.5, 62) + leaf(50, 48, 19, 5, -58) +
        `<g class="hd" style="transform-origin:50px 40px">${petals(50, 24, 20, 14, "#ffd23a")}${petals(50, 24, 17, 14, "#f6b81c")}<circle cx="50" cy="24" r="12" fill="#7a4b14"/>` +
        `<circle cx="46" cy="21" r="1.4" fill="#4d2e0b"/><circle cx="54" cy="21" r="1.4" fill="#4d2e0b"/><path d="M45 27 q5 4 10 0" stroke="#4d2e0b" stroke-width="1.5" fill="none" stroke-linecap="round"/></g>` + sparkle(14, 20) + sparkle(86, 30, .8);
    }
  },

  pumpkin: {
    name: "Kürbis", label: "3 Tage", ms: 3 * DAY, pack: "#f8c58a",
    draw(s) {
      const big = (x, y, r, ang) => leaf(x, y, r * 2, r * .85, ang, "#4b9a38");
      const pump = (cx, cy, rx, ry) => `<ellipse cx="${cx - rx * .55}" cy="${cy}" rx="${rx * .55}" ry="${ry}" fill="#e8861c"/><ellipse cx="${cx + rx * .55}" cy="${cy}" rx="${rx * .55}" ry="${ry}" fill="#e8861c"/>` +
        `<ellipse cx="${cx}" cy="${cy}" rx="${rx * .55}" ry="${ry}" fill="#f39a2b"/><path d="M${cx - rx * .3} ${cy - ry * .8} Q${cx - rx * .45} ${cy} ${cx - rx * .3} ${cy + ry * .8} M${cx + rx * .3} ${cy - ry * .8} Q${cx + rx * .45} ${cy} ${cx + rx * .3} ${cy + ry * .8}" stroke="#c46a0e" stroke-width="1.4" fill="none"/>` +
        `<path d="M${cx} ${cy - ry} q1 -7 5 -9" stroke="#4a7a2a" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
      if (s === 0) return seedDot;
      if (s === 1) return `<path d="M50 72 V62" stroke="${C.stem}" stroke-width="2.5" stroke-linecap="round"/>` + leaf(50, 63, 13, 5.5, -60, "#4b9a38") + leaf(50, 63, 13, 5.5, 60, "#4b9a38");
      if (s === 2) return `<path d="M50 72 Q62 66 78 70" stroke="${C.stem}" stroke-width="2.5" fill="none" stroke-linecap="round"/>` + big(50, 70, 13, -50) + big(50, 70, 14, 15) + big(66, 69, 10, 55) +
        `<circle cx="30" cy="72" r="0"/>`;
      if (s === 3) return `<path d="M22 72 Q50 62 82 70" stroke="${C.stem}" stroke-width="3" fill="none" stroke-linecap="round"/>` + big(34, 70, 15, -45) + big(50, 68, 16, 8) + big(70, 69, 14, 50) +
        pump(52, 70, 12, 8).replace(/#f39a2b/g, "#9bc04a").replace(/#e8861c/g, "#7fae3c");
      return `<path d="M14 80 Q50 70 88 78" stroke="${C.stem}" stroke-width="3" fill="none" stroke-linecap="round"/>` + big(24, 74, 13, -55) + big(80, 72, 13, 50) + big(52, 50, 13, -8) +
        pump(50, 72, 28, 20) + sparkle(18, 40) + sparkle(84, 44, .8);
    }
  },

  apple: {
    name: "Apfelbaum", label: "2 Wochen", ms: 14 * DAY, pack: "#c9e6a6",
    draw(s) {
      const apple = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8352f"/><path d="M${x} ${y - r} q1 -3 3 -3" stroke="#4a7a2a" stroke-width="1.2" fill="none"/><circle cx="${x - r * .35}" cy="${y - r * .3}" r="${r * .25}" fill="#fff" opacity=".4"/>`;
      const crown = (cx, cy, r) => `<circle cx="${cx - r * .6}" cy="${cy + r * .2}" r="${r * .7}" fill="#4b9a38"/><circle cx="${cx + r * .6}" cy="${cy + r * .2}" r="${r * .7}" fill="#4b9a38"/><circle cx="${cx}" cy="${cy - r * .3}" r="${r * .85}" fill="#58a63f"/><circle cx="${cx - r * .25}" cy="${cy - r * .5}" r="${r * .3}" fill="#7bc25a" opacity=".7"/>`;
      if (s === 0) return seedDot;
      if (s === 1) return `<path d="M50 72 V56" stroke="#7b5230" stroke-width="2.5" stroke-linecap="round"/>` + leaf(50, 58, 10, 4, -55) + leaf(50, 58, 10, 4, 55);
      if (s === 2) return `<path d="M50 72 V42" stroke="#7b5230" stroke-width="4" stroke-linecap="round"/>` + leaf(50, 52, 16, 5, -60) + leaf(50, 46, 16, 5, 60) + leaf(50, 42, 14, 5, -25) + leaf(50, 42, 14, 5, 25);
      if (s === 3) return `<path d="M44 74 L46 40 H54 L56 74Z" fill="#7b5230"/><g class="hd" style="transform-origin:50px 44px">${crown(50, 30, 22)}</g>` + leaf(50, 56, 14, 4.5, -62) + leaf(50, 52, 14, 4.5, 62);
      return `<path d="M42 90 L45 50 H55 L58 90Z" fill="#7b5230"/><path d="M45 62 L36 54 M55 58 L64 50" stroke="#7b5230" stroke-width="3" stroke-linecap="round"/>` +
        `<g class="hd" style="transform-origin:50px 50px">${crown(50, 32, 28)}${apple(36, 38)}${apple(62, 30)}${apple(52, 46)}${apple(70, 44, 3.6)}${apple(30, 28, 3.6)}</g>` + sparkle(12, 24) + sparkle(88, 18, .8);
    }
  }
};
const SEED_ORDER = ["radish", "lettuce", "carrot", "sunflower", "pumpkin", "apple"];

function plantSVG(type, stage, cls = "") {
  return `<svg viewBox="0 0 100 100" class="plant ${cls}" aria-hidden="true">${SEEDS[type].draw(stage)}</svg>`;
}
