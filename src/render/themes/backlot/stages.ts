import type { TrackSample, ZoneKind } from '../../../track/types';
import type { TrackField } from '../../field';
import { add, type GeoBuilder, mixHex, mul, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, HEADROOM, type Interior, onRoad, rightOf } from '../../road';
import { LOT } from './palette';
import { numeral } from './props';

/** Metres from the edge of the road to the walls of a sound stage. The sets stand in between. */
export const WINGS = 13;
/** Metres up to where the roof begins to bow, and to the top of it. */
const EAVES = 14;
const CROWN = 18.5;
/** Track samples from one row of lamps to the next, and how high they hang. */
export const RIG_EVERY = 14;
const RIG_HEIGHT = 11.5;
const DOOR_HEIGHT = HEADROOM + 1.4;
const SHELL = 0.9;

interface SetLook {
  number: number;
  /** Outside: the walls, and the paint round the door. */
  body: number;
  trim: number;
  /** Bands across the floor. */
  floor: readonly [number, number];
  /** The painted cloth on the walls, from the floor up: how high each band goes and its colour. */
  cloth(i: number): readonly (readonly [top: number, color: number])[];
  roof: number;
  /** Of the lamps, and how strongly they tint the road below. */
  lamp: number;
  pool: number;
  /** What is left of the colour of the road away from them. */
  dim: number;
}

/** A jagged skyline, painted: 0..1 for each stretch of wall. */
const jag = (i: number, every: number): number => {
  const n = Math.sin(Math.floor(i / every) * 91.7) * 43758.5453;
  return n - Math.floor(n);
};

const SETS: Readonly<Record<string, SetLook>> = {
  // A desert afternoon, with mesas.
  western: {
    number: 1,
    body: LOT.cream,
    trim: LOT.coral,
    floor: [0xe0a860, 0xd89c56],
    cloth: (i) => {
      const mesa = 3.4 + Math.round(jag(i, 7) * 3) * 1.1;
      return [[2, 0xc8743c], [mesa, 0xd9583c], [mesa + 0.9, 0xffd890], [9.5, 0x9ce0dc], [EAVES, 0x3fb4d0]];
    },
    roof: 0x2a6f86,
    lamp: 0xfff0b8,
    pool: 0.25,
    dim: 0.86,
  },
  // A red alert over a city of cardboard.
  monster: {
    number: 2,
    body: LOT.teal,
    trim: LOT.gold,
    floor: [0x6e6a74, 0x77737e],
    cloth: (i) => {
      const roofs = 4 + Math.round(jag(i, 4) * 4) * 1.4;
      return [[roofs, jag(i, 4) > 0.5 ? 0x51264a : 0x63305a], [roofs + 0.5, 0xffd060], [10.5, 0xff7a3a], [EAVES, 0xd8303c]];
    },
    roof: 0x7a1c34,
    lamp: 0xffb070,
    pool: 0.28,
    dim: 0.78,
  },
  // Bulbs, stripes and somebody shouting a number.
  gameshow: {
    number: 3,
    body: LOT.coral,
    trim: LOT.cream,
    floor: [0x7a2fd0, 0x3fc8e8],
    cloth: (i) => {
      const stripe = [PAL.hotPink, LOT.gold, PAL.cyan, 0x8a3cf0][Math.floor(i / 4) % 4];
      return [[1.2, LOT.gold], [9, stripe], [9.8, i % 4 ? 0xfffbe0 : LOT.gold], [EAVES, scaleHex(stripe, 0.62)]];
    },
    roof: 0x4a1a86,
    lamp: 0xffffff,
    pool: 0.3,
    dim: 0.95,
  },
  // Black cloth, and moon dust.
  space: {
    number: 4,
    body: 0x35566e,
    trim: PAL.cyan,
    floor: [0x8d93b0, 0x858ba8],
    cloth: (i) => {
      const crags = 1.4 + Math.round(jag(i, 5) * 3) * 0.8;
      return [[crags, 0x6a7096], [EAVES, 0x070b24]];
    },
    roof: 0x04061a,
    lamp: 0x9fd8ff,
    pool: 0.26,
    dim: 0.6,
  },
};

const setOf = (zone: ZoneKind | null): SetLook => SETS[zone ?? ''] ?? SETS.western;

/** 1 under a row of lamps, falling to nothing between them. */
function pool(i: number): number {
  const k = i % RIG_EVERY;
  const d = Math.min(k, RIG_EVERY - k);
  return Math.exp(-((d / 3) ** 2));
}

/** Across the roof, from wall to wall: how far out, as a fraction, and how high. */
const BOW: readonly (readonly [number, number])[] = [[-1, EAVES], [-0.66, 17], [-0.24, CROWN], [0.24, CROWN], [0.66, 17], [1, EAVES]];

function shell(look: SetLook, g: GeoBuilder, a: TrackSample, b: TrackSample, i: number): void {
  const half = (c: TrackSample) => c.width / 2 + WINGS;
  const right = rightOf(a);
  const cloth = look.cloth(i);
  const floor = mixHex(scaleHex(look.floor[Math.floor(i / 4) % 2], look.dim), look.lamp, pool(i) * look.pool);
  for (const side of [-1, 1]) {
    const inward = mul(right, -side);
    const at = (c: TrackSample, out: number, up: number) => onRoad(c, side * out, up);
    g.quad(at(a, a.width / 2 + 0.4, -0.05), at(b, b.width / 2 + 0.4, -0.05), at(b, half(b), -0.05), at(a, half(a), -0.05), floor, UP, true);
    let from = -0.05;
    for (const [top, color] of cloth) {
      g.quad(at(a, half(a), from), at(b, half(b), from), at(b, half(b), top), at(a, half(a), top), color, inward, true);
      from = top;
    }
    // Outside.
    const O = SHELL;
    const face = mul(right, side);
    const body = Math.floor(i / 10) % 2 ? look.body : scaleHex(look.body, 0.92);
    g.quad(at(a, half(a) + O, -9), at(b, half(b) + O, -9), at(b, half(b) + O, EAVES - 1.4), at(a, half(a) + O, EAVES - 1.4), body, face);
    g.quad(at(a, half(a) + O, EAVES - 1.4), at(b, half(b) + O, EAVES - 1.4), at(b, half(b) + O, EAVES), at(a, half(a) + O, EAVES), look.trim, face);
  }
  BOW.slice(1).forEach(([x1, y1], k) => {
    const [x0, y0] = BOW[k];
    const p = (c: TrackSample, x: number, y: number, grow: number) => onRoad(c, x * (half(c) + grow), y);
    g.quad(p(a, x0, y0 - 0.5, 0), p(b, x0, y0 - 0.5, 0), p(b, x1, y1 - 0.5, 0), p(a, x1, y1 - 0.5, 0), scaleHex(look.roof, 0.9 + (k % 2) * 0.12), [0, -1, 0], true);
    g.quad(p(a, x0, y0, SHELL), p(b, x0, y0, SHELL), p(b, x1, y1, SHELL), p(a, x1, y1, SHELL), LOT.steel, UP);
  });
  if (i % RIG_EVERY === 0) rig(g, a, look);
}

/** A pipe across the stage with lamps along it. */
function rig(g: GeoBuilder, c: TrackSample, look: SetLook): void {
  const f = forwardOf(c);
  const reach = c.width / 2 + WINGS;
  g.tube(onRoad(c, -reach, RIG_HEIGHT), onRoad(c, reach, RIG_HEIGHT), 0.12, 0.12, 4, LOT.ink, true);
  for (let k = -2; k <= 2; k++) {
    const at = onRoad(c, k * c.width * 0.26, RIG_HEIGHT);
    g.box(add(at, [0, -1.25, 0]), [1.15, 1, 1.15], scaleHex(LOT.steel, 0.5), { forward: f, unlit: true });
    g.box(add(at, [0, -1.4, 0]), [0.9, 0.16, 0.9], look.lamp, { forward: f, unlit: true });
  }
}

/** The end wall of a stage, with its elephant door open: numbered on the outside, bare on the inside. */
function portal(look: SetLook, g: GeoBuilder, c: TrackSample, dir: 1 | -1): void {
  const out = mul(forwardOf(c), dir);
  const door = c.width / 2 + 0.45;
  const wall = c.width / 2 + WINGS + SHELL;
  for (const [face, color, off] of [[out, look.body, 0.35], [mul(out, -1), scaleHex(look.roof, 0.75), 0.05]] as const) {
    const inside = face !== out;
    const p = (x: number, y: number, z: number = off) => add(onRoad(c, x, y), mul(face, z));
    for (const s of [-1, 1]) g.quad(p(s * door, inside ? 0 : -9), p(s * wall, inside ? 0 : -9), p(s * wall, EAVES), p(s * door, EAVES), color, face, inside);
    g.quad(p(-door, DOOR_HEIGHT), p(door, DOOR_HEIGHT), p(door, EAVES), p(-door, EAVES), color, face, inside);
    BOW.slice(1).forEach(([x1, y1], k) => {
      const [x0, y0] = BOW[k];
      g.quad(p(x0 * wall, EAVES), p(x1 * wall, EAVES), p(x1 * wall, y1), p(x0 * wall, y0), color, face, inside);
    });
    // The frame of the door: warning stripes outside, a work light round it inside.
    const frame = (x0: number, y0: number, x1: number, y1: number, tone: number) => g.quad(p(x0, y0, off + 0.1), p(x1, y0, off + 0.1), p(x1, y1, off + 0.1), p(x0, y1, off + 0.1), tone, face, true);
    const T = 0.8;
    for (let k = 0; k < 8; k++) {
      const tone = inside ? look.lamp : k % 2 ? LOT.ink : look.trim;
      const [y0, y1] = [(k / 8) * DOOR_HEIGHT, ((k + 1) / 8) * DOOR_HEIGHT];
      frame(-door - T, y0, -door, y1, tone);
      frame(door, y0, door + T, y1, tone);
    }
    for (let k = 0; k < 16; k++) frame(-door + (k / 16) * door * 2, DOOR_HEIGHT, -door + ((k + 1) / 16) * door * 2, DOOR_HEIGHT + T, inside ? look.lamp : k % 2 ? look.trim : LOT.ink);
    if (!inside) for (const s of [-1, 1]) numeral(g, look.number, p(s * (door + 6.6), 6.4, off + 0.05), face, 7.5, look.trim, true);
    // Something solid to stop at either side, or the wall has no thickness.
    for (const s of [-1, 1]) g.quad(p(s * door, 0, 0.6), p(s * door, 0, -0.6), p(s * door, DOOR_HEIGHT, -0.6), p(s * door, DOOR_HEIGHT, 0.6), LOT.ink, mul(rightOf(c), -s), true);
  }
}

/** `field` is for looking ahead: the walls go up two samples at a time, which is as smooth as anyone can see. */
export function interiorOf(field: TrackField, zone: ZoneKind | null): Interior {
  const look = setOf(zone);
  const S = field.track.samples;
  const same = (i: number) => field.zones[i % S.length] === zone;
  return {
    lit: (color, i) => mixHex(scaleHex(color, look.dim), look.lamp, pool(i) * look.pool),
    shell: (g, a, b, i) => {
      const paired = i % 2 === 0 ? same(i + 1) : i > 0 && same(i - 1);
      if (!paired) shell(look, g, a, b, i);
      else if (i % 2 === 0) shell(look, g, a, S[(i + 2) % S.length], i);
    },
    portal: (g, c, dir) => portal(look, g, c, dir),
  };
}

/** Where on a stage's end wall its number and lamp go, `out` metres in front of it. */
export const overDoor = (c: TrackSample, lateral: number, up: number, facing: V3): V3 => add(onRoad(c, lateral, up), mul(facing, 0.55));
