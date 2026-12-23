/**
 * The cast as flat-colour portraits in the manner of the MC cards (`src/mc/portraits.ts`): polygons on a 100×100 grid,
 * back to front. These are SVG, because the big hair has to be able to burst out of the frame.
 */
type Shape = [fill: string, points: string, className?: string];
type Skin = [light: string, shade: string, blush: string];

const INK = '#1d0b33';
const WHITE = '#fff';

const PEACH: Skin = ['#ffcfa8', '#e79a78', '#ff8f8f'];
const TAN: Skin = ['#dd9a63', '#b06a40', '#e0694f'];
const BROWN: Skin = ['#9c5f3c', '#6f3d28', '#c04f45'];
const DEEP: Skin = ['#7a4630', '#53291f', '#a8403f'];
const OLIVE: Skin = ['#e8b57e', '#bd8252', '#ee7a62'];
const PALE: Skin = ['#ffe0cf', '#e0a59a', '#ff7f9c'];

const map = (points: string, to: (x: number, y: number) => [number, number]): string =>
  points
    .split(' ')
    .map((p) => to(...(p.split(',').map(Number) as [number, number])).map((n) => +n.toFixed(1)).join(','))
    .join(' ');

/** The same shape on the other side of the face. */
const mirror = (points: string): string => map(points, (x, y) => [100 - x, y]);
const pair = (fill: string, points: string, className?: string): Shape[] => [
  [fill, points, className],
  [fill, mirror(points), className],
];

/** A ragged-edged ellipse of `n` lobes, `depth` deep: curls and clouds. */
function puff(cx: number, cy: number, rx: number, ry: number, n: number, depth: number, turn = 0): string {
  return Array.from({ length: n * 4 }, (_, i) => {
    const angle = ((i + turn) / (n * 4)) * Math.PI * 2;
    const r = 1 - depth * [1, 0.25, 0, 0.25][i % 4];
    return `${(cx + rx * r * Math.sin(angle)).toFixed(1)},${(cy - ry * r * Math.cos(angle)).toFixed(1)}`;
  }).join(' ');
}

/** A crescent: the light catching a curl. */
function curl(cx: number, cy: number, r: number): string {
  const arc = (radius: number, dy: number) =>
    [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t) => `${(cx + r * Math.sin(t * 1.5)).toFixed(1)},${(cy + dy - radius * Math.cos(t * 1.5)).toFixed(1)}`);
  return [...arc(r, 0), ...arc(r * 0.45, 0).reverse()].join(' ');
}

function star(cx: number, cy: number, r: number, turn = 0): string {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * Math.PI * 2 + turn;
    const at = i % 2 ? r * 0.45 : r;
    return `${(cx + at * Math.sin(angle)).toFixed(1)},${(cy - at * Math.cos(angle)).toFixed(1)}`;
  }).join(' ');
}

/** Neck, ears and a face with its far side in shade. */
const head = ([light, shade, blush]: Skin): Shape[] => [
  [shade, '41,66 60,66 61,82 50,92 40,82'],
  ...pair(shade, '26,49 32,47 33,61 28,60'),
  [light, '29,36 71,36 72,56 67,69 55,79 46,79 34,69 28,56'],
  [shade, '71,36 72,56 67,69 55,79 61,67 66,53 64,36'],
  [blush, '31,60 40,63 37,67 33,66'],
  [blush, '69,60 61,63 63,67 67,66'],
  [shade, '51,55 55,63 49,63'],
];

interface Look {
  lid: string;
  iris: string;
  brow: string;
  /** Height of the brows at the nose and at the temple. */
  browIn: number;
  browOut: number;
  /** How far down the lids have come, 0 to 5. */
  bored?: number;
}

const eyes = ({ lid, iris, brow, browIn, browOut, bored = 0 }: Look): Shape[] => [
  ...pair(lid, '31,49 35,43.5 44,43.5 48.5,49 47,51 34,52'),
  ...pair(WHITE, '35,50 47,49 47.5,56 44,58.5 38,58'),
  [iris, '40,49 46,49 46,57.5 41,58', 'rr-iris'],
  [INK, '42,51 45,51 45,56 42.5,56', 'rr-iris'],
  [WHITE, '41,50.5 43.2,50.5 43.2,53 41,53', 'rr-iris'],
  [iris, '55,49 61,49 60,58 55,57.5', 'rr-iris'],
  [INK, '56,51 59,51 58.5,56 56,56', 'rr-iris'],
  [WHITE, '55.5,50.5 57.7,50.5 57.7,53 55.5,53', 'rr-iris'],
  ...(bored ? pair(lid, `34,48 48,48 48,${50 + bored} 34,${51 + bored}`) : []),
  ...pair(INK, `29,${46 + bored} 35,${48.5 + bored} 48,${47.5 + bored} 48.5,${50 + bored} 36,${51 + bored} 32,${50 + bored}`),
  ...pair(brow, `32,${browOut} 41,${(browIn + browOut) / 2 - 1.6} 47,${browIn} 47,${browIn + 3} 41,${(browIn + browOut) / 2 + 1.4}`),
];

const GRIN = (lip: string): Shape[] => [
  [lip, '39,65.5 45,66.5 50,67.5 55,66.5 61,65.5 57,74 50,76 43,74'],
  [INK, '42,67.2 50,68.6 58,67.2 55,72.6 50,74 45,72.6'],
  [WHITE, '42.6,67.4 50,68.8 57.4,67.4 56,70 50,71 44,70'],
];
const SMILE = (lip: string): Shape[] => [
  [lip, '41,67 47,66.5 50,67.5 53,66.5 60,65.5 56,71.5 50,73 45,71.5'],
  [INK, '42,67.8 50,69 58.5,67 50,70.2'],
];
const SMIRK = (lip: string): Shape[] => [
  [lip, '43,69 48,67.5 51,68.5 54,67 62,63.5 58,70.5 52,73 46,72'],
  [INK, '43,69.4 51,70 61,64.6 52,71.4'],
];
const SNEER = (lip: string): Shape[] => [
  [lip, '39,70 45,66 50,67.5 55,65 62,64 59,71 51,74.5 44,73.5'],
  [INK, '41,70 46,68 51,69 60,65.6 57,70.4 51,72.4 45,71.8'],
  [WHITE, '46,68.4 51,69.4 59.4,66.2 57.6,69 51,70.6'],
];
const POUT = (lip: string): Shape[] => [
  [lip, '43,69 47.5,66.5 50,67.5 52.5,66.5 57,69 53,73 47,73'],
  [INK, '43.6,69.2 50,69 56.4,69.2 50,70.2'],
];
const WOBBLE = (lip: string): Shape[] => [
  [lip, '43,69.5 47,67.5 50,68.5 53,67.5 58,70 54,72.5 47,72.5'],
  [INK, '42.5,71 46.5,69 50,70 53.5,69 58.5,71.6 53.5,70.4 50,71.4 46.5,70.4'],
];
const FLAT = (lip: string): Shape[] => [
  [lip, '42,68.5 50,67.5 59,68.5 54,72.5 46,72.5'],
  [INK, '41.5,69.2 59.5,69.2 59.5,70.6 41.5,70.6'],
];

/** Glim: a mane blown sideways like a comet's tail, held by two star clips. */
const glim: Shape[] = [
  ['#b3146f', '34,70 22,62 17,46 18,28 26,12 40,2 58,-4 80,-9 114,-13 96,-1 122,2 100,11 126,19 102,25 122,39 98,40 112,56 92,54 98,72 80,66 72,78 66,60'],
  ['#ff3fa4', '30,62 21,50 20,32 28,16 42,5 60,0 82,-4 104,-7 88,3 110,7 92,14 112,22 90,28 106,38 86,41 96,54 78,54 74,40'],
  ['#fff07a', '58,8 78,3 98,1 84,9 104,13 82,17 62,16'],
  ['#ff9ed6', '66,24 84,22 100,25 84,30 94,38 74,37'],
  ['#e9f6ff', '-2,100 3,84 24,79 41,78 59,78 76,79 97,84 102,100'],
  ['#35e6ff', '-2,100 3,84 24,79 28,86 12,90 10,100'],
  ['#35e6ff', '102,100 97,84 76,79 72,86 88,90 90,100'],
  ['#7a2cd6', '40,79 50,93 60,79 66,79 54,100 46,100 34,79'],
  ...head(PEACH),
  ...eyes({ lid: '#a86bff', iris: '#1fa8e0', brow: '#b3146f', browIn: 41, browOut: 39 }),
  ...GRIN('#f0257f'),
  ['#ff3fa4', '27,56 22,40 25,24 36,12 54,8 72,14 78,30 76,52 71,40 66,33 58,37 48,40 38,39 33,43 31,56'],
  ['#ff9ed6', '30,30 38,18 54,13 68,17 54,20 42,27 34,37'],
  ['#d61f86', '38,39 52,33 64,24 70,28 58,37 48,40'],
  ['#ffd23c', star(29, 37, 9, -0.2), 'rr-glint'],
  ['#fff8c9', star(29, 37, 4.6, -0.2)],
  ['#ffd23c', star(75, 33, 9, 0.2), 'rr-glint'],
  ['#fff8c9', star(75, 33, 4.6, 0.2)],
];

/** Kit: two fountains of yellow hair, a gap-toothed grin and the songbook pencil she forgot behind her ear. */
const fountain = '32,28 24,20 8,24 -8,38 -4,20 -14,14 0,6 -6,-8 10,-4 16,-16 24,-5 34,-12 35,4 42,16';
const kit: Shape[] = [
  ...pair('#d99a00', map(fountain, (x, y) => [x - 1.5, y + 3])),
  ...pair('#ffe14d', fountain),
  ...pair('#fff6b8', '28,20 14,10 6,2 18,4 20,-6 28,6 33,14'),
  ...pair('#ff1f8f', '26,26 34,15 41,19 34,31'),
  ...pair('#ffa3d2', '29,25 34,18 37,20 32,28'),
  ['#ff1f8f', '2,100 8,86 28,80 41,78 59,78 72,80 92,86 98,100'],
  ['#2ff3ff', '14,100 18,84 27,81 25,100'],
  ['#2ff3ff', '86,100 82,84 73,81 75,100'],
  [WHITE, '36,79 50,88 64,79 62,90 50,95 38,90'],
  ...head(PEACH),
  ['#e79a78', '38,61 39.5,61 39.5,62.5 38,62.5'],
  ['#e79a78', '42,62.6 43.5,62.6 43.5,64 42,64'],
  ['#e79a78', '58,62.6 59.5,62.6 59.5,64 58,64'],
  ...eyes({ lid: '#ff9ac9', iris: '#2f9b5b', brow: '#b87a00', browIn: 40, browOut: 40 }),
  ...GRIN('#f2587a'),
  [INK, '49.3,68.6 51,68.6 51,71 49.3,71'],
  ['#ffe14d', '27,50 26,34 34,24 50,20 66,24 74,34 73,50 69,38 62,41 60,34 53,42 48,34 42,42 38,35 31,40'],
  ['#fff6b8', '34,30 44,24 56,24 48,28 40,31 34,36'],
  ['#ff8a3c', '70,44 94,30 96,33.5 72,48'],
  ['#ffd1b0', '94,30 100,28 96,33.5'],
];

/** Azure: a blue flat-top as square as a toolbox, welding goggles, one smear of grease and no patience. */
const azure: Shape[] = [
  ['#1238a8', '22,40 18,-6 30,-9 84,-9 80,40'],
  ['#2f7bff', '24,34 21,-4 78,-7 76,34'],
  ['#8fd0ff', '24,-2 76,-5 75,3 25,6'],
  ...[30, 41, 52, 63].map((x): Shape => ['#1f58d6', `${x},8 ${x + 4},7 ${x + 3},26 ${x + 1},26`]),
  ['#2a4a7a', '-1,100 5,85 26,79 41,78 59,78 74,79 95,85 101,100'],
  ['#fff4ff', '36,79 50,90 64,79 68,84 52,100 48,100 32,84'],
  ['#ff8a3c', '18,100 20,81 27,79 27,100'],
  ['#ff8a3c', '82,100 80,81 73,79 73,100'],
  ...head(DEEP),
  ...eyes({ lid: '#35c8ff', iris: '#8a4a12', brow: '#1a2a66', browIn: 45, browOut: 38, bored: 2 }),
  ...FLAT('#b8344f'),
  ['#1b1226', '60,57 70,55 69,59 62,61'],
  ['#1238a8', '26,54 24,30 33,30 33,40 31,54'],
  ['#1238a8', '74,54 76,30 67,30 67,40 69,54'],
  ['#1a1030', '22,24 78,24 78,31 22,31'],
  ['#c9d3e6', '26,19 48,19 50,24 52,19 74,19 76,34 54,36 50,31 46,36 24,34'],
  ['#ffb52e', '29,22 45,22 44,32 28,31'],
  ['#ffb52e', '71,22 55,22 56,32 72,31'],
  ['#fff3c4', '31,23.5 37,23.5 33,30 29.5,30'],
  ['#fff3c4', '57,23.5 63,23.5 59,30.5 57,30.5'],
];

/** Shay: a side ponytail crimped into lightning, tied with half a ballgown, and home-made earrings. */
const crimp = '38,14 42,-4 31,-3 30,-17 19,-10 11,-20 4,-9 -8,-13 -8,-1 -20,2 -12,12 -23,20 -13,27 -22,37 -12,42 -19,53 -8,57 -13,69 -1,68 1,79 9,69 12,58 19,57 17,46 25,43 22,33 30,30';
/** A crease that zigzags from one point to another. */
function crease(x1: number, y1: number, x2: number, y2: number): string {
  const steps = 6;
  const side = (dx: number, dy: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const [t, kink] = [i / steps, i % 2 ? 2.4 : -2.4];
      return `${(x1 + (x2 - x1) * t + kink + dx).toFixed(1)},${(y1 + (y2 - y1) * t + kink * 0.4 + dy).toFixed(1)}`;
    });
  return [...side(0, 0), ...side(2.6, 0.8).reverse()].join(' ');
}
const shay: Shape[] = [
  ['#0d8f73', map(crimp, (x, y) => [x - 2, y + 4])],
  ['#52ffc0', crimp],
  ['#1fc695', crease(26, 14, -3, 60)],
  ['#1fc695', crease(28, 24, 11, 58)],
  ['#d6fff0', crease(24, 6, -12, 32)],
  ['#d6fff0', crease(30, 6, 9, -10)],
  ['#1f1038', '0,100 -4,80 24,78 41,78 59,78 76,78 104,80 100,100'],
  ['#ff2e93', '-4,80 24,78 36,79 14,100 0,100'],
  ['#ffe14d', '104,80 76,78 70,79 80,100 100,100'],
  ['#9a4dff', '41,78 59,78 56,100 44,100'],
  ...head(BROWN),
  [BROWN[0], '29,37 34,26 58,20 71,30 71,37'],
  ...eyes({ lid: '#ffe14d', iris: '#5a2a12', brow: '#0b6b58', browIn: 41, browOut: 36, bored: 1 }),
  ...SMILE('#e01f6f'),
  ['#52ffc0', '27,52 25,34 28,20 38,11 54,8 68,14 76,28 74,52 70,40 65,30 55,25 46,31 36,33 31,40 30,52'],
  ['#1fc695', '74,46 72,30 62,18 42,14 60,15 73,25 76,34'],
  ['#1fc695', '65,30 55,21 38,16 52,24 46,31 55,25'],
  ['#d6fff0', '29,30 33,20 42,14 38,22 34,30'],
  ['#c4126c', puff(34, 14, 12, 11, 7, 0.2)],
  ['#ff2e93', puff(33, 12.5, 10.5, 9.5, 7, 0.2, 1)],
  ['#ff9ed6', puff(31, 10, 5, 4, 5, 0.25)],
  ...pair('#ff2e93', '23,62 35,62 29,75'),
  ...pair('#ffe14d', '26,75 32,75 32,82 26,82'),
];

/** Rev: a thundercloud of copper curls, a sweatband, and a stick through it for later. */
const rev: Shape[] = [
  ['#ffe9c7', '84,-14 89,-11 26,58 21,55'],
  ['#7a2a14', puff(50, 32, 53, 47, 13, 0.16)],
  ['#d9541e', puff(49, 30, 48, 42, 12, 0.15, 1)],
  ...([[24, 14], [41, 1], [60, 1], [77, 13], [10, 33], [90, 33], [33, 20], [67, 20], [15, 50], [86, 50]] as const).map(
    ([x, y]): Shape => ['#ff9a4d', curl(x, y, 6)],
  ),
  ['#17324f', '2,100 7,85 27,79 41,78 59,78 73,79 93,85 98,100'],
  ['#2ff3ff', '27,79 36,79 40,100 24,100'],
  ['#2ff3ff', '73,79 64,79 60,100 76,100'],
  ['#ffe14d', star(50, 95, 7)],
  ...head(TAN),
  ...eyes({ lid: '#2fc7d6', iris: '#5b2f10', brow: '#5e1f10', browIn: 42, browOut: 37 }),
  ...GRIN('#c92f45'),
  ['#d9541e', puff(50, 24, 27, 13, 9, 0.2)],
  ['#ff9a4d', curl(42, 22, 6)],
  ['#ff9a4d', curl(56, 20, 6)],
  ['#2ff3ff', '27,34 73,34 74,42 26,42'],
  [WHITE, '27,37 73,37 73.4,39 26.6,39'],
  ['#d9541e', puff(24, 50, 8, 11, 6, 0.25)],
  ['#d9541e', puff(76, 50, 8, 11, 6, 0.25)],
];

/** Razz: a crown of crimson spikes with gilded tips, as wide as her sense of entitlement. */
const spikes = [-78, -56, -35, -13, 11, 34, 56, 79];
const spike = (angle: number, from: number, to: number, width: number): string => {
  const [s, c] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
  const at = (r: number, side: number) => `${(50 + r * s + side * c).toFixed(1)},${(40 - r * c + side * s).toFixed(1)}`;
  return [at(from, -width), at(to, 0), at(from, width)].join(' ');
};
const razz: Shape[] = [
  ...spikes.map((a, i): Shape => ['#7d0a26', spike(a + 11, 18, i % 2 ? 50 : 54, 13)]),
  ...spikes.map((a, i): Shape => ['#e8203a', spike(a, 18, i % 2 ? 54 : 63, 11)]),
  ...spikes.map((a, i): Shape => ['#ffd23c', spike(a, i % 2 ? 41 : 48, i % 2 ? 54 : 63, i % 2 ? 4 : 4.4)]),
  ['#2a0a2e', '-4,100 -8,74 10,80 28,78 41,78 59,78 72,78 90,80 108,74 104,100'],
  ['#ffd23c', '-8,74 10,80 28,78 38,79 24,88 6,90 -5,92'],
  ['#ffd23c', '108,74 90,80 72,78 62,79 76,88 94,90 105,92'],
  ...head(PALE),
  ...eyes({ lid: '#ff7a1f', iris: '#2f9e44', brow: '#7d0a26', browIn: 45.5, browOut: 35, bored: 1 }),
  ...SNEER('#c4002f'),
  ['#e8203a', '27,54 22,38 30,22 50,15 70,22 78,38 73,54 70,40 62,32 55,40 50,29 44,40 38,32 30,40'],
  ['#ff6a70', '34,28 48,20 62,22 50,25 42,31'],
  ['#ffd23c', '22,62 30,62 28,79 26,84 24,79'],
  ['#ffd23c', '78,62 70,62 72,79 74,84 76,79'],
];

/** Moxie: shaved sides, a black mohawk dipped in acid, and a plaster over the last argument. */
const moxie: Shape[] = [
  ['#7fce12', '38,30 26,6 36,8 34,-12 45,-2 50,-20 57,-2 68,-12 66,8 76,4 64,30'],
  ['#b6ff3c', '40,30 31,10 40,11 39,-6 47,2 50,-14 55,2 63,-6 61,11 70,9 61,30'],
  ['#15102a', '37,34 34,14 43,16 44,3 50,8 56,3 57,16 67,13 63,34'],
  ['#4d4280', '45,30 43,18 48,19 50,12 51,30'],
  ['#4a4266', '-2,100 -1,78 26,79 41,78 59,78 74,79 101,78 102,100'],
  ['#221a3d', '41,78 28,79 40,100 60,100 72,79 59,78 50,92'],
  ...[4, 14, 24].flatMap((x) => pair('#e6e9f5', `${x},${80.5 - x * 0.05} ${x + 3},73 ${x + 6},80.5`)),
  ...head(OLIVE),
  [OLIVE[0], '29,37 34,28 66,28 71,37'],
  ['#7c5c50', '29,46 28,30 38,22 40,34 34,38 32,46'],
  ['#7c5c50', '71,46 72,30 62,22 60,34 66,38 68,46'],
  ...eyes({ lid: '#6a3fb0', iris: '#6b7a1c', brow: '#15102a', browIn: 44, browOut: 39, bored: 2.4 }),
  ...SMIRK('#7a2458'),
  ['#15102a', '35,36 40,24 60,24 65,36 57,33 50,38 43,33'],
  ['#ffd9b8', '31,62 43,57.5 44.5,61 32.5,65.5'],
  ['#e8a77c', '36,60 40,58.6 41,62 37.4,63.4'],
  ['#e6e9f5', '25,60 29,60 29,64 25,64'],
  ['#e6e9f5', '25,65.5 29,65.5 29,69.5 25,69.5'],
];

/** Squall: hair like the weather, a fringe that has started to drip, and a hand-knitted jumper. */
const squall: Shape[] = [
  ['#5f5a9c', puff(50, 26, 47, 30, 9, 0.17)],
  ['#5f5a9c', '16,40 34,40 30,78 24,70 20,76'],
  ['#5f5a9c', '84,40 66,40 70,78 76,70 80,76'],
  ['#b9b4f0', puff(49, 23, 43, 26, 9, 0.16)],
  ['#e8e6ff', puff(34, 11, 17, 9, 6, 0.2)],
  ['#e8e6ff', puff(62, 8, 13, 7, 6, 0.2)],
  ['#3fd9b0', '6,100 12,87 30,81 41,79 59,79 70,81 88,87 94,100'],
  ['#1f9d80', '36,78 64,78 66,86 50,90 34,86'],
  ...[10, 22, 34, 46, 58, 70, 82].map((x): Shape => ['#fff3b0', `${x},97 ${x + 4},92 ${x + 8},97 ${x + 4},100`]),
  ...head(PEACH),
  ...eyes({ lid: '#a9d7ff', iris: '#4a62d8', brow: '#4d4888', browIn: 38.5, browOut: 44 }),
  ...WOBBLE('#d9657e'),
  ['#b9b4f0', '26,54 23,34 34,22 50,18 68,22 77,34 75,52 71,40 64,36 60,40 55,58 50,46 46,40 41,46 38,38 33,42 31,56'],
  ['#e8e6ff', '32,30 42,23 56,23 46,27 38,34'],
  ['#5f5a9c', '50,46 55,58 60,40 56,38'],
  ['#7fd4ff', '55,60 57.5,65 55,67.5 52.5,65'],
];

/** Cortina: a powdered tower with side rolls, a coronet that came with the wig, and one very raised eyebrow. */
const cortina: Shape[] = [
  ['#a58bc0', '24,44 20,10 28,-10 46,-20 62,-19 76,-8 82,12 76,44'],
  ['#f0e6ff', '27,40 24,10 32,-8 48,-16 62,-15 73,-5 78,12 73,40'],
  ['#b0308c', '30,-4 38,-11 74,20 76,30'],
  ['#fff', '32,4 36,-5 48,-12 42,0 38,16'],
  ...[36, 50, 64].flatMap((y): Shape[] =>
    [18, 82].flatMap((x): Shape[] => [
      ['#a58bc0', puff(x, y + 1.5, 13, 8, 4, 0.06)],
      ['#f0e6ff', puff(x, y, 12, 7, 4, 0.06)],
      ['#c9b3dd', puff(x, y, 5, 3, 4, 0.06)],
    ]),
  ),
  ['#5a1650', '4,100 9,86 28,80 41,78 59,78 72,80 91,86 96,100'],
  ['#fff', '38,80 50,84 62,80 66,88 58,90 60,97 50,93 40,97 42,90 34,88'],
  ...head(PEACH),
  ...eyes({ lid: '#c06bd8', iris: '#7a5a2a', brow: '#8c6aa0', browIn: 42, browOut: 40, bored: 2.6 }).filter(
    ([fill, points]) => fill !== '#8c6aa0' || points.startsWith('32'),
  ),
  ['#8c6aa0', '53,38 60,31.5 69,35 60,34.5 53,41'],
  ...POUT('#a0206f'),
  [INK, '60,65 62,65 62,67 60,67'],
  ['#f0e6ff', '27,46 26,28 36,18 50,14 64,18 74,28 73,46 70,34 60,29 50,31 42,30 32,36'],
  ['#c9b3dd', '34,30 37,18 40,17 38,30'],
  ['#c9b3dd', '66,30 63,18 60,17 62,29'],
  ['#c9b3dd', '48,31 49,16 51,16 52,31'],
  ['#ffd23c', '38,16 35,1 43,8 48,-4 54,6 62,-3 62,13'],
  ['#ff2e93', '46,5 49,1 52,5 49,10'],
  ['#e0f7ff', '39,82 42,82 42,85 39,85'],
  ['#e0f7ff', '45,84.5 48,84.5 48,87.5 45,87.5'],
  ['#e0f7ff', '52,84.5 55,84.5 55,87.5 52,87.5'],
  ['#e0f7ff', '58,82 61,82 61,85 58,85'],
];

/** Ruckus: one side shaved, the other a single black wedge that points at whoever he disagrees with, and a stripe of paint across the eyes. */
const ruckus: Shape[] = [
  ['#000', '40,20 48,-4 72,-14 128,-20 104,4 96,30 92,84 74,92 66,40'],
  ['#3a3145', '54,0 74,-10 120,-17 90,-2 64,8'],
  ['#0a070d', '-6,100 0,82 26,78 34,64 66,64 74,78 100,82 106,100'],
  ['#2b2433', '34,64 66,64 68,72 50,80 32,72'],
  ['#f2e6c8', '-6,100 0,82 14,80 10,100'],
  ['#ff5a1f', '78,100 84,80 92,81 90,100'],
  ...head(PALE),
  [PALE[0], '29,38 32,26 50,20 70,26 71,38'],
  ['#8d7f8a', '29,48 27,34 33,22 46,15 46,20 36,28 33,46'],
  ['#ff5a1f', '28,46 72,46 72,57 28,57'],
  ...eyes({ lid: '#c9340a', iris: '#2b2433', brow: '#000', browIn: 42.5, browOut: 38.5, bored: 2.6 }),
  ...SNEER('#7a3f4a'),
  ['#000', '33,26 40,10 60,2 82,8 90,34 86,80 74,90 71,60 62,44 50,34 42,30'],
  ['#3a3145', '44,16 60,8 76,14 82,32 80,56 72,34 60,24'],
  ['#f2e6c8', '40,10 47,6 74,36 82,84 77,88 71,48 58,28'],
];

/** Velour: a copper bob cut with a ruler, amber glasses and one ear on the click track. */
const velour: Shape[] = [
  ['#7d3510', '10,72 12,34 19,10 36,-4 50,-7 64,-4 81,10 88,34 90,72 76,76 24,76'],
  ['#904d00', '-2,100 2,84 25,79 41,78 59,78 75,79 98,84 102,100'],
  ['#ffe3a8', '30,78 50,96 70,78 80,82 56,100 44,100 20,82'],
  ['#6b3800', '41,78 59,78 56,88 50,92 44,88'],
  ...head(DEEP),
  ...eyes({ lid: '#ffb84a', iris: '#3a1c0c', brow: '#5e2408', browIn: 41, browOut: 41, bored: 3 }),
  ...pair('#ffb84a80', '29,44 47,44 48,58 44,62 33,62 29,58'),
  ...pair('#5e2408', '27,41.5 50,41.5 50,45 30.5,45 30.5,57 34,60 43,60 46,57 46,45 50,45 49,58 45,63.5 32,63.5 27,59'),
  ...pair('#fff6dc', '32,46.5 37,46.5 33,54 32,54'),
  ...FLAT('#a83a2a'),
  ['#b5561b', '13,70 14,34 21,11 37,-2 50,-5 63,-2 79,11 86,34 87,70 73,74 72,40 28,40 27,74'],
  ['#e88a3c', '21,24 30,9 44,1 50,1 38,12 30,38 28,38 26,72 19,72 18,38'],
  ['#e88a3c', '56,1 64,2 74,12 66,8 60,9 66,38 59,38'],
  ...[-9, -2, 5].map((x): Shape => ['#7d3510', `${50 + x * 0.5},-3 ${51 + x * 0.5},-3 ${52 + x * 2.6},40 ${49.6 + x * 2.6},40`]),
  ...pair('#7d3510', '32,2 34,1 24,40 23,74 20.6,74 21,40'),
  ['#1a1030', '12,44 21,40 25,46 25,60 20,65 12,61'],
  ['#ff5a1f', '14,47 20,45 21,58 14,59'],
  ['#1a1030', '13,42 17,16 34,0 50,-4 50,-9 32,-6 13,12 8,42'],
];

/** Fugue: hair like the flame of a candle in a room with no draught, no eyebrows, and a collar that keeps people away. */
const fugue: Shape[] = [
  ['#5fc48f', '24,52 18,28 26,8 44,-4 48,-22 56,-8 72,2 82,22 78,52'],
  ['#aaffc9', '27,46 22,28 30,11 47,0 49,-17 54,-4 69,5 78,24 74,46'],
  ['#f0fff6', '34,28 34,16 47,5 50,-10 51,4 44,14 42,28'],
  ['#5fc48f', '56,30 60,14 55,2 66,12 68,30'],
  ...pair('#6a4fd8', '41,82 30,60 14,52 2,66 -6,100 40,100'),
  ...pair('#a493ff', '14,52 18,66 24,84 34,90 41,82 30,60'),
  ...pair('#3b2a8c', '14,52 2,66 -6,100 4,100 10,72'),
  ['#140a2e', '40,80 60,80 62,100 38,100'],
  ...head(PALE),
  ...eyes({ lid: '#8f7bf0', iris: '#5fc48f', brow: '#f0fff6', browIn: 38, browOut: 38, bored: 3.4 }).filter(([fill]) => fill !== '#f0fff6'),
  ...SMILE('#6a4fd8'),
  ['#aaffc9', '27,50 25,34 34,22 50,17 67,22 75,34 73,50 69,36 58,29 50,33 42,29 31,36'],
  ['#f0fff6', '34,29 44,22 54,22 46,25 38,32'],
  ['#5fc48f', '50,33 58,29 62,31 54,37'],
  ['#140a2e', '34,63 36,63 35.6,68 34.4,68'],
];

export const PORTRAITS: Readonly<Record<string, readonly Shape[]>> = { glim, kit, azure, shay, rev, razz, moxie, squall, cortina, ruckus, velour, fugue };

/** SVG markup, or an empty frame for somebody who has not sat for one. `whole` steps back until all of the hair is in. */
export function portrait(id: string, whole = false): string {
  const shapes = (PORTRAITS[id] ?? []).map(
    ([fill, points, className]) => `<polygon${className ? ` class="${className}"` : ''} fill="${fill}" points="${points}"/>`,
  );
  const box = whole ? '-12 -24 124 124' : '0 0 100 100';
  return `<svg class="rr-portrait" viewBox="${box}" aria-hidden="true">${shapes.join('')}</svg>`;
}
