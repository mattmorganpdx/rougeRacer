import type { TrackSample } from '../../../track/types';
import type { TrackField } from '../../field';
import { add, cross, dot, type GeoBuilder, mixHex, mul, rng, scaleHex, type SectorBuilder, sub, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, onRoad, rightOf, VERGE } from '../../road';
import type { SignBuilder } from '../../signs';
import type { Steps } from '../../steps';
import { ALPINE } from './palette';
import { local } from './place';
import { CHALET_SIGNS } from './signs';
import { massif } from './tunnel';

const FAIRY = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint];

/** An open cone: nobody sees under a tree. */
function cone(g: GeoBuilder, base: V3, r: number, height: number, sides: number, turn: number, color: number): void {
  const top = add(base, [0, height, 0]);
  const at = (i: number): V3 => {
    const a = turn + (i / sides) * Math.PI * 2;
    return add(base, [Math.sin(a) * r, 0, Math.cos(a) * r]);
  };
  for (let i = 0; i < sides; i++) g.tri(at(i), at(i + 1), top, color);
}

/** A little coloured lamp, as few triangles as will do. */
const bulb = (g: GeoBuilder, at: V3, r: number, tone: number) => g.tube(add(at, [0, r, 0]), add(at, [0, -r, 0]), r, 0, 3, tone, true);

/** A fir with snow on every tier. `lit` hangs coloured lamps on it. */
export function fir(g: GeoBuilder, base: V3, height: number, shade: number, rand: () => number, lit = false): void {
  g.tube(add(base, [0, -1.5, 0]), add(base, [0, height * 0.24, 0]), 0.32, 0.26, 3, ALPINE.trunk);
  const turn = rand() * Math.PI;
  for (let i = 0; i < 3; i++) {
    const r = height * (0.27 - i * 0.065);
    const y = height * (0.16 + i * 0.24);
    const tall = height * 0.36;
    cone(g, add(base, [0, y, 0]), r, tall, 5, turn + i, scaleHex(i % 2 ? ALPINE.pineDark : ALPINE.pine, shade + i * 0.12));
    cone(g, add(base, [0, y + tall * 0.36, 0]), r * 0.74, tall * 0.7, 5, turn + i + 0.3, ALPINE.snow);
    if (!lit) continue;
    for (let k = 0; k < 5; k++) {
      const a = turn + i + (k / 5) * Math.PI * 2;
      bulb(g, add(base, [Math.sin(a) * r, y, Math.cos(a) * r]), 0.26, FAIRY[(i + k) % 4]);
    }
  }
}

/** A boulder with snow on its head. */
function rock(g: GeoBuilder, base: V3, size: number, rand: () => number): void {
  const lean: V3 = [(rand() - 0.5) * size * 0.5, size * (0.8 + rand() * 0.5), (rand() - 0.5) * size * 0.5];
  g.tube(add(base, [0, -1, 0]), add(base, mul(lean, 0.7)), size, size * 0.55, 5, ALPINE.rock);
  g.tube(add(base, mul(lean, 0.68)), add(base, lean), size * 0.62, 0, 5, ALPINE.snow);
}

/** A roof slab from the eaves on one side to the ridge, thick with snow. */
function roof(g: GeoBuilder, eaves: [V3, V3], ridge: [V3, V3], thick: number, under: number): void {
  const [a, b] = eaves;
  const [d, c] = ridge;
  let n = cross(sub(b, a), sub(d, a));
  n = mul(n, (dot(n, UP) < 0 ? -1 : 1) / Math.hypot(...n));
  const up = mul(n, thick);
  g.quad(add(a, up), add(b, up), add(c, up), add(d, up), ALPINE.snow, n);
  g.quad(a, b, c, d, under, mul(n, -1));
  g.quad(a, b, add(b, up), add(a, up), ALPINE.snowAlt, sub(a, d));
  g.quad(a, d, add(d, up), add(a, up), ALPINE.snowAlt, sub(a, b));
  g.quad(b, c, add(c, up), add(b, up), ALPINE.snowAlt, sub(b, a));
}

export interface ChaletOptions {
  sign?: string;
  /** Of the shutters and the lamps along the balcony. */
  tone: number;
}

/** A timber chalet with its gable to the road. `size` is width, height to the eaves and depth. */
export function chalet(g: GeoBuilder, signs: SignBuilder, base: V3, toRoad: V3, [w, h, d]: V3, { sign, tone }: ChaletOptions, rand: () => number): void {
  const p = local(base, toRoad);
  const body = [ALPINE.timber, ALPINE.timberDark, 0xd07078][Math.floor(rand() * 3)];
  g.box(add(base, [0, -6, 0]), [w, 9, d], 0x8d88b8, { forward: toRoad });
  g.box(add(base, [0, 3, 0]), [w, h - 3, d], body, { forward: toRoad });
  const peak = h + w * 0.52;
  for (const s of [-1, 1]) {
    const z = (s * d) / 2;
    const [l, r, t] = [p(-w / 2, h, z), p(w / 2, h, z), p(0, peak, z)];
    g.quad(l, r, t, t, scaleHex(body, 1.1), mul(toRoad, s));
    const over = 1.3;
    const [front, back] = [d / 2 + over + 0.6, -d / 2 - 0.6];
    const low = h - over * 1.04;
    roof(g, [p(s * (w / 2 + over), low, front), p(s * (w / 2 + over), low, back)], [p(0, peak, front), p(0, peak, back)], 0.75, ALPINE.timberDark);
  }
  const face = d / 2 + 0.08;
  const warm = () => scaleHex([0xffe08a, 0xffc45c, 0xffb0c8][Math.floor(rand() * 3)], 0.8 + rand() * 0.2);
  const pane = (x: number, y: number, pw: number, ph: number) => {
    g.quad(p(x - pw / 2, y, face), p(x + pw / 2, y, face), p(x + pw / 2, y + ph, face), p(x - pw / 2, y + ph, face), warm(), toRoad, true);
    for (const s of [-1, 1]) g.box(p(x + s * (pw / 2 + 0.25), y, face), [0.4, ph, 0.1], tone, { forward: toRoad });
  };
  const cols = Math.max(2, Math.floor(w / 3.4));
  for (let y = 4; y + 2 < h; y += 3.1) for (let k = 0; k < cols; k++) pane((k - (cols - 1) / 2) * 3.2, y, 1.5, 1.6);
  pane(0, h + 0.7, 1.7, 1.7);
  // Shopfront, balcony and the lamps along it.
  g.box(p(0, 0, face), [w * 0.8, 2.5, 0.12], warm(), { forward: toRoad, unlit: true });
  g.box(p(0, 0, face + 0.06), [1.3, 2.3, 0.12], PAL.ink, { forward: toRoad });
  g.box(p(0, 3, face + 0.6), [w + 0.6, 0.9, 1.3], ALPINE.timberDark, { forward: toRoad, top: ALPINE.snow });
  for (let k = 0; k < 7; k++) bulb(g, p((k / 6 - 0.5) * w, 2.75, face + 1.35), 0.26, FAIRY[k % 4]);
  g.box(p(w * 0.26, h, -d * 0.2), [1.3, w * 0.45, 1.3], 0x8d88b8, { forward: toRoad, top: ALPINE.snow });
  if (sign) {
    const sw = Math.min(w * 0.96, 11);
    signs.add(sign, p(0, 4.9, face + 1.45), toRoad, sw, sw / 4);
  }
}

/** Curved lamp post, snow on its head. */
function lamp(g: GeoBuilder, c: TrackSample, side: 1 | -1, glow: number): void {
  const base = onRoad(c, side * (c.width / 2 + 1.2), -0.3);
  const inward = mul(rightOf(c), -side);
  const top = add(base, [0, 7.7, 0]);
  const tip = add(top, add(mul(inward, 1.3), [0, 0.5, 0]));
  g.tube(base, top, 0.15, 0.11, 4, ALPINE.rockDark);
  g.tube(top, tip, 0.11, 0.08, 4, ALPINE.rockDark);
  g.box(add(tip, [0, -0.95, 0]), [0.75, 0.9, 0.75], glow, { forward: inward, unlit: true, top: ALPINE.snow });
  g.tube(add(tip, [0, -0.05, 0]), add(tip, [0, 0.45, 0]), 0.75, 0, 4, ALPINE.snow);
}

/** Orange marker with a bright band, so that the edge of the road can be read from a long way back. */
function marker(g: GeoBuilder, c: TrackSample, side: 1 | -1, glow: number): void {
  const base = onRoad(c, side * (c.width / 2 + 0.9), -0.2);
  g.tube(base, add(base, [0, 2.6, 0]), 0.13, 0.11, 4, 0xff7a3c, true);
  g.box(add(base, [0, 2.1, 0]), [0.42, 0.75, 0.42], glow, { unlit: true });
}

/** A slalom gate out on the piste. */
function gate(g: GeoBuilder, base: V3, along: V3, tone: number): void {
  const [a, b] = [add(base, mul(along, -1.6)), add(base, mul(along, 1.6))];
  for (const p of [a, b]) g.tube(add(p, [0, -0.8, 0]), add(p, [0, 3.6, 0]), 0.12, 0.12, 3, tone, true);
  const [n, up]: [V3, V3] = [[-along[2], 0, along[0]], [0, 1.5, 0]];
  for (const s of [-1, 1]) g.quad(add(a, [0, 2, 0]), add(b, [0, 2, 0]), add(add(b, up), [0, 2, 0]), add(add(a, up), [0, 2, 0]), tone, mul(n, s), true);
}

/** Pennants over the road between two poles, for the way through the village. */
function bunting(g: GeoBuilder, c: TrackSample, turn: number): void {
  const reach = c.width / 2 + 1.3;
  const at = (x: number): V3 => onRoad(c, x * reach, 7.6 + 1.5 * x * x);
  for (const x of [-1, 1]) {
    g.tube(onRoad(c, x * reach, -0.4), add(at(x), [0, 0.5, 0]), 0.17, 0.12, 4, ALPINE.timberDark);
    g.star(add(at(x), [0, 1.1, 0]), rightOf(c), UP, 0.75, 0.2, PAL.cyan);
  }
  const flags = 12;
  const f = forwardOf(c);
  for (let i = 0; i < flags; i++) {
    const [a, b] = [at((i / flags) * 2 - 1), at(((i + 1) / flags) * 2 - 1)];
    g.tube(a, b, 0.05, 0.05, 3, PAL.ink, true);
    const tip = add(mul(add(a, b), 0.5), [0, -0.75, 0]);
    const tone = FAIRY[(i + turn) % 4];
    for (const s of [-1, 1]) g.quad(a, b, tip, tip, tone, mul(f, s), true);
  }
}

/** The mountain that the tunnel goes through: a spur of rock with snow on top. */
function buildMassif(field: TrackField, sectors: SectorBuilder): void {
  const S = field.track.samples;
  const inside = S.flatMap((_, i) => (field.indoors[i] ? [i] : []));
  if (!inside.length) return;
  const first = S.findIndex((_, i) => field.indoors[i] && !field.indoors[(i - 1 + S.length) % S.length]);
  const count = inside.length;
  const STRIDE = 7;
  for (let k = 0; k < count; k += STRIDE) {
    const [i, j] = [first + k, first + Math.min(count, k + STRIDE)];
    const [a, b] = [S[i % S.length], S[j % S.length]];
    // The ends have to meet the cliffs round the two mouths.
    const [ra, rb] = [massif(a, k === 0 ? 0 : i), massif(b, j === first + count ? 0 : j)];
    const g = sectors.at(a.s);
    for (let m = 0; m < ra.length - 1; m++) {
      const out = sub(mul(add(ra[m], ra[m + 1]), 0.5), onRoad(a, 0, -4));
      const steep = m === 0 || m === ra.length - 2;
      const tones = steep ? [ALPINE.rock, ALPINE.rockDark] : [ALPINE.snow, m % 2 ? ALPINE.snowAlt : ALPINE.rock];
      const tri = (p: V3, q: V3, r: V3, tone: number) => (dot(cross(sub(q, p), sub(r, p)), out) < 0 ? g.tri(p, r, q, tone) : g.tri(p, q, r, tone));
      tri(ra[m], rb[m], rb[m + 1], tones[0]);
      tri(ra[m], rb[m + 1], ra[m + 1], tones[1]);
    }
  }
}

/** Roadside dressing for every zone. Everything goes into the merged sector geometry. */
export function* buildScenery(field: TrackField, sectors: SectorBuilder, signs: SignBuilder, keepOff: readonly { at: V3; r: number }[]): Steps<void> {
  const { track } = field;
  const S = track.samples;
  const rand = rng(1987);
  const every = (metres: number, i: number) => i % Math.max(1, Math.round(metres / track.sampleSpacing)) === 0;
  const roadside = (c: TrackSample, side: 1 | -1, out: number, dy = 0): V3 => {
    const p = onRoad(c, side * (c.width / 2 + out));
    return [p[0], out <= VERGE ? p[1] - 0.15 + dy : field.ground(p[0], p[2]).y + dy, p[2]];
  };
  const occupied = keepOff.map(({ at, r }) => ({ x: at[0], z: at[2], r }));
  const free = (p: V3, r: number, gap: number): boolean => {
    if (occupied.some((o) => (o.x - p[0]) ** 2 + (o.z - p[2]) ** 2 < (o.r + r) ** 2) || field.clearance(p[0], p[2]) < gap) return false;
    occupied.push({ x: p[0], z: p[2], r });
    return true;
  };

  buildMassif(field, sectors);
  yield;

  let firs = 0;
  // The big things first, so that the trees fill in round them.
  let shop = 0;
  for (const [i, c] of S.entries()) {
    if (i % 40 === 0) yield;
    const zone = field.zones[i];
    if ((zone !== 'village' && zone !== 'stage') || !every(4, i)) continue;
    for (const side of [-1, 1] as const) {
      const inward = mul(rightOf(c), -side);
      const [w, d] = [11 + rand() * 4, 10 + rand() * 4];
      const p = roadside(c, side, (zone === 'stage' ? 14 : 8.5) + d / 2);
      if (!free(p, w / 2 + 1.6, 6 + d / 2)) continue;
      const sign = zone === 'village' || rand() < 0.4 ? CHALET_SIGNS[shop++ % CHALET_SIGNS.length] : undefined;
      chalet(sectors.at(c.s), signs, [p[0], c.pos.y - 0.4, p[2]], inward, [w, 6.6 + Math.floor(rand() * 2) * 3.1, d], { sign, tone: FAIRY[shop % 4] }, rand);
    }
  }
  // More of the village up the slope behind.
  for (const [i, c] of S.entries()) {
    if (i % 40 === 0) yield;
    const zone = field.zones[i];
    if ((zone !== 'village' && zone !== 'stage') || !every(22, i)) continue;
    for (const side of [-1, 1] as const) {
      const p = roadside(c, side, 38 + rand() * 50);
      if (free(p, 8, 22)) chalet(sectors.at(c.s), signs, p, mul(rightOf(c), -side), [10 + rand() * 4, 6.6 + rand() * 3, 11], { tone: FAIRY[i % 4] }, rand);
    }
  }

  for (const [i, c] of S.entries()) {
    if (i % 40 === 0) yield;
    const zone = field.zones[i];
    const g = sectors.at(c.s);
    const trees = (metres: number, outs: number[], height: number, spread: number) => {
      if (!every(metres, i)) return;
      for (const side of [-1, 1] as const) {
        for (const out of outs) {
          const p = roadside(c, side, out * (0.8 + rand() * 0.45), -0.3);
          // Every other one along the road, and two in three of those behind.
          if (free(p, 1.9, 7.5)) fir(firs++ % (out < 20 ? 2 : 3) ? sectors.extra(c.s) : g, p, height + rand() * spread, 0.85 + rand() * 0.35, rand);
        }
      }
    };
    switch (zone) {
      case 'stage':
      case 'village':
        for (const side of [-1, 1] as const) {
          if (zone === 'village' && every(30, i + (side > 0 ? 7 : 0))) lamp(g, c, side, ALPINE.gold);
          const p = roadside(c, side, 9 + rand() * 24, -0.3);
          if (every(16, i + (side > 0 ? 4 : 0)) && free(p, 2.4, 8)) fir(g, p, 6 + rand() * 4, 1, rand, true);
        }
        if (zone === 'village' && every(46, i)) bunting(g, c, i);
        trees(18, [70, 110], 8, 6);
        break;
      case 'pines':
        trees(8, [10, 18, 34], 7.5, 7);
        for (const side of [-1, 1] as const) {
          if (every(40, i + (side > 0 ? 10 : 0))) lamp(g, c, side, side > 0 ? ALPINE.gold : PAL.cyan);
        }
        break;
      case 'ridge':
        for (const side of [-1, 1] as const) {
          if (every(18, i)) marker(g, c, side, side > 0 ? PAL.hotPink : PAL.cyan);
          const p = roadside(c, side, 10 + rand() * 14, -0.6);
          if (every(13, i + (side > 0 ? 3 : 0)) && free(p, 3, 8)) rock(g, p, 1.6 + rand() * 2.8, rand);
        }
        break;
      case 'descent':
      case 'bowl':
        for (const side of [-1, 1] as const) {
          if (every(18, i)) marker(g, c, side, PAL.yellow);
          const p = roadside(c, side, 16 + rand() * 34, -0.3);
          if (every(14, i + (side > 0 ? 4 : 0)) && free(p, 2.4, 11)) gate(g, p, forwardOf(c), rand() < 0.5 ? PAL.hotPink : PAL.cyan);
          const q = roadside(c, side, 9 + rand() * 12, -0.6);
          if (every(23, i + (side > 0 ? 6 : 0)) && free(q, 3, 8)) rock(g, q, 1.4 + rand() * 2.2, rand);
        }
        trees(20, [24, 48, 85], 7, 7);
        break;
      case 'lake':
        for (const side of [-1, 1] as const) {
          if (every(24, i)) lamp(g, c, side, side > 0 ? PAL.cyan : PAL.white);
        }
        break;
      default:
        // Up on the spur, and round its foot.
        trees(12, [46, 62], 7, 6);
    }
  }
}

/** Huts, lanterns and splinters of ice out on the lake. */
export function buildLake(field: TrackField, sectors: SectorBuilder, level: number, keepOff: readonly { at: V3; r: number }[]): void {
  const S = field.track.samples;
  const rand = rng(273);
  S.forEach((c, i) => {
    if (field.zones[i] !== 'lake' || i % 7) return;
    for (const side of [-1, 1]) {
      const out = 18 + rand() * 95;
      const p = onRoad(c, side * (c.width / 2 + out));
      const at: V3 = [p[0], level, p[2]];
      if (field.clearance(p[0], p[2]) < 14 || field.ground(p[0], p[2]).y > level || keepOff.some((o) => Math.hypot(o.at[0] - p[0], o.at[2] - p[2]) < o.r)) continue;
      const g = sectors.at(c.s);
      if (rand() < 0.42) {
        const forward = mul(rightOf(c), -side);
        const tone = FAIRY[Math.floor(rand() * 4)];
        const q = local(at, forward);
        g.box(at, [3, 2.6, 3.4], tone, { forward });
        for (const s of [-1, 1]) g.quad(q(s * 1.9, 2.4, 2), q(s * 1.9, 2.4, -2), q(0, 4.2, -2), q(0, 4.2, 2), ALPINE.snow, [0, 1, 0]);
        g.box(q(0, 0.5, 1.75), [1.2, 1.5, 0.1], 0xffe08a, { forward, unlit: true });
        g.tube(q(2.6, 0, 1.4), q(2.6, 2.4, 1.4), 0.08, 0.08, 3, ALPINE.timberDark);
        g.box(q(2.6, 2.3, 1.4), [0.5, 0.6, 0.5], ALPINE.gold, { unlit: true });
      } else {
        for (let k = 0; k < 4; k++) {
          const foot = add(at, [(rand() - 0.5) * 6, -0.6, (rand() - 0.5) * 6]);
          const tall = 2.5 + rand() * 6;
          g.tube(foot, add(foot, [(rand() - 0.5) * tall * 0.7, tall, (rand() - 0.5) * tall * 0.7]), 0.5 + tall * 0.12, 0, 4, mixHex(ALPINE.ice, PAL.white, rand() * 0.6));
        }
      }
    }
  });
}
