import * as THREE from 'three';
import type { TrackField } from '../../field';
import { add, GeoBuilder, mixHex, mul, rng, scaleHex, type SectorBuilder, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, onRoad } from '../../road';
import type { SignBuilder } from '../../signs';
import { LOT } from './palette';
import { facingTraffic, lengthOf, type Place, placeIn } from './place';
import { acrossOf, ball, barrel, crate, disc, frame, panel, ring, truss } from './props';
import { WINGS } from './stages';

const SIDES = [-1, 1] as const;
/** Bends indoors tighter than this get arrow boards, 1/m. */
const ARROW_CURVATURE = 1 / 125;

type Rand = () => number;
const pick = <T>(rand: Rand, from: readonly T[]): T => from[Math.floor(rand() * from.length)];

/** Calls `put` about every `metres` along both sides of a set. */
function along(field: TrackField, kind: string, metres: number, put: (place: Place, k: number, fraction: number) => void): void {
  const count = Math.floor(lengthOf(field, kind) / metres);
  for (let k = 0; k < count; k++) {
    for (const side of SIDES) {
      const fraction = (k + 0.5) / count;
      const place = placeIn(field, kind, fraction, side);
      if (place) put(place, k, fraction);
    }
  }
}

/** Everything that stands on the four indoor sets. */
export function buildSets(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  westernStreet(field, sectors, signs);
  cardboardCity(field, sectors);
  gameShow(field, sectors, signs);
  outerSpace(field, sectors);
  arrows(field, sectors);
}

function westernStreet(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const rand = rng(1881);
  const paint = [0xc05a3c, 0xe0b060, 0x5f9a86, 0xd88a5a, 0x8a5a7a, 0xe8d0a0];
  along(field, 'western', 13, ({ c, side, inward, ahead, at }, k) => {
    const g = sectors.at(c.s);
    const h = 5 + rand() * 2.6;
    const w = 11.5;
    const body = paint[(k * 2 + (side > 0 ? 3 : 0)) % paint.length];
    const p = frame(at(5.4), inward);
    const front = 1.5;
    g.box(p(0, 0, -1.2), [w, h - 1.2, 5.2], scaleHex(body, 0.75), { forward: inward });
    // The false front, taller than what is behind it.
    g.box(p(0, 0, front), [w, h, 0.3], body, { forward: inward });
    if (k % 2) g.box(p(0, h, front), [w * 0.5, 1.3, 0.3], body, { forward: inward });
    g.box(p(0, h - 0.3, front + 0.1), [w + 0.3, 0.35, 0.5], LOT.cream, { forward: inward });
    panel(g, p(0, 1.3, front + 0.2), inward, 1.9, 2.6, LOT.woodDark);
    for (const x of [-3.7, 3.7]) {
      panel(g, p(x, 1.8, front + 0.2), inward, 2.1, 1.7, LOT.cream);
      panel(g, p(x, 1.8, front + 0.24), inward, 1.7, 1.3, 0xffd880, true);
    }
    // Porch.
    g.box(p(0, 3, front + 1.2), [w, 0.2, 2.3], LOT.wood, { forward: inward, top: scaleHex(LOT.wood, 1.2) });
    for (const x of [-w / 2 + 0.3, -1.8, 1.8, w / 2 - 0.3]) g.tube(p(x, 0, front + 2.1), p(x, 3, front + 2.1), 0.11, 0.11, 4, LOT.woodDark);
    if (k % 3 === 1) signs.add(side > 0 ? 'SALOON' : 'HATS & HAY', p(0, h - 1.35, front + 0.3), inward, 7.2, 1.8);
    if (rand() < 0.6) barrel(g, add(at(1.5), mul(ahead, 5)), LOT.wood);
    if (rand() < 0.4) crate(g, add(at(1.6), mul(ahead, -4.6)), inward, 1.1, LOT.card);
  });
  for (const [f, side] of [[0.03, 1], [0.97, -1], [0.03, -1], [0.97, 1]] as const) {
    const place = placeIn(field, 'western', f, side);
    if (place) cactus(sectors.at(place.c.s), place.at(2.6), place.ahead);
  }
}

function cactus(g: GeoBuilder, base: V3, along: V3): void {
  const tone = 0x3f9a5a;
  const p = frame(base, acrossOf(along));
  g.tube(p(0, 0, 0), p(0, 4.4, 0), 0.5, 0.4, 7, tone);
  for (const [x, y, top] of [[1.3, 1.7, 3.5], [-1.2, 2.3, 3.8]]) {
    g.tube(p(0, y, 0), p(x, y + 0.2, 0), 0.3, 0.3, 6, scaleHex(tone, 0.9));
    g.tube(p(x, y, 0), p(x, top, 0), 0.32, 0.26, 6, tone);
  }
}

function cardboardCity(field: TrackField, sectors: SectorBuilder): void {
  const rand = rng(1954);
  const paint = [LOT.card, LOT.card, 0xb98a56, 0x8fb0a8, 0xd98a6a, 0xc8b0d0];
  // Where the robot stands, on the outside of the second bend.
  const robotAt = 0.55;
  along(field, 'monster', 7, ({ c, inward, at, side }, k, fraction) => {
    const g = sectors.at(c.s);
    for (const out of [4.2, 9.2]) {
      if (side === outside(field) && Math.abs(fraction - robotAt) < 0.14) continue;
      if (rand() < 0.12) continue;
      const [w, h] = [3.6 + rand() * 1.8, (out > 5 ? 6 : 3) + rand() * 5];
      const body = pick(rand, paint);
      const p = frame(at(out), inward);
      g.box(p(0, 0, 0), [w, h, 3], body, { forward: inward, top: scaleHex(LOT.card, 1.15) });
      const rows = Math.floor((h - 0.8) / 1.15);
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < 3; q++) {
          const lit = rand() < 0.45;
          panel(g, p((q - 1) * w * 0.29, 1 + r * 1.15, 1.54), inward, w * 0.18, 0.6, lit ? 0xffe27a : scaleHex(body, 0.45), lit);
        }
      }
      // A strut behind and tape across the front: nobody was meant to see it from here.
      if ((k + (out > 5 ? 1 : 0)) % 3 === 0) panel(g, p(0, h * 0.62, 1.58), inward, w, 0.22, 0xf0e0b0);
    }
  });
  const place = placeIn(field, 'monster', robotAt, 1);
  if (!place) return;
  const base = place.at(7.2);
  robot(sectors.at(place.c.s), base, facingTraffic(field, base, place.c.s, 62));
}

/** 1 or -1 for the side of the traffic that is on the right of the standard layout. */
const outside = (field: TrackField): 1 | -1 => (field.track.def.reversed ? -1 : 1);

/** Forty feet of tin menace, if they ever finish the other half. */
function robot(g: GeoBuilder, base: V3, facing: V3): void {
  const p = frame(base, facing);
  const [plate, dark, red] = [0xa8c4d0, 0x5a7484, 0xe04038];
  const box = (x: number, y: number, z: number, size: V3, color: number, unlit = false) => g.box(p(x, y, z), size, color, { forward: facing, unlit });
  for (const x of [-1.8, 1.8]) {
    box(x, 0, 0.3, [2.5, 0.9, 3.4], dark);
    box(x, 0.9, 0, [1.7, 2, 1.9], plate);
    box(x, 2.7, 0.1, [2, 0.7, 2.2], red);
    box(x, 3.4, 0, [1.6, 1.6, 1.8], plate);
  }
  box(0, 4.8, 0, [4.6, 1, 2.4], dark);
  // Plated on one side, ribs on the other.
  box(-1.4, 5.8, 0, [3, 4, 3], plate);
  box(-1.4, 7.4, 1.4, [1.9, 1.5, 0.4], red);
  for (let k = 0; k < 4; k++) {
    const y = 6.1 + k * 1.05;
    g.tube(p(0.1, y, 1.2), p(2.8, y, 1.1), 0.16, 0.16, 4, dark);
    g.tube(p(2.8, y, 1.1), p(2.8, y, -1.1), 0.16, 0.16, 4, dark);
  }
  g.tube(p(2.8, 5.8, 1.1), p(2.8, 9.8, 1.1), 0.2, 0.2, 4, dark);
  box(1.3, 6.5, 0, [1.5, 2.2, 1.2], PAL.cyan, true);
  box(0, 9.8, 0, [6.4, 0.5, 2.6], dark);
  // Head.
  box(0, 10.3, 0, [1.2, 0.5, 1.2], dark);
  box(0, 10.8, 0, [3.3, 2.5, 2.7], plate);
  box(0, 12.5, 0.1, [3.6, 0.45, 2.9], red);
  for (const x of [-0.85, 0.85]) box(x, 11.8, 1.4, [0.95, 0.6, 0.12], PAL.yellow, true);
  for (let k = 0; k < 5; k++) box(-1 + k * 0.5, 10.95, 1.4, [0.34, 0.5, 0.12], LOT.ink, true);
  g.tube(p(0, 13.3, 0), p(0, 14.6, 0), 0.1, 0.08, 4, dark);
  ball(g, p(0, 14.8, 0), 0.4, () => PAL.red, true, 6, 4);
  // One arm up, about to swat something; the other still to come.
  g.tube(p(-3.1, 9.3, 0), p(-4.5, 7.4, 0.8), 0.75, 0.65, 6, dark);
  g.tube(p(-4.5, 7.4, 0.8), p(-4.9, 10.9, 2), 0.7, 0.85, 6, plate);
  for (const [x, z] of [[-0.6, 0.3], [0.5, 0.5], [0, -0.6]]) g.tube(p(-4.9 + x, 10.8, 2 + z), p(-4.9 + x * 2, 12.4, 2.3 + z * 1.6), 0.28, 0.1, 4, red);
  for (const [y, z] of [[7.8, 0.2], [7.3, -0.3], [8.1, 0.5]]) g.tube(p(3.2, 9.4, 0), p(3.7, y, z), 0.09, 0.09, 3, pickWire(y));
  // Scaffolding on the unfinished side.
  const across = acrossOf(facing);
  for (const z of [-1.7, 1.7]) truss(g, p(5.1, 0, z), p(5.1, 11.5, z), 1.7, 8, across, LOT.gold);
  for (const y of [4, 7.6, 11.2]) box(5.1, y, 0, [2.3, 0.18, 4], LOT.wood);
}

const pickWire = (y: number) => (y > 8 ? PAL.yellow : y > 7.5 ? PAL.red : PAL.cyan);

/** A viewer in a seat. */
function guest(g: GeoBuilder, base: V3, forward: V3, shirt: number, skin: number): void {
  g.box(base, [0.62, 0.85, 0.42], shirt, { forward });
  g.box(add(base, [0, 0.88, 0]), [0.36, 0.4, 0.36], skin, { forward });
}

const SKIN = [0xffd8b8, 0xd8a078, 0x9a6848, 0xf0c098];

function gameShow(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const rand = rng(777);
  const shirts = [PAL.pink, PAL.cyan, PAL.yellow, PAL.mint, PAL.orange, PAL.white];
  // Seats round the inside, on steps.
  along(field, 'gameshow', 3.6, ({ c, i, side, inward, ahead, at }, k, fraction) => {
    const g = sectors.at(c.s);
    if (side !== outside(field) && fraction > 0.06 && fraction < 0.94) {
      // On the inside of the bend the rows are shorter than the road.
      const squeeze = 1 - Math.abs(field.curvature[i]) * 14;
      for (let row = 0; row < 3; row++) {
        const y = 0.5 + row * 1.1;
        g.box(at(5 + row * 2.1, -0.1), [3.7 * squeeze, y + 0.1, 2.1], row % 2 ? 0x5a22b0 : 0x7a34d8, { forward: inward, top: 0x9a5cf0 });
        for (const x of [-1, 0.6]) {
          if (rand() < 0.2) continue;
          guest(row === 2 ? sectors.extra(c.s) : g, add(at(5.1 + row * 2.1, y), mul(ahead, (x + rand() * 0.4) * squeeze)), inward, pick(rand, shirts), pick(rand, SKIN));
        }
      }
    }
    // Footlights.
    if (k % 2 === 0) g.box(at(2.2), [0.7, 0.5, 0.5], k % 4 ? LOT.gold : 0xffffff, { forward: inward, unlit: true });
  });
  // Contestants, opposite.
  [0.2, 0.29, 0.38].forEach((f, k) => {
    const place = placeIn(field, 'gameshow', f, 1);
    if (!place) return;
    const g = sectors.at(place.c.s);
    const facing = facingTraffic(field, place.at(6), place.c.s, 26);
    const p = frame(place.at(6), facing);
    const tone = [PAL.cyan, PAL.pink, PAL.yellow][k];
    g.box(p(0, 0, 0), [3.4, 0.6, 3.4], 0xffffff, { forward: facing });
    g.box(p(0, 0.6, 0.9), [2.5, 1.5, 0.8], tone, { forward: facing, unlit: true });
    panel(g, p(0, 1.35, 1.34), facing, 1.7, 0.8, LOT.ink, true);
    guest(g, p(0, 1.7, -0.2), facing, [PAL.orange, PAL.mint, PAL.violet][k], SKIN[k]);
    g.tube(p(0, 0.6, -0.2), p(0, 1.8, -0.2), 0.3, 0.35, 5, LOT.ink);
    g.star(p(0, 4.6, -0.6), acrossOf(facing), UP, 1.1, 0.25, tone);
    g.tube(p(0, 0.6, -0.6), p(0, 4, -0.6), 0.08, 0.08, 4, LOT.steel);
  });
  const banner = field.landmark('gameshow', 0.42);
  if (banner !== null) {
    const c = field.track.samples[banner];
    const f = forwardOf(c);
    const centre = onRoad(c, 0, 9.4);
    sectors.at(c.s).box(add(centre, [0, -1.75, 0]), [13.4, 3.5, 0.5], LOT.gold, { forward: f, unlit: true });
    for (const s of [-1, 1]) signs.add('WIN BIG', add(centre, mul(f, s * 0.3)), mul(f, s), 12.6, 3.15);
  }
  for (const [f, side] of [[0.1, 1], [0.93, 1]] as const) {
    const place = placeIn(field, 'gameshow', f, side);
    if (place) signs.add('APPLAUSE', place.at(WINGS - 0.3, 6.6), place.inward, 10, 2.5);
  }
}

function outerSpace(field: TrackField, sectors: SectorBuilder): void {
  const rand = rng(2001);
  const S = field.track.samples;
  S.forEach((c, i) => {
    if (field.zones[i] !== 'space') return;
    const g = sectors.at(c.s);
    for (const side of SIDES) {
      const inward = mul([c.right.x, 0, c.right.z], -side);
      const wall = c.width / 2 + WINGS - 0.15;
      if (rand() < 0.75) {
        const size = 0.18 + rand() * rand() * 0.5;
        panel(g, onRoad(c, side * wall, 4 + rand() * 9.3), inward, size, size, pick(rand, [0xffffff, 0xffffff, 0xbfe8ff, 0xffe8a0, 0xffb0d8]), true);
      }
      if (rand() < 0.5) {
        const at = onRoad(c, side * rand() * c.width * 0.9, 16.2);
        const s = 0.16;
        g.quad(add(at, [-s, 0, -s]), add(at, [s, 0, -s]), add(at, [s, 0, s]), add(at, [-s, 0, s]), 0xffffff, [0, -1, 0], true);
      }
    }
  });
  along(field, 'space', 11, ({ c, at }, k) => {
    const g = sectors.at(c.s);
    crater(g, at(3 + rand() * 6, 0.02), 1.1 + rand() * 1.5);
    if (k % 2) g.tube(at(6 + rand() * 4, -0.4), at(6 + rand() * 4, 1.2 + rand() * 2), 1.5, 0, 5, 0x7a80a0);
  });
  const hang = (f: number, side: 1 | -1, out: number, up: number, build: (g: GeoBuilder, centre: V3) => void) => {
    const place = placeIn(field, 'space', f, side);
    if (!place) return;
    const g = sectors.at(place.c.s);
    const centre = place.at(out, up);
    g.tube(centre, [centre[0], place.c.pos.y + 17, centre[2]], 0.05, 0.05, 3, LOT.steel, true);
    build(g, centre);
  };
  const banded = (tones: readonly number[]) => (row: number) => tones[row % tones.length];
  // Low enough to pass close by, clear of the road.
  hang(0.1, -1, 5.5, 6.4, (g, o) => ball(g, o, 3, banded([0xff7a3a, 0xffa050, 0xffd890, 0xff8a48]), false, 11, 8));
  hang(0.24, 1, 5.8, 7.4, (g, o) => {
    ball(g, o, 2.5, banded([0xf0c060, 0xffe09a, 0xe8a850]), false, 10, 7);
    const tilt: V3 = [0.94, 0.34, 0];
    ring(g, o, tilt, [0, 0, 1], 3.9, 0.24, (k) => (k % 2 ? 0xffb0e0 : 0xd880ff), true, 18, 4);
    ring(g, o, tilt, [0, 0, 1], 4.7, 0.16, () => PAL.cyan, true, 18, 4);
  });
  hang(0.44, -1, 5, 5.6, (g, o) => ball(g, o, 2.2, (row, k) => ((row * 3 + k * 5) % 7 < 3 ? 0x4fd08a : 0x2f8ae8), false, 10, 7));
  hang(0.58, 1, 6, 7.8, saucer);
  hang(0.76, -1, 5.6, 7, (g, o) => ball(g, o, 3.3, (row, k) => ((row + k) % 5 === 0 ? 0xb04898 : 0xe070c0), false, 11, 8));
  hang(0.92, 1, 5, 6, (g, o) => ball(g, o, 1.8, (row, k) => ((row * k) % 4 === 1 ? 0xa8b0c8 : 0xdfe4f4), false, 9, 6));

  const pad = placeIn(field, 'space', 0.34, -1);
  if (pad) rocket(sectors.at(pad.c.s), pad.at(7.5));
  const flag = placeIn(field, 'space', 0.68, 1);
  if (flag) spaceman(sectors.at(flag.c.s), flag.at(4.5), facingTraffic(field, flag.at(4.5), flag.c.s, 30));
}

function crater(g: GeoBuilder, centre: V3, r: number): void {
  const rim = (k: number, grow: number, up: number): V3 => add(centre, [Math.cos((k / 9) * Math.PI * 2) * r * grow, up, Math.sin((k / 9) * Math.PI * 2) * r * grow]);
  for (let k = 0; k < 9; k++) {
    g.quad(rim(k, 1.3, 0), rim(k + 1, 1.3, 0), rim(k + 1, 1, 0.35), rim(k, 1, 0.35), 0xa8aecb, UP, true);
    g.quad(rim(k, 1, 0.35), rim(k + 1, 1, 0.35), rim(k + 1, 0.6, 0.03), rim(k, 0.6, 0.03), 0x545a7c, UP, true);
    g.tri(add(centre, [0, 0.03, 0]), rim(k + 1, 0.6, 0.03), rim(k, 0.6, 0.03), 0x454a6a, true);
  }
}

function saucer(g: GeoBuilder, o: V3): void {
  g.tube(add(o, [0, -0.7, 0]), o, 1, 3.4, 12, 0x9fb4c8);
  g.tube(o, add(o, [0, 0.6, 0]), 3.4, 1.5, 12, 0xc8dcea);
  ball(g, add(o, [0, 0.7, 0]), 1.4, () => 0x7affc0, true, 8, 6);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    g.box(add(o, [Math.cos(a) * 3.2, -0.2, Math.sin(a) * 3.2]), [0.45, 0.35, 0.45], k % 2 ? PAL.red : PAL.yellow, { unlit: true });
  }
}

function rocket(g: GeoBuilder, base: V3): void {
  const up = (y: number): V3 => add(base, [0, y, 0]);
  g.tube(up(1.4), up(3), 0.9, 1.5, 8, 0xe8eef4);
  g.tube(up(3), up(7.6), 1.5, 1.3, 8, 0xffffff);
  g.tube(up(7.6), up(8.6), 1.3, 0.95, 8, PAL.red);
  g.tube(up(8.6), up(11), 0.95, 0, 8, PAL.red);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const out: V3 = [Math.cos(a), 0, Math.sin(a)];
    for (const flip of [0, 1]) {
      const [p, q, r] = [add(up(4), mul(out, 1.3)), add(up(0), mul(out, 3)), add(up(1.8), mul(out, 1.2))];
      if (flip) g.tri(p, q, r, PAL.red);
      else g.tri(p, r, q, scaleHex(PAL.red, 0.8));
    }
    ball(g, add(up(5.8), mul(out, 1.32)), 0.42, () => PAL.cyan, true, 6, 4);
  }
}

function spaceman(g: GeoBuilder, base: V3, facing: V3): void {
  const p = frame(base, facing);
  for (const x of [-0.4, 0.4]) g.box(p(x, 0, 0), [0.6, 1.5, 0.7], 0xf4f4ff, { forward: facing });
  g.box(p(0, 1.4, 0), [1.6, 1.6, 1], 0xffffff, { forward: facing });
  g.box(p(0, 1.5, -0.75), [1.2, 1.4, 0.6], 0xb8c0d8, { forward: facing });
  ball(g, p(0, 3.6, 0), 0.75, (row) => (row === 2 || row === 3 ? LOT.gold : 0xffffff), false, 8, 6);
  g.tube(p(0.9, 2.7, 0), p(1.9, 3.5, 0.3), 0.25, 0.22, 5, 0xf4f4ff);
  g.tube(p(2, 0, 0.3), p(2, 5.6, 0.3), 0.07, 0.07, 4, LOT.steel);
  g.box(p(3.2, 4.1, 0.3), [2.3, 1.4, 0.08], PAL.hotPink, { forward: facing, unlit: true });
  g.star(p(3.2, 4.8, 0.36), acrossOf(facing), UP, 0.5, 0.05, PAL.yellow);
}

/** Lit arrows round the outside of the bends indoors, where there are no roadside boards. */
function arrows(field: TrackField, sectors: SectorBuilder): void {
  field.track.samples.forEach((c, i) => {
    const bend = field.curvature[i];
    if (!field.indoors[i] || Math.abs(bend) < ARROW_CURVATURE || i % 6) return;
    const g = sectors.at(c.s);
    const side = bend > 0 ? -1 : 1;
    const base = onRoad(c, side * (c.width / 2 + 1.3), 0.95);
    const facing = facingTraffic(field, base, c.s, 26);
    const p = frame(base, facing);
    // The viewer's right is `x`; the arrow points the way the road goes.
    const to = bend > 0 ? 1 : -1;
    g.box(base, [2.9, 2.1, 0.16], LOT.ink, { forward: facing, unlit: true });
    for (const x of [-0.75, 0.25]) {
      const q = (u: number, y: number) => p((x + u) * to, y, 0.12);
      g.quad(q(-0.4, 1.95), q(0.1, 1.95), q(0.7, 1.05), q(0.2, 1.05), PAL.yellow, facing, true);
      g.quad(q(-0.4, 0.15), q(0.1, 0.15), q(0.7, 1.05), q(0.2, 1.05), PAL.yellow, facing, true);
    }
  });
}

/** The prize wheel, dead ahead on the way in to the game show. */
export class PrizeWheel {
  readonly group = new THREE.Group();
  private wheel: THREE.Mesh;

  static create(field: TrackField, material: THREE.Material): PrizeWheel | null {
    const place = placeIn(field, 'gameshow', 0.7, 1);
    if (!place) return null;
    const base = place.at(7.6);
    return new PrizeWheel(base, facingTraffic(field, base, place.c.s, 80), material);
  }

  private constructor(base: V3, facing: V3, material: THREE.Material) {
    const R = 6.4;
    const hub = 7.9;
    const still = new GeoBuilder();
    still.box([0, 0, -0.8], [9, 0.9, 5], 0x7a34d8, { top: 0xb080ff });
    still.box([0, 0, 1.75], [9.2, 0.5, 0.3], LOT.gold);
    for (const x of [-2.6, 2.6]) still.tube([x, 0.9, -1.4], [x * 0.2, hub, -1], 0.5, 0.4, 5, LOT.gold);
    still.tri([-0.8, hub + R + 1.5, 0.9], [0, hub + R - 0.5, 0.9], [0.8, hub + R + 1.5, 0.9], PAL.red);
    const w = new GeoBuilder();
    const tones = [PAL.hotPink, LOT.gold, PAL.cyan, 0xffffff, PAL.violet, LOT.orange, PAL.mint, PAL.red];
    const slices = 16;
    const at = (k: number, r: number, z: number): V3 => [Math.cos((k / slices) * Math.PI * 2) * r, Math.sin((k / slices) * Math.PI * 2) * r, z];
    disc(w, [0, 0, 0], [0, 0, 1], R, slices, (k) => tones[k % tones.length]);
    disc(w, [0, 0, -0.3], [0, 0, -1], R, slices, () => 0x4a1a86);
    for (let k = 0; k < slices; k++) {
      w.tube(at(k, R, 0), at(k + 1, R, 0), 0.32, 0.32, 5, LOT.gold);
      w.tube(at(k, 1, 0.08), at(k, R, 0.08), 0.07, 0.07, 3, LOT.ink);
      ball(w, at(k, R, 0.4), 0.26, () => (k % 2 ? 0xffffff : PAL.red), true, 5, 4);
      // A mark on each prize, so that the turning shows.
      w.star(at(k + 0.5, R * 0.72, 0.1), [1, 0, 0], UP, 0.62, 0.1, mixHex(tones[k % tones.length], LOT.ink, 0.65));
    }
    disc(w, [0, 0, 0.2], [0, 0, 1], 1.3, 10, () => LOT.gold);
    w.star([0, 0, 0.3], [1, 0, 0], UP, 1.1, 0.3, PAL.hotPink);
    this.wheel = new THREE.Mesh(w.build(), material);
    this.wheel.position.y = hub;
    this.group.add(new THREE.Mesh(still.build(), material), this.wheel);
    this.group.position.set(...base);
    this.group.rotation.y = Math.atan2(facing[0], facing[2]);
  }

  update(time: number): void {
    this.wheel.rotation.z = -time * 0.7;
  }
}
