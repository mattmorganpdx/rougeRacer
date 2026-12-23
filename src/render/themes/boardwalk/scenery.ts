import { surfaceY } from '../../../track/query';
import type { TrackSample } from '../../../track/types';
import { smoothstep, type TrackField } from '../../field';
import { add, cross, type GeoBuilder, mul, norm, rng, scaleHex, type SectorBuilder, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, onRoad, rightOf, VERGE } from '../../road';
import type { SignBuilder } from '../../signs';
import type { Steps } from '../../steps';
import { SEASIDE } from './palette';
import { CITY_SIGNS } from './signs';

function palm(g: GeoBuilder, base: V3, height: number, lean: V3, rand: () => number): void {
  let p: V3 = add(base, [0, -0.6, 0]);
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    const q = add(base, add(mul(UP, height * t), mul(lean, t * t)));
    g.tube(p, q, 0.24 - i * 0.03, 0.21 - i * 0.03, 5, i % 2 ? SEASIDE.palmTrunk : scaleHex(SEASIDE.palmTrunk, 1.2));
    p = q;
  }
  const turn = rand() * Math.PI;
  for (let i = 0; i < 8; i++) {
    const a = turn + (i / 8) * Math.PI * 2;
    const dir: V3 = [Math.cos(a), 0, Math.sin(a)];
    const side: V3 = [-dir[2] * 0.5, 0, dir[0] * 0.5];
    const len = 2.5 + rand() * 0.8;
    const mid = add(p, add(mul(dir, len * 0.55), mul(UP, 0.55)));
    const tip = add(p, add(mul(dir, len), mul(UP, -1.1 - rand() * 0.5)));
    const leaf = i % 2 ? SEASIDE.palmLeaf : SEASIDE.palmLeafDark;
    for (const s of [1, -1]) {
      const edge = add(mid, add(mul(side, s), mul(UP, -0.25)));
      doubleTri(g, p, mid, edge, leaf);
      doubleTri(g, mid, tip, edge, scaleHex(leaf, 0.88));
    }
  }
  g.star(add(p, [0, -0.15, 0]), [1, 0, 0], UP, 0.3, 0.2, PAL.orange, false);
}

function doubleTri(g: GeoBuilder, a: V3, b: V3, c: V3, color: number): void {
  g.tri(a, b, c, color);
  g.tri(a, c, b, color);
}

function parasol(g: GeoBuilder, base: V3, rand: () => number): void {
  const colors = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.violet];
  const c = colors[Math.floor(rand() * colors.length)];
  g.tube(add(base, [0, -0.6, 0]), add(base, [0, 2.3, 0]), 0.05, 0.05, 3, PAL.white);
  const apex = add(base, [0, 2.7, 0]);
  for (let i = 0; i < 8; i++) {
    const p = (k: number): V3 => {
      const a = (k / 8) * Math.PI * 2;
      return add(base, [Math.cos(a) * 1.6, 2.05, Math.sin(a) * 1.6]);
    };
    doubleTri(g, apex, p(i + 1), p(i), i % 2 ? PAL.white : c);
  }
  const towel = add(base, [2, 0.12, 0.4]);
  g.quad(add(towel, [-0.5, 0, -1]), add(towel, [0.5, 0, -1]), add(towel, [0.5, 0, 1]), add(towel, [-0.5, 0, 1]), c, UP);
}

function beachHut(g: GeoBuilder, base: V3, forward: V3, color: number): void {
  const r: V3 = [forward[2], 0, -forward[0]];
  g.box(add(base, [0, -1.5, 0]), [3, 4, 3], color, { forward });
  const p = (x: number, y: number, z: number): V3 => add(base, add(add(mul(r, x), mul(forward, z)), [0, y, 0]));
  for (const s of [-1, 1]) {
    g.quad(p(s * 1.8, 2.3, 1.8), p(0, 3.9, 1.8), p(0, 3.9, -1.8), p(s * 1.8, 2.3, -1.8), PAL.white, add(mul(r, s), UP));
    const gable: [V3, V3, V3] = [p(-1.5, 2.5, s * 1.5), p(1.5, 2.5, s * 1.5), p(0, 3.8, s * 1.5)];
    if (s > 0) g.tri(gable[0], gable[1], gable[2], color);
    else g.tri(gable[1], gable[0], gable[2], color);
    g.quad(p(-0.5, 0, s * 1.52), p(0.5, 0, s * 1.52), p(0.5, 1.9, s * 1.52), p(-0.5, 1.9, s * 1.52), PAL.white, mul(forward, s));
  }
}

function pine(g: GeoBuilder, base: V3, height: number, shade: number): void {
  g.tube(add(base, [0, -1.5, 0]), add(base, [0, height * 0.3, 0]), 0.3, 0.25, 4, SEASIDE.palmTrunk);
  for (let i = 0; i < 3; i++) {
    const y = height * (0.2 + i * 0.23);
    g.tube(add(base, [0, y, 0]), add(base, [0, y + height * 0.38, 0]), height * (0.25 - i * 0.055), 0, 6, scaleHex(SEASIDE.pine, shade + i * 0.14));
  }
}

/** Round-headed tree in pinks, for the top of the hill. */
function blossom(g: GeoBuilder, base: V3, height: number, tone: number): void {
  const trunk = add(base, [0, height * 0.45, 0]);
  g.tube(add(base, [0, -1.5, 0]), trunk, 0.32, 0.22, 4, SEASIDE.palmTrunk);
  const r = height * 0.36;
  const rows: [number, number, number][] = [[0, 0.55, 1], [0.45, 1, 1.1], [0.95, 1, 0.85], [1.4, 0.7, 0.75]];
  for (const [up, from, k] of rows) {
    g.tube(add(trunk, [0, up * r, 0]), add(trunk, [0, (up + 0.5) * r, 0]), r * from, r * from * 0.8, 6, scaleHex(tone, k));
  }
}

/** Festival lights strung across the road between two poles. */
function stringLights(g: GeoBuilder, c: TrackSample, turn: number): void {
  const reach = c.width / 2 + 1.3;
  const at = (x: number): V3 => onRoad(c, x * reach, 6.2 + 1.6 * x * x);
  for (const x of [-1, 1]) {
    const foot = onRoad(c, x * reach, -0.4);
    g.tube(foot, add(at(x), [0, 0.5, 0]), 0.17, 0.12, 5, PAL.steel);
    g.star(add(at(x), [0, 1.1, 0]), rightOf(c), UP, 0.75, 0.2, PAL.yellow);
  }
  const lamps = 13;
  for (let i = 0; i < lamps; i++) {
    const [x0, x1] = [(i / lamps) * 2 - 1, ((i + 1) / lamps) * 2 - 1];
    g.tube(at(x0), at(x1), 0.05, 0.05, 3, PAL.ink, true);
    const colour = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint][(i + turn) % 4];
    g.box(add(at((x0 + x1) / 2), [0, -0.62, 0]), [0.42, 0.5, 0.42], colour, { unlit: true });
  }
}

/** The transmitter that carries the broadcast, on the crown of the hill. */
function mast(g: GeoBuilder, base: V3): void {
  const height = 46;
  const corners: V3[] = [[1, 0, 0], [-0.5, 0, 0.87], [-0.5, 0, -0.87]];
  const leg = (k: number, t: number): V3 => add(base, add(mul(corners[k % 3], 3.4 * (1 - t) + 0.5), [0, height * t - 2, 0]));
  const bays = 9;
  for (let i = 0; i < bays; i++) {
    const colour = i % 2 ? PAL.white : PAL.hotPink;
    for (let k = 0; k < 3; k++) {
      g.tube(leg(k, i / bays), leg(k, (i + 1) / bays), 0.3, 0.3, 4, colour, true);
      g.tube(leg(k, i / bays), leg(k + 1, (i + 1) / bays), 0.13, 0.13, 3, PAL.steel);
    }
  }
  for (const [y, r] of [[0.62, 4.6], [0.76, 3.6], [0.9, 2.6]]) {
    const ring = (i: number): V3 => add(base, [Math.cos((i / 12) * Math.PI * 2) * r, height * y, Math.sin((i / 12) * Math.PI * 2) * r]);
    for (let i = 0; i < 12; i++) g.tube(ring(i), ring(i + 1), 0.22, 0.22, 4, PAL.cyan, true);
  }
  const top = add(base, [0, height + 1.5, 0]);
  for (const across of [[1, 0, 0], [0, 0, 1]] as const) g.star(top, across, UP, 3.2, 0.5, PAL.yellow);
}

/** One of the relay's ears, on a post with its hub `height` up, turned towards `aim`. */
function dish(g: GeoBuilder, base: V3, aim: V3, radius: number, height: number): void {
  const hub = add(base, [0, height, 0]);
  const side = norm([aim[2], 0, -aim[0]]);
  const up = cross(aim, side);
  const rim = (i: number, r: number, out: number): V3 => {
    const a = (i / 12) * Math.PI * 2;
    return add(hub, add(mul(aim, out * radius), add(mul(side, Math.cos(a) * r * radius), mul(up, Math.sin(a) * r * radius))));
  };
  g.tube(add(base, [0, -3, 0]), hub, radius * 0.16, radius * 0.1, 6, PAL.steel);
  g.tube(add(hub, mul(aim, -radius * 0.25)), hub, radius * 0.2, radius * 0.3, 6, PAL.plaza);
  for (let i = 0; i < 12; i++) {
    const face = i % 2 ? PAL.white : 0xd8ccff;
    for (const [from, to] of [[hub, 0.6], [null, 1]] as const) {
      const [a, b] = [rim(i, to, to * to * 0.35), rim(i + 1, to, to * to * 0.35)];
      if (from) doubleTri(g, from, a, b, face);
      else {
        const [c, d] = [rim(i, 0.6, 0.126), rim(i + 1, 0.6, 0.126)];
        doubleTri(g, c, a, b, scaleHex(face, 0.9));
        doubleTri(g, c, b, d, scaleHex(face, 0.9));
      }
    }
    g.tube(rim(i, 1, 0.35), rim(i + 1, 1, 0.35), 0.16, 0.16, 3, i % 2 ? PAL.cyan : PAL.hotPink, true);
  }
  const focus = add(hub, mul(aim, radius * 0.8));
  for (const i of [0, 4, 8]) g.tube(rim(i, 0.9, 0.28), focus, 0.1, 0.1, 3, PAL.steel);
  g.box(add(focus, [0, -0.4, 0]), [0.8, 0.8, 0.8], PAL.yellow, { unlit: true });
}

function lamp(g: GeoBuilder, c: TrackSample, side: 1 | -1, glow: number): void {
  const base = onRoad(c, side * (c.width / 2 + 1.2), -0.3);
  const inward = mul(rightOf(c), -side);
  const top = add(base, [0, 7.2, 0]);
  const tip = add(top, add(mul(inward, 2.6), [0, 0.7, 0]));
  g.tube(base, top, 0.14, 0.1, 5, PAL.steel);
  g.tube(top, tip, 0.1, 0.07, 4, PAL.steel);
  g.box(add(tip, [0, -0.25, 0]), [0.5, 0.22, 1.7], glow, { forward: inward, unlit: true });
}

const NEONS = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint, PAL.violet, PAL.orange];

function building(
  g: GeoBuilder,
  signs: SignBuilder,
  field: TrackField,
  base: V3,
  towardRoad: V3,
  size: V3,
  rand: () => number,
  detailed: boolean,
): void {
  const [w, h, d] = size;
  const body = [0x35206e, 0x432680, 0x2c1c62, 0x51298a, 0x2a2a78][Math.floor(rand() * 5)];
  const along: V3 = [towardRoad[2], 0, -towardRoad[0]];
  g.box(add(base, [0, -9, 0]), [w, h + 9, d], body, { forward: towardRoad, top: scaleHex(body, 0.8) });
  const neon = NEONS[Math.floor(rand() * NEONS.length)];
  g.box(add(base, [0, h, 0]), [w + 0.5, 0.5, d + 0.5], neon, { forward: towardRoad, unlit: true });
  if (rand() < 0.5) g.box(add(base, [0, h + 0.5, 0]), [w * 0.45, 3, d * 0.45], scaleHex(body, 1.2), { forward: towardRoad });

  const warm = [0xffe9a0, 0xffc46b, 0x7fe8ff, 0xff8fd0];
  const faces: [V3, V3, number, number][] = [
    [towardRoad, along, d / 2, w],
    [along, mul(towardRoad, -1), w / 2, d],
    [mul(along, -1), towardRoad, w / 2, d],
  ];
  const pitchX = detailed ? 2.6 : 3.8;
  const pitchY = detailed ? 3.4 : 4.6;
  for (const [out, across, depth, span] of faces) {
    const cols = Math.floor((span - 1.2) / pitchX);
    const rows = Math.floor((h - 5) / pitchY);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() > 0.42) continue;
        const u = (c - (cols - 1) / 2) * pitchX;
        const o = add(base, add(mul(out, depth + 0.08), add(mul(across, u), [0, 5 + r * pitchY, 0])));
        const hw = mul(across, pitchX * 0.31);
        const up: V3 = [0, pitchY * 0.5, 0];
        const lit = scaleHex(warm[Math.floor(rand() * warm.length)], 0.7 + rand() * 0.3);
        g.quad(add(o, mul(hw, -1)), add(o, hw), add(add(o, hw), up), add(add(o, mul(hw, -1)), up), lit, out, true);
      }
    }
  }
  if (!detailed) return;

  // Glowing shopfront and awning at street level.
  const front = add(base, mul(towardRoad, d / 2 + 0.1));
  g.box(add(front, [0, -0.5, 0]), [w * 0.88, 3.5, 0.15], PAL.ink, { forward: towardRoad });
  const panes = Math.floor((w * 0.84) / 2.6);
  const door = Math.floor(rand() * panes);
  for (let k = 0; k < panes; k++) {
    const at = add(front, add(mul(along, (k - (panes - 1) / 2) * 2.6), mul(towardRoad, 0.06)));
    if (k === door) g.box(at, [1.2, 2.3, 0.12], PAL.white, { forward: towardRoad, unlit: true });
    else g.box(add(at, [0, 0.8, 0]), [2.25, 1.7, 0.12], scaleHex(neon, k % 2 ? 0.95 : 0.7), { forward: towardRoad, unlit: true });
  }
  g.box(add(front, add(mul(towardRoad, 0.7), [0, 3, 0])), [w * 0.9, 0.3, 1.4], PAL.white, { forward: towardRoad });

  const name = CITY_SIGNS[Math.floor(rand() * CITY_SIGNS.length)];
  // A blade sign hangs across the pavement and faces the traffic; `along` may point either way along the lap.
  const c = field.track.project(base[0], base[2]).sample;
  const fwd = forwardOf(c);
  if (rand() < 0.6 && h > 18) {
    const centre = add(base, add(mul(towardRoad, d / 2 + 1.7), [0, 11, 0]));
    g.box(add(centre, [0, -6.2, 0]), [3.2, 12.4, 0.5], neon, { forward: fwd, unlit: true });
    signs.add(name, add(centre, mul(fwd, -0.3)), mul(fwd, -1), 2.8, 12, true);
  } else {
    const sw = Math.min(w * 0.95, 13);
    signs.add(name, add(base, add(mul(towardRoad, d / 2 + 0.4), [0, 5.2, 0])), towardRoad, sw, sw / 4);
  }
}

/** Places a footprint beside the road if all of it is clear of every part of the lap. */
function fits(field: TrackField, centre: V3, forward: V3, w: number, d: number, gap: number): boolean {
  const r: V3 = [forward[2], 0, -forward[0]];
  for (const x of [-0.5, 0, 0.5]) {
    for (const z of [-0.5, 0, 0.5]) {
      const p = add(centre, add(mul(r, x * w), mul(forward, z * d)));
      if (field.clearance(p[0], p[2]) < gap) return false;
    }
  }
  return true;
}

/** Roadside dressing for every zone. Everything goes into the merged sector geometry. */
export function* buildScenery(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): Steps<void> {
  const track = field.track;
  const S = track.samples;
  const rand = rng(1986);
  const every = (metres: number, i: number) => i % Math.max(1, Math.round(metres / track.sampleSpacing)) === 0;
  const roadside = (c: TrackSample, side: 1 | -1, out: number, dy = 0): V3 => {
    const p = onRoad(c, side * (c.width / 2 + out));
    return [p[0], out <= VERGE ? p[1] - 0.15 + dy : field.ground(p[0], p[2]).y + dy, p[2]];
  };

  const occupied: { x: number; z: number; r: number }[] = [];
  const claim = (p: V3, r: number): boolean => {
    if (occupied.some((o) => Math.hypot(o.x - p[0], o.z - p[2]) < o.r + r)) return false;
    occupied.push({ x: p[0], z: p[2], r });
    return true;
  };

  // The top of the hill may have the relay station on it, which is part of the way over.
  const hills = (track.def.zones ?? []).filter((z) => z.kind === 'hill' || z.kind === 'relay');
  const [hillFrom, hillTo] = [Math.min(...hills.map((z) => z.from)), Math.max(...hills.map((z) => z.to))];
  const overTheHill = (c: TrackSample): number => {
    const along = (c.s / track.length - hillFrom) / (hillTo - hillFrom);
    return track.def.reversed ? 1 - along : along;
  };

  let trees = 0;
  let mastUp = false;
  const relay = field.landmark('relay', 0.45);
  if (relay !== null) {
    // In the middle of the loop, with the road going round it.
    const c = S[relay];
    const at = roadside(c, -field.outerSide as 1 | -1, 105);
    mast(sectors.at(c.s), at);
    claim(at, 6);
    mastUp = true;
    // They all listen out to sea, some higher than others.
    const out = field.seaDir ?? { x: 0, z: 1 };
    for (const [fraction, inside, off, radius] of [[0.1, true, 24, 8], [0.26, true, 34, 11], [0.46, false, 22, 9], [0.6, true, 26, 10], [0.74, true, 48, 11], [0.86, true, 22, 7], [0.97, false, 22, 8]] as const) {
      const d = S[field.landmark('relay', fraction)!];
      const p = roadside(d, (inside ? -field.outerSide : field.outerSide) as 1 | -1, off);
      if (field.clearance(p[0], p[2]) < radius + 4 || !claim(p, radius)) continue;
      dish(sectors.at(d.s), p, norm([out.x + (rand() - 0.5) * 0.7, 0.55 + rand() * 0.3, out.z]), radius, radius * 1.1);
    }
  }
  for (const [i, c] of S.entries()) {
    if (i % 40 === 0) yield;
    const zone = field.zones[i];
    const g = sectors.at(c.s);
    for (const side of [-1, 1] as const) {
      const inward = mul(rightOf(c), -side);
      const seaSide = side === field.outerSide;

      if (zone === 'beach') {
        if (every(17, i + (side > 0 ? 4 : 0)) && field.vergeWidth(i, side, 4) > 3) {
          palm(g, roadside(c, side, 3.2), 7 + rand() * 3, mul(inward, 0.8 - rand() * 2.4), rand);
        }
        if (seaSide && every(8, i)) {
          const p = roadside(c, side, 13 + rand() * 20);
          if (field.clearance(p[0], p[2]) > 10 && claim(p, 2.5)) parasol(sectors.extra(c.s), p, rand);
        }
        if (!seaSide && every(5, i)) {
          const p = roadside(c, side, 10.5);
          const col = [PAL.pink, PAL.cyan, PAL.yellow, PAL.violet, PAL.mint][Math.floor(i / 2) % 5];
          if (field.clearance(p[0], p[2]) > 8 && claim(p, 2.1)) beachHut(g, [p[0], surfaceY(c, 0) - 1.2, p[2]], inward, col);
        }
      }

      if (zone === 'city') {
        if (every(4, i)) {
          const w = 13 + rand() * 7;
          const d = 12 + rand() * 5;
          const p = onRoad(c, side * (c.width / 2 + 7.5 + d / 2));
          if (fits(field, p, inward, w, d, 5) && claim(p, w / 2 + 0.8)) {
            building(g, signs, field, [p[0], p[1] - 0.2, p[2]], inward, [w, 13 + rand() * 26, d], rand, true);
          }
        }
        if (every(26, i)) {
          const out = 46 + rand() * 45;
          const p = onRoad(c, side * (c.width / 2 + out));
          if (fits(field, p, inward, 22, 22, 9) && field.seaward(p[0], p[2]) < -20 && claim(p, 14)) {
            building(g, signs, field, [p[0], field.ground(p[0], p[2]).y, p[2]], inward, [18 + rand() * 6, 38 + rand() * 60, 20], rand, false);
          }
        }
      }

      if (zone === 'hill' || zone === 'relay') {
        // Pine woods on the climb, blossom over the top, then festival lights down to the stage.
        const along = overTheHill(c);
        const summit = smoothstep(0.3, 0.42, along) * (1 - smoothstep(0.72, 0.8, along));
        // Around the relay only on the outside, and thinly: nothing may stand in the way of the dishes.
        if (every(zone === 'relay' ? 26 : 7, i) && (zone === 'hill' || side === field.outerSide)) {
          for (const out of [9 + rand() * 8, 24 + rand() * 40]) {
            const p = roadside(c, side, out, -0.3);
            const pink = rand() < summit;
            if (field.clearance(p[0], p[2]) <= 7 || !claim(p, pink ? 3 : 1.8)) continue;
            const wood = trees++ % 2 ? sectors.extra(c.s) : g;
            if (pink) blossom(wood, p, 7 + rand() * 4, [PAL.pink, 0xff9ad0, PAL.violet][Math.floor(rand() * 3)]);
            else pine(wood, p, 6 + rand() * 7, 0.8 + rand() * 0.4);
          }
        }
        if (side > 0 && along > 0.78 && every(52, i)) stringLights(g, c, i);
        if (!mastUp && along > 0.52) {
          const p = roadside(c, side, 34);
          if (field.clearance(p[0], p[2]) > 14 && claim(p, 6)) {
            mast(g, p);
            mastUp = true;
          }
        }
        if (every(31, i)) {
          const p = roadside(c, side, 12 + rand() * 6, -0.8);
          if (field.clearance(p[0], p[2]) > 8 && claim(p, 3)) {
            g.tube(p, add(p, [0.4, 2.2 + rand() * 2, 0]), 2.6, 0, 5, SEASIDE.rock);
          }
        }
      }

      const lampEvery = zone === 'city' ? 30 : 44;
      if (zone !== 'tunnel' && zone !== 'stage' && zone !== 'beach' && every(lampEvery, i + (side > 0 ? 11 : 0))) {
        lamp(g, c, side, zone === 'city' ? (side > 0 ? PAL.cyan : PAL.hotPink) : PAL.yellow);
      }
    }
  }

  if (field.seaDir) boats(field, sectors.at(0), rand);
}

function boats(field: TrackField, g: GeoBuilder, rand: () => number): void {
  const S = field.track.samples;
  const dir = field.seaDir!;
  for (let i = 0; i < S.length; i += Math.max(1, Math.floor(S.length / 14))) {
    if (field.zones[i] !== 'beach' && rand() < 0.5) continue;
    const c = S[i];
    const out = 60 + rand() * 200 - field.seaward(c.pos.x, c.pos.z);
    const p: V3 = [c.pos.x + dir.x * out, field.seaLevel, c.pos.z + dir.z * out];
    const f: V3 = [dir.z, 0, -dir.x];
    const at = (x: number, y: number): V3 => add(p, add(mul(f, x), [0, y, 0]));
    g.box(add(p, [0, -0.5, 0]), [2.4, 1.6, 7], PAL.white, { forward: f, top: SEASIDE.boards });
    g.tube(at(0.2, 1), at(0.2, 11), 0.12, 0.08, 4, PAL.white);
    doubleTri(g, at(0, 1.8), at(-3.6, 1.8), at(0, 10.8), [PAL.pink, PAL.cyan, PAL.yellow][i % 3]);
    doubleTri(g, at(0.5, 1.8), at(3.2, 1.8), at(0.5, 9), PAL.white);
  }
}
