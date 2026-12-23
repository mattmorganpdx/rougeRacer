import * as THREE from 'three';
import type { TrackField } from '../../field';
import { add, GeoBuilder, mul, scaleHex, type SectorBuilder, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, HEADROOM, onRoad, rightOf } from '../../road';
import { BILLBOARD, type SignBuilder } from '../../signs';
import { ALPINE } from './palette';
import { across, beside, local, type Spot, toward } from './place';

/** The start gate: two peaks of timber and neon either side of a higher one, with the stage lights on it. */
export function buildStartGate(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const c = field.track.sampleAt(0);
  const g = sectors.at(0);
  const f = forwardOf(c);
  const p = (x: number, y: number, z = 0): V3 => add(onRoad(c, x, y), mul(f, z));
  const half = c.width / 2;
  const foot = half + 5.2;
  const [beam, top] = [8.6, 19];
  /** A timber with a neon edge on both sides. */
  const timber = (a: [number, number], b: [number, number], r: number, neon: number) => {
    g.tube(p(...a), p(...b), r, r, 4, ALPINE.timber);
    for (const z of [-1, 1]) g.tube(p(...a, z * (r + 0.12)), p(...b, z * (r + 0.12)), 0.17, 0.17, 3, neon, true);
  };
  for (const s of [-1, 1]) {
    timber([s * foot, -0.4], [0, top], 0.75, PAL.cyan);
    timber([s * (foot + 5.5), -0.4], [s * (foot - 0.6), 12], 0.5, PAL.hotPink);
    timber([s * (foot - 5.2), -0.4 + 9.3], [s * (foot - 0.6), 12], 0.5, PAL.hotPink);
    // Snow lies along the top of it.
    g.tube(p(s * (foot - 0.6), 12.4), p(s * (foot - 2.4), 11.2), 0.7, 0.3, 4, ALPINE.snow);
    for (let k = 0; k < 3; k++) {
      const cab = p(s * (half + 3.4), -0.3 + k * 2.2, -2.4);
      g.box(cab, [2.4, 2.1, 1.9], PAL.ink, { forward: f, top: k === 2 ? ALPINE.snow : PAL.plaza });
      for (const z of [-1, 1]) {
        const at = add(cab, add(mul(f, z * 0.97), [0, 1.05, 0]));
        g.tube(at, add(at, mul(f, z * 0.06)), 0.8, 0.8, 8, k % 2 ? PAL.mint : PAL.hotPink, true);
        g.tube(at, add(at, mul(f, z * 0.1)), 0.36, 0.36, 6, PAL.ink, true);
      }
    }
  }
  g.box(p(0, beam), [15.6, 4.1, 1.5], PAL.cyan, { forward: f, unlit: true, top: ALPINE.snow });
  signs.add('GLAMOUR PRIX', p(0, beam + 2.05, -0.8), mul(f, -1), 15, 3.75);
  signs.add('LASER PEAK', p(0, beam + 2.05, 0.8), f, 15, 3.75);
  g.star(p(0, top + 1.6), rightOf(c), UP, 3.1, 0.7, PAL.yellow);
  g.star(p(0, top + 1.6), rightOf(c), UP, 3.8, 0.4, PAL.hotPink);
}

export interface Observatory {
  spot: Spot;
  /** Where the lasers come from. */
  slit: V3;
}

/** On a crag on the outside of the bend at the top, straight ahead of whoever comes along the ridge. */
export function placeObservatory(field: TrackField): Observatory | null {
  const spot = beside(field, 'ridge', 0.63, -1, 33, 60, 31);
  if (!spot) return null;
  const base: V3 = [spot.base[0], spot.c.pos.y + 3, spot.base[2]];
  return { spot: { ...spot, base }, slit: add(base, [0, 30, 0]) };
}

export function buildObservatory(field: TrackField, sectors: SectorBuilder, signs: SignBuilder, { spot: { base, toRoad, c } }: Observatory): void {
  const g = sectors.at(c.s);
  const ground = field.ground(base[0], base[2]).y;
  g.tube([base[0], ground - 16, base[2]], add(base, [0, -2, 0]), 31, 22, 9, ALPINE.rock);
  g.tube(add(base, [0, -2.1, 0]), base, 22.6, 20.5, 9, ALPINE.snow);
  const [R, drum] = [15, 9];
  g.tube(base, add(base, [0, drum, 0]), R, R, 16, 0xcfd4ff);
  g.tube(add(base, [0, drum - 0.2, 0]), add(base, [0, drum + 0.9, 0]), R + 0.7, R + 0.7, 16, PAL.hotPink, true);
  g.tube(add(base, [0, 0.3, 0]), add(base, [0, 0.9, 0]), R + 0.3, R + 0.3, 16, PAL.cyan, true);
  const point = (lat: number, az: number, r = R): V3 => add(base, [Math.sin(az) * Math.cos(lat) * r, drum + 0.9 + Math.sin(lat) * r, Math.cos(az) * Math.cos(lat) * r]);
  const [N, rows] = [16, 5];
  // The slit is open towards the road, and glows.
  const open = Math.atan2(toRoad[0], toRoad[2]) + 0.35;
  for (let j = 0; j < rows; j++) {
    const [a, b] = [(j / rows) * (Math.PI / 2), ((j + 1) / rows) * (Math.PI / 2)];
    for (let i = 0; i < N; i++) {
      const [u, v] = [open + ((i - 0.5) / N) * Math.PI * 2, open + ((i + 0.5) / N) * Math.PI * 2];
      const slit = i === 0 && j > 0;
      const tone = slit ? (j % 2 ? PAL.mint : PAL.white) : i % 2 ? 0xe8ecff : 0xb8c0f4;
      const out = add(point((a + b) / 2, (u + v) / 2), mul(add(base, [0, drum, 0]), -1));
      g.quad(point(a, u), point(a, v), point(b, v), point(b, u), tone, out, slit);
    }
  }
  // Windows round the drum.
  for (let i = 0; i < 16; i++) {
    const az = ((i + 0.5) / 16) * Math.PI * 2;
    const out: V3 = [Math.sin(az), 0, Math.cos(az)];
    g.box(add(base, add(mul(out, R * 0.985), [0, 3.4, 0])), [2.6, 2.6, 0.4], i % 3 ? 0xffe08a : PAL.pink, { forward: out, unlit: true });
  }
  // Facing the cars as they come up to the bend, not square on to the road.
  const facing = toward(base, onRoad(field.track.sampleAt(c.s - 70), 0));
  const board = add(base, add(mul(facing, R + 2.6), [0, 6.4, 0]));
  g.box(add(board, add(mul(facing, -0.3), [0, -2.5, 0])), [18.8, 5, 0.4], PAL.violet, { forward: facing, unlit: true, top: ALPINE.snow });
  signs.add('OBSERVATORY', board, facing, 18, 4.5);

  // Dishes along the ridge that listen to the show.
  for (const [fraction, side] of [[0.2, 1], [0.36, -1], [0.86, 1]] as const) {
    const at = beside(field, 'ridge', fraction, side, 13, 24, 11);
    if (at) dish(sectors.at(at.c.s), at, side);
  }
}

function dish(g: GeoBuilder, { base, toRoad }: Spot, side: number): void {
  const neck = add(base, [0, 7, 0]);
  g.tube(add(base, [0, -4, 0]), neck, 1.5, 0.7, 5, PAL.steel);
  const aim = mul(add(mul(toRoad, 0.75), add(mul(across(toRoad), 0.35 * side), [0, 0.8, 0])), 1 / 1.15);
  const u = across([toRoad[0], 0, toRoad[2]]);
  const v: V3 = [aim[1] * u[2], aim[2] * u[0] - aim[0] * u[2], -aim[1] * u[0]];
  const ring = (i: number, r: number, h: number): V3 => {
    const a = (i / 10) * Math.PI * 2;
    return add(neck, add(mul(aim, h), add(mul(u, Math.cos(a) * r), mul(v, Math.sin(a) * r))));
  };
  for (let i = 0; i < 10; i++) {
    g.quad(ring(i, 1, 0.4), ring(i + 1, 1, 0.4), ring(i + 1, 5.6, 2.6), ring(i, 5.6, 2.6), i % 2 ? 0xf4f6ff : 0xccd4ff, aim);
    g.quad(ring(i, 1, 0.3), ring(i + 1, 1, 0.3), ring(i + 1, 5.7, 2.5), ring(i, 5.7, 2.5), ALPINE.rock, mul(aim, -1));
    g.tube(ring(i, 5.65, 2.6), ring(i + 1, 5.65, 2.6), 0.16, 0.16, 3, i % 2 ? PAL.cyan : PAL.hotPink, true);
  }
  const eye = add(neck, mul(aim, 5));
  for (const i of [0, 3, 7]) g.tube(ring(i, 5, 2.4), eye, 0.1, 0.1, 3, PAL.white);
  g.box(add(eye, [0, -0.4, 0]), [0.9, 0.9, 0.9], PAL.red, { unlit: true });
}

/** Tonight's poster, on the outside of one of the hairpins and facing the cars as they arrive. */
export function buildPoster(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): Spot | null {
  const spot = beside(field, 'pines', 0.43, 1, 12, 40, 12);
  if (!spot) return null;
  const { base, c } = spot;
  const facing = toward(base, onRoad(field.track.sampleAt(c.s - 60), 0));
  const p = local(base, facing);
  const g = sectors.at(c.s);
  const [w, h] = [21, 7.9];
  const level = c.pos.y - base[1] + 9;
  for (const x of [-7, 7]) g.tube(p(x, -3, -0.7), p(x, level + 3, -0.7), 0.45, 0.4, 5, ALPINE.timberDark);
  g.box(p(0, level - h / 2 - 0.4, -0.35), [w + 0.9, h + 0.8, 0.5], PAL.mint, { forward: facing, unlit: true, top: ALPINE.snow });
  g.box(p(0, level + h / 2 + 0.4, -0.35), [w + 1.4, 0.5, 1.2], ALPINE.snow, { forward: facing });
  signs.add(BILLBOARD, p(0, level, 0), facing, w, h);
  return spot;
}

/** A guitar as tall as a church, carved out of the lake and lit from inside. */
export function placeIceGuitar(field: TrackField): Spot | null {
  return beside(field, 'lake', 0.55, 1, 30, 80, 26);
}

export function buildIceGuitar(field: TrackField, sectors: SectorBuilder, { base, c }: Spot, level: number): void {
  const g = sectors.at(c.s);
  const foot: V3 = [base[0], level, base[2]];
  // It leans back a little and shows its face to the traffic.
  const facing = toward(foot, onRoad(field.track.sampleAt(c.s - 110), 0));
  const side = across(facing);
  const [lean, tilt, scale] = [0.12, 0.3, 1.3];
  const up: V3 = add(add(mul(UP, Math.cos(tilt)), mul(side, Math.sin(tilt))), mul(facing, -lean));
  const wide: V3 = add(mul(side, Math.cos(tilt)), mul(UP, -Math.sin(tilt)));
  const at = (x: number, y: number, z: number): V3 => add(foot, mul(add(add(mul(wide, x), mul(up, y)), mul(facing, z)), scale));
  const slab = (outline: [number, number][], depth: number, tone: number, edge: number, unlit = false) => {
    const mid = outline.reduce<[number, number]>((a, [x, y]) => [a[0] + x / outline.length, a[1] + y / outline.length], [0, 0]);
    outline.forEach(([x, y], i) => {
      const [x1, y1] = outline[(i + 1) % outline.length];
      const facet = scaleHex(tone, 0.86 + 0.16 * (i % 3));
      g.quad(at(...mid, depth * 1.35), at(x, y, depth), at(x1, y1, depth), at(x1, y1, depth), facet, facing, unlit);
      g.quad(at(...mid, -depth * 1.35), at(x, y, -depth), at(x1, y1, -depth), at(x1, y1, -depth), facet, mul(facing, -1), unlit);
      g.quad(at(x, y, -depth), at(x, y, depth), at(x1, y1, depth), at(x1, y1, -depth), edge, add(mul(wide, y - y1), mul(up, x1 - x)), true);
      g.quad(at(x, y, -depth), at(x, y, depth), at(x1, y1, depth), at(x1, y1, -depth), edge, add(mul(wide, y1 - y), mul(up, x - x1)), true);
    });
  };
  // Star-pointed body, in ice.
  slab([[-9.5, -2], [-4.5, 1.5], [0, -3], [4.5, 1.5], [9.5, -2], [6, 7], [9, 14], [3, 12.5], [0, 14], [-3, 12.5], [-7, 13], [-6, 7]], 1.5, 0xe4fdff, PAL.hotPink, true);
  slab([[-3.4, 3], [3.4, 3], [2.4, 10.5], [-2.4, 10.5]], 1.9, PAL.violet, PAL.white, true);
  slab([[-1.4, 10], [1.4, 10], [1.1, 30], [-1.1, 30]], 1.7, 0x9ff0ff, PAL.hotPink, true);
  slab([[-1.4, 29.5], [1.2, 29.5], [4, 37], [-1.8, 34.5]], 1.4, 0xe4fdff, PAL.hotPink, true);
  for (const x of [-0.6, 0, 0.6]) g.tube(at(x, 5, 2.7), at(x * 0.8, 33, 1.9), 0.09, 0.09, 3, PAL.white, true);
  for (let y = 13; y < 30; y += 2.6) g.tube(at(-1, y, 1.9), at(1, y, 1.9), 0.16, 0.16, 3, PAL.violet, true);
  // Splinters where it goes into the ice.
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    const out: V3 = [Math.sin(a), 0, Math.cos(a)];
    const root = add(foot, mul(out, 8 + (k % 3) * 1.6));
    g.tube(add(root, [0, -1, 0]), add(root, add(mul(out, 2.4), [0, 3.5 + (k % 4) * 1.5, 0])), 1.5, 0, 4, k % 2 ? ALPINE.ice : PAL.white);
  }
}

/** The ski jump beside the way down, lit all the way to the lip. */
export function buildSkiJump(field: TrackField, sectors: SectorBuilder): Spot | null {
  const spot = beside(field, 'bowl', 0.2, 1, 40, 95, 24) ?? beside(field, 'descent', 0.3, -1, 52, 95, 24);
  if (!spot) return null;
  const g = sectors.at(spot.c.s);
  const f = spot.toRoad;
  const base: V3 = [spot.base[0], Math.max(spot.base[1], spot.c.pos.y - 14), spot.base[2]];
  const p = local(base, f);
  // Height of the run at `t` from the top to the lip: a long drop that flattens out and kicks up.
  const N = 12;
  const run = (t: number, x: number, dy = 0): V3 => p(x, 41 * (1 - t) ** 1.9 + 7 + 5.5 * Math.max(0, t - 0.78) + dy, -26 + 44 * t);
  for (let i = 0; i < N; i++) {
    const [a, b] = [i / N, (i + 1) / N];
    g.quad(run(a, -3), run(a, 3), run(b, 3), run(b, -3), i % 2 ? ALPINE.snow : ALPINE.snowAlt, UP);
    g.quad(run(a, -3, -1), run(a, 3, -1), run(b, 3, -1), run(b, -3, -1), PAL.indigo, [0, -1, 0]);
    for (const s of [-1, 1]) {
      g.quad(run(a, s * 3, -1), run(b, s * 3, -1), run(b, s * 3, 1.1), run(a, s * 3, 1.1), i % 2 ? PAL.hotPink : 0xff5fb0, mul(across(f), s), true);
      g.quad(run(a, s * 3, -1), run(b, s * 3, -1), run(b, s * 3, 1.1), run(a, s * 3, 1.1), PAL.violet, mul(across(f), -s), true);
    }
    if (i % 3 === 1) for (const s of [-1, 1]) g.tube(add(run(a, s * 2.4, -1), [0, -60 * (1 - a) - 12, 0]), run(a, s * 2.4, -1), 0.5, 0.4, 4, PAL.steel);
  }
  // The hut at the top, and the star on it.
  const top = run(0, 0);
  g.box(add(top, [0, -1, 0]), [8, 5.6, 6], PAL.indigo, { forward: f, top: ALPINE.snow });
  g.box(add(top, add(mul(f, 3.05), [0, 1.4, 0])), [6.6, 1.8, 0.1], 0xffe08a, { forward: f, unlit: true });
  g.star(add(top, [0, 8.2, 0]), across(f), UP, 3.4, 0.6, PAL.yellow);
  return spot;
}

/** Somebody has built a snowman in the middle of the bowl, and given it headphones. */
export function buildSnowman(field: TrackField, sectors: SectorBuilder): Spot | null {
  const spot = beside(field, 'bowl', 0.56, 1, 12, 60, 17);
  if (!spot) return null;
  const g = sectors.at(spot.c.s);
  const f = toward(spot.base, onRoad(field.track.sampleAt(spot.c.s - 90), 0));
  const p = local(spot.base, f);
  const ball = (y: number, r: number) => {
    const [rows, sides] = [5, 9];
    for (let j = 0; j < rows; j++) {
      const [a, b] = [(j / rows - 0.5) * Math.PI, ((j + 1) / rows - 0.5) * Math.PI];
      g.tube(p(0, y + Math.sin(a) * r, 0), p(0, y + Math.sin(b) * r, 0), Math.max(0.05, Math.cos(a) * r), Math.max(0.05, Math.cos(b) * r), sides, j % 2 ? ALPINE.snow : ALPINE.snowAlt);
    }
  };
  ball(5, 6.4);
  ball(13, 4.7);
  ball(19.6, 3.5);
  for (const [y, z] of [[11.4, 4.7], [13.4, 4.8], [15.3, 4.3]]) g.box(p(0, y, z), [0.8, 0.8, 0.5], PAL.ink, { forward: f });
  g.tube(p(0, 19.4, 3.2), p(0, 19, 6.8), 0.6, 0, 5, PAL.orange, true);
  // Shades, headphones and a scarf.
  g.box(p(0, 20.2, 3), [4.6, 1.3, 0.7], PAL.ink, { forward: f });
  for (const x of [-1.2, 1.2]) g.box(p(x, 20.5, 3.4), [1.5, 0.5, 0.1], PAL.cyan, { forward: f, unlit: true });
  const band = (t: number): V3 => p(Math.cos(t) * 4, 19.8 + Math.sin(t) * 4.2, 0);
  for (let k = 0; k < 8; k++) g.tube(band((k / 8) * Math.PI), band(((k + 1) / 8) * Math.PI), 0.42, 0.42, 4, PAL.hotPink, true);
  for (const s of [-1, 1]) g.tube(p(s * 3.1, 19.6, 0), p(s * 4.6, 19.6, 0), 1.7, 1.5, 8, PAL.hotPink, true);
  g.tube(p(0, 16.2, 0), p(0, 17.2, 0), 3.4, 3.2, 9, PAL.mint, true);
  g.box(p(2, 12.4, 3.6), [1.2, 4.4, 0.5], PAL.mint, { forward: f, unlit: true });
  return spot;
}

/** Name boards over the mouths of the tunnel. */
export function buildTunnelSigns(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const S = field.track.samples;
  S.forEach((c, i) => {
    if (!field.indoors[i] || field.indoors[(i - 1 + S.length) % S.length]) return;
    const f = forwardOf(c);
    const centre = add(onRoad(c, 0, HEADROOM + 4), mul(f, -4.6));
    sectors.at(c.s - 1).box(add(centre, add(mul(f, 0.4), [0, -2.1, 0])), [16.6, 4.2, 0.6], PAL.mint, { forward: f, unlit: true, top: ALPINE.snow });
    signs.add('ICE TUNNEL', centre, mul(f, -1), 15.6, 3.9);
  });
}

/** From the cable to the floor of a cabin, and what there has to be between that and the road. */
const CABIN = { hang: 5, clear: HEADROOM + 1.5 };

/** Lifts the heads of the towers either side of the road until a cabin goes over it with room to spare. */
function raiseOverRoad(field: TrackField, points: V3[]): void {
  for (let k = 1; k < points.length; k++) {
    for (let t = 0; t <= 1; t += 0.04) {
      const at = add(mul(points[k - 1], 1 - t), mul(points[k], t));
      if (field.clearance(at[0], at[2]) > 7) continue;
      const { sample } = field.track.project(at[0], at[2]);
      const short = sample.pos.y + CABIN.clear + CABIN.hang - at[1];
      if (short <= 0) continue;
      // The stations stay where they are, so a tower next to one makes up for both.
      const [near, far] = [k > 1 ? 1 - t : 0, k < points.length - 1 ? t : 0];
      const raise: V3 = [0, short / Math.max(0.1, near + far), 0];
      if (near) points[k - 1] = add(points[k - 1], raise);
      if (far) points[k] = add(points[k], raise);
    }
  }
}

const CABIN_TONES = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint];

/** Cabins going up from the village to the summit over the hairpins, and down again. */
export class SkyLift {
  readonly cabins: THREE.InstancedMesh;
  /** Where the cable runs, bottom to top. */
  readonly path: readonly V3[];
  readonly feet: readonly { at: V3; r: number }[];
  private along: number[] = [0];
  private side: V3;
  private dummy = new THREE.Object3D();
  private count = 18;

  static create(field: TrackField, sectors: SectorBuilder, signs: SignBuilder, light: ConstructorParameters<typeof GeoBuilder>[0]): SkyLift | null {
    const [bottom, top] = [beside(field, 'village', 0.1, -1, 26, 50, 24), beside(field, 'ridge', 0.12, -1, 20, 50, 18)];
    return bottom && top ? new SkyLift(field, sectors, signs, bottom, top, light) : null;
  }

  private constructor(field: TrackField, sectors: SectorBuilder, signs: SignBuilder, bottom: Spot, top: Spot, light: ConstructorParameters<typeof GeoBuilder>[0]) {
    const [a, b] = [bottom.base, top.base];
    const way = toward(a, b);
    this.side = across(way);
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const g = sectors.at(bottom.c.s);
    const station = (base: V3, forward: V3) => {
      const p = local(base, forward);
      g.box(add(base, [0, -4, 0]), [11, 6.5, 10], 0x8d88b8, { forward });
      g.box(add(base, [0, 2.5, 0]), [12, 5.4, 11], ALPINE.timberDark, { forward });
      g.box(add(base, [0, 2.9, 0]), [9, 4.6, 11.2], PAL.ink, { forward });
      g.box(p(0, 7.9, 0), [14, 1, 13], PAL.yellow, { forward, unlit: true });
      g.box(p(0, 8.9, 0), [14.4, 1, 13.4], ALPINE.snow, { forward });
      signs.add('SKY LIFT', p(0, 11.4, 5.8), forward, 11, 2.75);
      signs.add('SKY LIFT', p(0, 11.4, 5.4), mul(forward, -1), 11, 2.75);
    };
    station(a, way);
    station(b, mul(way, -1));

    const points: V3[] = [add(a, [0, 5.6, 0])];
    const stands: V3[] = [];
    const feet = [{ at: a, r: 12 }, { at: b, r: 12 }];
    const spans = Math.round(length / 62);
    for (let k = 1; k < spans; k++) {
      // A tower stands as near to its place in the row as the road allows.
      for (const nudge of [0, 5, -5, 10, -10, 15, -15, 20, -20]) {
        const at = add(a, mul(way, (k / spans) * length + nudge));
        if (field.clearance(at[0], at[2]) < 8) continue;
        const foot: V3 = [at[0], field.ground(at[0], at[2]).y, at[2]];
        stands.push(foot);
        points.push(add(foot, [0, 21, 0]));
        feet.push({ at: foot, r: 3 });
        break;
      }
    }
    points.push(add(b, [0, 5.6, 0]));
    raiseOverRoad(field, points);
    stands.forEach((foot, k) => {
      const head = points[k + 1];
      g.tube(add(foot, [0, -4, 0]), head, 0.9, 0.55, 5, PAL.steel);
      g.tube(add(head, mul(this.side, -4)), add(head, mul(this.side, 4)), 0.35, 0.35, 4, PAL.steel);
      for (const s of [-4, 4]) g.box(add(head, add(mul(this.side, s), [0, -0.5, 0])), [1, 1, 1.6], PAL.yellow, { forward: way, unlit: true });
    });
    this.path = points;
    this.feet = feet;
    points.slice(1).forEach((p, k) => {
      const q = points[k];
      this.along.push(this.along[k] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      for (const s of [-4, 4]) g.tube(add(q, mul(this.side, s)), add(p, mul(this.side, s)), 0.09, 0.09, 3, PAL.ink, true);
    });

    const cabin = new GeoBuilder(light);
    cabin.tube([0, 0, 0], [0, -2.2, 0], 0.1, 0.1, 3, 0x8080a0);
    cabin.box([0, -CABIN.hang, 0], [2.3, 2.8, 2.9], 0xffffff);
    cabin.box([0, -3.9, 0], [2.36, 1, 2.5], 0xffe8a0, { unlit: true });
    cabin.box([0, -3.9, 0], [1.9, 1, 2.96], 0xffe8a0, { unlit: true });
    this.cabins = new THREE.InstancedMesh(cabin.build(), new THREE.MeshBasicMaterial({ vertexColors: true }), this.count);
    this.cabins.frustumCulled = false;
    for (let i = 0; i < this.count; i++) this.cabins.setColorAt(i, new THREE.Color(CABIN_TONES[i % 4]));
  }

  private pointAt(d: number): V3 {
    let k = 1;
    while (k < this.along.length - 1 && this.along[k] < d) k++;
    const t = (d - this.along[k - 1]) / (this.along[k] - this.along[k - 1]);
    return add(mul(this.path[k - 1], 1 - t), mul(this.path[k], t));
  }

  update(time: number): void {
    const length = this.along[this.along.length - 1];
    for (let i = 0; i < this.count; i++) {
      const u = ((i / this.count) * 2 * length + time * 5) % (2 * length);
      const up = u < length;
      const p = add(this.pointAt(up ? u : 2 * length - u), mul(this.side, up ? 4 : -4));
      this.dummy.position.set(...p);
      this.dummy.rotation.set(0, Math.atan2(this.side[2], -this.side[0]) + Math.PI / 2, Math.sin(time * 1.1 + i) * 0.05);
      this.dummy.updateMatrix();
      this.cabins.setMatrixAt(i, this.dummy.matrix);
    }
    this.cabins.instanceMatrix.needsUpdate = true;
  }
}
