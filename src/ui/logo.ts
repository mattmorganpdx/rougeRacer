/** The ROUGE RACER wordmark: our own chunky letterforms as polygons, so it looks the same without any font. */

/** [advance width, outline and counters] on a 100-high grid. The O's counter is a star. */
const GLYPHS: Record<string, [number, string]> = {
  R: [80, 'M0 0H60L78 16V46L64 60L82 100H50L37 66H30V100H0ZM30 24V44H44L49 39V29L44 24Z'],
  O: [80, `M18 0H62L80 18V82L62 100H18L0 82V18Z${star(40, 51, 25, 11, 5)}`],
  U: [80, 'M0 0H30V67L36 73H44L50 67V0H80V82L62 100H18L0 82Z'],
  G: [80, 'M18 0H78L72 26H36L30 32V68L36 74H50V62H40V42H80V100H18L0 82V18Z'],
  E: [70, 'M0 0H72L66 26H30V38H62V61H30V74H70V100H0Z'],
  A: [84, 'M27 0H57L84 100H53L49 82H35L31 100H0ZM38 60H46L42 38Z'],
  C: [74, 'M18 0H78L72 26H36L30 32V68L36 74H74L70 100H18L0 82V18Z'],
};
const GAP = 7;

function star(cx: number, cy: number, outer: number, inner: number, points: number): string {
  const at = (i: number) => {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / points;
    return `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`;
  };
  return `M${Array.from({ length: points * 2 }, (_, i) => at(i)).join('L')}Z`;
}

function word(id: string, text: string): string {
  let x = 0;
  const paths = [...text].map((ch) => {
    const [width, d] = GLYPHS[ch];
    const path = `<path transform="translate(${x})" d="${d}"/>`;
    x += width + GAP;
    return path;
  });
  return `<g id="${id}" fill-rule="evenodd" stroke-linejoin="round">${paths.join('')}</g>`;
}

/** Back to front: a stepped extrusion, a white keyline, then the banded face. */
function layers(id: string, face: string): string {
  const extrusion = [14, 12, 10, 8, 6, 4]
    .map((d) => `<use href="#${id}" x="${d}" y="${d}" fill="#1a0833" stroke="#1a0833" stroke-width="13"/>`)
    .join('');
  return `${extrusion}
    <use href="#${id}" fill="#35e6ff" stroke="#35e6ff" stroke-width="13"/>
    <use href="#${id}" fill="#1a0833" stroke="#1a0833" stroke-width="6"/>
    <use href="#${id}" fill="url(#${face})"/>`;
}

const band = (offset: number, from: string, to: string) =>
  `<stop offset="${offset}" stop-color="${from}"/><stop offset="${offset}" stop-color="${to}"/>`;

export function logo(): SVGSVGElement {
  const holder = document.createElement('div');
  holder.innerHTML = `
<svg class="rr-logo" viewBox="0 0 640 312" role="img" aria-label="Rouge Racer">
  <defs>
    ${word('rr-rouge', 'ROUGE')}${word('rr-racer', 'RACER')}
    <linearGradient id="rr-hot" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
      ${band(0.16, '#ffffff', '#ffb3dc')}${band(0.42, '#ffb3dc', '#ff62b4')}${band(0.68, '#ff62b4', '#ff2e93')}
    </linearGradient>
    <linearGradient id="rr-sun" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
      ${band(0.16, '#ffffff', '#fff3a6')}${band(0.42, '#fff3a6', '#ffe14d')}${band(0.68, '#ffe14d', '#ff9a2e')}
    </linearGradient>
  </defs>
  <g class="rr-burst">
    <path d="${star(330, 150, 215, 120, 16)}" fill="#1a0833" transform="translate(9 9)"/>
    <path d="${star(330, 150, 215, 120, 16)}" fill="#7a2cd6"/>
    <path d="${star(330, 150, 176, 98, 16)}" fill="#ff2e93"/>
  </g>
  <path d="M28 292L600 250L628 262L560 276L610 282L300 300L70 306Z" fill="#1a0833" transform="translate(7 7)"/>
  <path d="M28 292L600 250L628 262L560 276L610 282L300 300L70 306Z" fill="#ff2e93"/>
  <path d="M90 291L560 259L520 267L180 291Z" fill="#ffb3dc"/>
  <g transform="translate(66 30) skewX(-12)">${layers('rr-rouge', 'rr-hot')}</g>
  <g transform="translate(118 146) scale(1.1) skewX(-12)">${layers('rr-racer', 'rr-sun')}</g>
  <g fill="#fff">
    <path class="rr-twinkle" d="${star(496, 34, 30, 6, 4)}"/>
    <path class="rr-twinkle" d="${star(88, 176, 22, 5, 4)}"/>
    <path class="rr-twinkle" d="${star(590, 214, 24, 5, 4)}"/>
  </g>
</svg>`;
  return holder.firstElementChild as SVGSVGElement;
}
