/** Portraits drawn entirely from clipped CSS boxes on a 100×100 grid, back to front. */
type Shape = [fill: string, points: string, className?: string];

function draw(className: string, shapes: Shape[]): HTMLElement {
  const face = document.createElement('div');
  face.className = `mc-face ${className}`;
  for (const [fill, points, shapeClass] of shapes) {
    const s = document.createElement('i');
    if (shapeClass) s.className = shapeClass;
    s.style.background = fill;
    s.style.clipPath = `polygon(${points
      .split(' ')
      .map((p) => p.split(',').map((n) => `${n}%`).join(' '))
      .join(',')})`;
    face.appendChild(s);
  }
  return face;
}

const SKIN = '#e9a878';
const SKIN_SHADE = '#c97f5a';
const HAIR = '#12b5a6';
const HAIR_DARK = '#0a7f80';
const HAIR_LIGHT = '#6ff2dc';
const INK = '#1d0b33';

/** Teal pompadour, satin tour jacket, headset. */
export function rexPortrait(): HTMLElement {
  return draw('mc-face-rex', [
    // Satin jacket, sheen, shirt.
    ['#ff8a1f', '4,100 10,82 34,73 66,73 90,82 96,100'],
    ['#ffc04d', '14,100 19,83 30,78 25,100'],
    ['#ffe14d', '34,73 50,96 44,100 27,100'],
    ['#ffe14d', '66,73 50,96 56,100 73,100'],
    ['#fff', '40,72 60,72 50,94'],
    // Neck, ear, face.
    [SKIN_SHADE, '40,60 61,60 61,75 50,84 40,75'],
    [SKIN_SHADE, '25,46 32,44 32,58 27,57'],
    [SKIN, '30,34 70,34 72,54 66,68 55,76 46,76 35,68 30,54'],
    [SKIN_SHADE, '70,34 72,54 66,68 55,76 60,64 64,50 62,34'],
    // Pompadour: short sides and sideburns, then a tall front roll standing up off the hairline.
    [HAIR_DARK, '27,56 25,36 30,24 42,22 38,34 35,42 33,56'],
    [HAIR_DARK, '72,52 74,36 71,24 62,24 66,34 69,42'],
    [HAIR, '29,30 27,18 34,8 46,3 60,1 74,3 83,10 84,19 78,27 70,31 62,35 52,33 42,35 35,38'],
    [HAIR_DARK, '46,31 56,28 66,22 70,15 76,17 77,23 70,31 62,35 52,33'],
    [HAIR_LIGHT, '36,13 47,7 61,5 72,7 78,12 66,10 53,11 41,17'],
    [HAIR_LIGHT, '34,27 42,19 54,15 64,14 54,19 44,25 37,32'],
    // Worried brows, eyes, nose, mouth.
    [HAIR_DARK, '38,46 48,41 49,44 39,49'],
    [HAIR_DARK, '55,41 66,46 65,49 54,44'],
    ['#fff', '39,50 48,48 49,55 41,56'],
    ['#fff', '55,48 64,50 63,56 55,55'],
    [INK, '43,49 47,49 47,55 43,56', 'mc-eye'],
    [INK, '56,49 60,49 60,56 56,55', 'mc-eye'],
    [SKIN_SHADE, '51,52 55,61 49,61'],
    [INK, '43,65 60,65 57,71 47,71', 'mc-mouth'],
    // Headset: band over the hair, cup, boom, mic.
    ['#3a2160', '23,46 18,22 22,20 28,44'],
    ['#ff2e93', '19,42 31,42 33,60 21,60'],
    ['#ffd1e6', '22,45 27,45 28,56 24,56'],
    ['#3a2160', '25,58 29,58 40,72 38,74'],
    ['#ff2e93', '37,70 45,70 45,76 37,76'],
  ]);
}

/** A face only in the loosest sense: a floating prism at rest, ringed by a level meter, with another for a voice. */
export function synthiaPortrait(): HTMLElement {
  const halo = Array.from({ length: 15 }, (_, i): Shape => {
    const angle = ((i - 7) / 7) * 2.2;
    const outer = i % 2 ? 43 : 48;
    const at = (r: number, side: number) =>
      `${(50 + r * Math.sin(angle) + side * Math.cos(angle)).toFixed(1)},${(52 - r * Math.cos(angle) + side * Math.sin(angle)).toFixed(1)}`;
    const points = [at(37, -2), at(outer, -2), at(outer, 2), at(37, 2)].join(' ');
    return [i % 2 ? '#ff7ad1' : '#35e6ff', points, 'mc-halo'];
  });
  const face = draw('mc-face-synthia', [
    ...halo,
    // Faceted prism.
    ['#e6fdff', '50,20 66,26 50,38 34,26'],
    ['#9beeff', '34,26 50,38 50,56 25,46'],
    ['#b9f5ff', '66,26 75,46 50,56 50,38'],
    ['#6fd0ff', '25,46 50,56 50,66 30,66'],
    ['#86dcff', '75,46 70,66 50,66 50,56'],
    ['#9a9cff', '30,66 50,66 50,88 40,81'],
    ['#b3a6ff', '70,66 60,81 50,88 50,66'],
    // Lowered, untroubled eyes.
    ['#2a1470', '31,49 35,53 40,54 45,52 46,54 40,58 34,56', 'mc-lens'],
    ['#2a1470', '69,49 65,53 60,54 55,52 54,54 60,58 66,56', 'mc-lens'],
    ['#ff7ad1', '50,27 53,32 50,37 47,32'],
  ]);
  const meter = document.createElement('div');
  meter.className = 'mc-meter';
  for (let i = 0; i < 5; i++) meter.appendChild(document.createElement('b'));
  face.appendChild(meter);
  return face;
}
