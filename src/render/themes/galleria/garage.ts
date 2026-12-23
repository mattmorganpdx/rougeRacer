import type { TrackSample } from '../../../track/types';
import { add, type GeoBuilder, mul, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, HEADROOM, type Interior, onRoad, rightOf } from '../../road';
import { type Hour, MALL } from './palette';
import { DECK, DRUMS, near, oneOf, pick, type Site, spot, SUNK } from './plan';
import { lampPost, parkedCar } from './props';

/** Metres from one parking level to the next, and what colour each of them is. */
const LEVEL = 4.6;
const LEVELS = [PAL.hotPink, PAL.orange, PAL.yellow, PAL.mint, PAL.cyan, PAL.violet] as const;
/** Between the parapets. */
const SHADE = 0x5b4b8c;
/** Metres from the edge of the road to the outside of the building, and from the road to its roof. */
const THICK = 3.2;
const TOP = 8.6;
const CEILING = HEADROOM + 0.1;
/** Track samples from one beam to the next. */
const BEAM = 6;

/** Bands of parapet and shadow up a wall to `top`, as many as there are levels. `at(end, up)` is a point on it, `up` metres from the ground. */
function levels(g: GeoBuilder, at: (end: 0 | 1, up: number) => V3, top: number, out: V3, k: number): void {
  const band = (y0: number, y1: number, color: number, unlit = false) => g.quad(at(0, y0), at(1, y0), at(1, y1), at(0, y1), color, out, unlit);
  for (let n = 0, y = -1; y < top; n++) {
    const [sill, next] = [n * LEVEL + 1.5, (n + 1) * LEVEL];
    band(y, Math.min(top, sill), k % 2 ? MALL.concrete : scaleHex(MALL.concrete, 0.93));
    if (sill < top) band(sill, Math.min(top, sill + 0.5), LEVELS[n % LEVELS.length], true);
    if (sill + 0.5 < top) band(sill + 0.5, Math.min(top, next - 0.4), k % 4 ? SHADE : MALL.concreteDark);
    y = next - 0.4;
  }
}

/** Inside the ramps: low, grey, striped in the colour of the level, with daylight through the slots. */
export function ramp(hour: Hour, street: number): Interior {
  const lamp = (i: number) => {
    const k = i % BEAM;
    return Math.exp(-Math.min(k, BEAM - k) / 1.5);
  };
  const dim = (hex: number, i: number) => scaleHex(hex, hour.ramp * (0.74 + 0.4 * lamp(i)));

  return {
    lit: dim,
    shell(g, a, b, i) {
      const level = Math.max(0, Math.round((a.pos.y - street) / LEVEL));
      const stripe = LEVELS[level % LEVELS.length];
      for (const side of [-1, 1] as const) {
        const inward = mul(rightOf(a), -side);
        const p = (c: TrackSample, out: number, up: number) => onRoad(c, side * (c.width / 2 + 0.5 + out), up);
        const wall = (y0: number, y1: number, color: number) => g.quad(p(a, 0, y0), p(b, 0, y0), p(b, 0, y1), p(a, 0, y1), color, inward, true);
        const post = i % BEAM < 1;
        wall(0, 1.5, dim(MALL.concrete, i));
        wall(1.5, 3.3, post ? dim(MALL.concrete, i) : hour.skylight[0]);
        wall(3.3, 4.2, post ? PAL.white : stripe);
        wall(4.2, CEILING, dim(MALL.concrete, i));

        const outside = (end: 0 | 1, up: number): V3 => {
          const q = p(end ? b : a, THICK, 0);
          return [q[0], street - SUNK + up, q[2]];
        };
        levels(g, outside, a.pos.y - street + TOP, mul(inward, -1), i);
      }
      const across = (c: TrackSample, x: number, up: number) => onRoad(c, x * (c.width / 2 + 0.5), up);
      g.quad(across(a, -1, CEILING), across(b, -1, CEILING), across(b, 1, CEILING), across(a, 1, CEILING), dim(i % BEAM ? MALL.concreteDark : PAL.white, i), [0, -1, 0], true);
      if (i % BEAM < 3) {
        for (const x of [-0.4, 0.4]) {
          const bar = (c: TrackSample, d: number) => onRoad(c, x * c.width + d, CEILING - 0.1);
          g.quad(bar(a, -0.3), bar(b, -0.3), bar(b, 0.3), bar(a, 0.3), 0xfffbe0, [0, -1, 0], true);
        }
      }
      const lid = (c: TrackSample, side: number) => onRoad(c, side * (c.width / 2 + 0.5 + THICK), TOP);
      g.quad(lid(a, -1), lid(b, -1), lid(b, 1), lid(a, 1), i % 4 < 2 ? MALL.concrete : scaleHex(MALL.concrete, 0.94), UP);
    },
    portal(g, c, dir) {
      const out = mul(forwardOf(c), dir);
      const h = c.width / 2 + 0.5;
      const p = (x: number, y: number, off = 0.1) => add(onRoad(c, x, y), mul(out, off));
      for (const s of [-1, 1]) g.quad(p(s * h, -8), p(s * (h + THICK), -8), p(s * (h + THICK), TOP), p(s * h, TOP), PAL.hotPink, out);
      g.quad(p(-h, CEILING), p(h, CEILING), p(h, TOP), p(-h, TOP), PAL.hotPink, out);
      // The bar that says how high is too high.
      const stripes = 10;
      for (let k = 0; k < stripes; k++) {
        const [x0, x1] = [-h + (2 * h * k) / stripes, -h + (2 * h * (k + 1)) / stripes];
        g.quad(p(x0, CEILING, 0.5), p(x1, CEILING, 0.5), p(x1, CEILING + 0.9, 0.5), p(x0, CEILING + 0.9, 0.5), k % 2 ? MALL.ink : PAL.yellow, out, true);
      }
    },
  };
}

/** The deck between the drums, what is parked on it, and what stands on the drums: a paper cup and a lipstick, each as big as a house. */
export function buildGarage(site: Site): void {
  const { field, street } = site;
  const { west, east, south, north } = DECK;
  const top = Math.max(...field.track.samples.map((c) => c.pos.y)) - street;
  const SPAN = 12;
  const n = Math.round((east - west) / SPAN);
  for (let k = 0; k < n; k++) {
    const at = (u: number) => west + ((k + u) * (east - west)) / n;
    const deck = top - 0.06;
    const g = near(site, spot(site, at(0.5), 344));
    // Not under the road, which dips at both ends to meet the ramps.
    for (const [from, to] of [[south, 335], [353, north]] as const) {
      g.quad(spot(site, at(0), from, deck), spot(site, at(1), from, deck), spot(site, at(1), to, deck), spot(site, at(0), to, deck), k % 2 ? MALL.concrete : scaleHex(MALL.concrete, 0.95), UP);
    }
    for (const [line, out] of [[south, -1], [north, 1]] as const) {
      const face = (end: 0 | 1, up: number) => spot(site, at(end), line, up - SUNK);
      levels(g, face, top + 1.3, [0, 0, out], k * 2 + 1);
      g.quad(face(0, top - 0.3), face(1, top - 0.3), face(1, top + 1.3), face(0, top + 1.3), k % 2 ? PAL.white : MALL.pink, [0, 0, -out]);
      g.box(spot(site, at(0.5), line, top + 1), [SPAN, 0.25, 0.5], PAL.hotPink, { unlit: true });
    }
    // Bays along both parapets.
    for (let j = 0; j < 4; j++) {
      const x = at((j + 0.5) / 4);
      for (const [row, from, to] of [[0, south + 1, south + 6], [1, south + 13, south + 18], [2, north - 6.4, north - 1]] as const) {
        g.box(spot(site, x - SPAN / 8, (from + to) / 2, deck), [0.16, 0.05, to - from], PAL.white, { unlit: true });
        if (pick(k * 4 + j, row + 90) < (row === 2 ? 0.62 : 0.5)) parkedCar(g, spot(site, x, (from + to) / 2, deck), [0, 0, row === 1 ? 1 : -1], pick(k * 4 + j, row));
      }
    }
    if (k % 4 === 1) for (const line of [south + 9.5, north - 7.4]) lampPost(g, spot(site, at(0.5), line, deck), 7, LEVELS[k % LEVELS.length]);
  }

  // Lit from inside after dark.
  soda(near(site, spot(site, ...DRUMS.up)), spot(site, ...DRUMS.up), site.hour.night);
  lipstick(near(site, spot(site, ...DRUMS.down)), spot(site, ...DRUMS.down), site.hour.night);
}

const up = (p: V3, y: number): V3 => add(p, [0, y, 0]);

function soda(g: GeoBuilder, base: V3, glow: boolean): void {
  g.tube(base, up(base, 26), 8, 8, 10, MALL.concrete);
  const [foot, rim] = [26, 48];
  const stripes = 16;
  const at = (k: number, y: number): V3 => {
    const r = 8.5 + (4 * (y - foot)) / (rim - foot);
    return add(base, [Math.cos((k / stripes) * Math.PI * 2) * r, y, Math.sin((k / stripes) * Math.PI * 2) * r]);
  };
  for (let k = 0; k < stripes; k++) g.quad(at(k, foot), at(k + 1, foot), at(k + 1, rim), at(k, rim), k % 2 ? PAL.white : PAL.hotPink, [at(k + 0.5, 0)[0] - base[0], 0, at(k + 0.5, 0)[2] - base[2]], glow);
  g.tube(up(base, rim), up(base, rim + 1.6), 13.4, 12.6, stripes, PAL.white, glow);
  g.tube(up(base, rim + 1.6), up(base, rim + 3), 11, 9, stripes, 0xe4ddf6, glow);
  const bend = add(base, [2, rim + 14, 1]);
  g.tube(up(base, rim + 2), bend, 1.1, 1.1, 7, PAL.cyan, glow);
  g.tube(bend, add(bend, [7, 4, 2]), 1.1, 1.1, 7, PAL.yellow, glow);
}

function lipstick(g: GeoBuilder, base: V3, glow: boolean): void {
  g.tube(base, up(base, 25), 8, 8, 10, MALL.concrete);
  g.tube(up(base, 25), up(base, 37), 9.5, 9.5, 14, MALL.ink);
  g.tube(up(base, 31), up(base, 32.5), 9.7, 9.7, 14, PAL.yellow, true);
  g.tube(up(base, 37), up(base, 43), 7.6, 7.6, 14, PAL.yellow, glow);
  const [r, sides] = [6.2, 14];
  const rim = (k: number, y: number): V3 => add(base, [Math.cos((k / sides) * Math.PI * 2) * r, y, Math.sin((k / sides) * Math.PI * 2) * r]);
  const cut = (k: number) => 55 + 6 * Math.cos((k / sides) * Math.PI * 2);
  for (let k = 0; k < sides; k++) {
    const out = add(rim(k + 0.5, 0), [-base[0], 0, -base[2]]);
    g.quad(rim(k, 43), rim(k + 1, 43), rim(k + 1, cut(k + 1)), rim(k, cut(k)), PAL.hotPink, [out[0], 0, out[2]], glow);
    g.quad(rim(k, cut(k)), rim(k + 1, cut(k + 1)), up(base, 55), up(base, 55), oneOf([0xff7ab8, 0xff8cc4], k % 2 ? 0.9 : 0), UP, glow);
  }
}
