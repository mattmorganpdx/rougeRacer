import * as THREE from 'three';
import type { TrackSample } from '../../../track/types';
import { add, GeoBuilder, mul, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, type Interior, onRoad, rightOf } from '../../road';
import { type Hour, MALL } from './palette';
import { BLOCK, HALL, near, oneOf, pick, type Site, spot } from './plan';
import { doubleTri, palm, shopper } from './props';
import { FOOD, SHOPS } from './signs';

/** Metres from the barrier to the shopfronts, from the floor to the gallery, to the eaves and to the ridge of the skylight. */
const FLOOR = 8;
const GALLERY = 5.4;
const EAVES = 11;
const RIDGE = 13.6;
/** Metres of shopfront to a shop. */
const SHOP = 14;
const DOOR = 8;

const PASTELS = [MALL.pink, MALL.mint, MALL.peach, MALL.lilac, MALL.lemon] as const;
const NEONS = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint, PAL.violet, PAL.orange] as const;

/** Where a spot is along its concourse, by the map, and which wall it is on, so that no shop moves when the road is reversed. */
function shopAt(c: TrackSample, side: number): { shop: number; along: number; wall: number } {
  const eastward = Math.abs(c.tangent.x) > Math.abs(c.tangent.z);
  const at = (eastward ? 0 - c.pos.x : c.pos.z) / SHOP;
  const shop = Math.floor(at);
  return { shop, along: at - shop, wall: Math.sign(side * (eastward ? c.right.z : c.right.x)) + (eastward ? 0 : 7) };
}

const isFoodCourt = (c: TrackSample) => c.pos.z > HALL.north + 40;

/** The road turns to tiles indoors. */
const tiled = (hour: Hour, run: number) => (color: number, i: number) =>
  hour.road.asphalt.includes(color) ? hour.tiles[Math.floor(i / run) % 2] : hour.shade(color);

/** Two floors of shops either side of the road, under a long skylight. */
export function concourse(hour: Hour): Interior {
  const dim = hour.shade;

  function shell(g: GeoBuilder, a: TrackSample, b: TrackSample, i: number): void {
    for (const side of [-1, 1] as const) {
      const inward = mul(rightOf(a), -side);
      const p = (c: TrackSample, out: number, up: number) => onRoad(c, side * (c.width / 2 + 0.45 + out), up);
      const wall = (out: number, y0: number, y1: number, color: number) => g.quad(p(a, out, y0), p(b, out, y0), p(b, out, y1), p(a, out, y1), color, inward, true);
      const flat = (o0: number, o1: number, y: number, color: number, face: V3) => g.quad(p(a, o0, y), p(b, o0, y), p(b, o1, y), p(a, o1, y), color, face, true);
      const { shop, along, wall: which } = shopAt(a, side);
      const paint = PASTELS[Math.floor(pick(shop, which) * PASTELS.length)];
      const glow = NEONS[Math.floor(pick(shop + 40, which) * NEONS.length)];
      const pillar = along < 0.13;
      const door = along > 0.5 && along < 0.68;

      const check = i % 2;
      flat(0, FLOOR / 2, -0.06, dim(check ? MALL.cream : MALL.pink), UP);
      flat(FLOOR / 2, FLOOR, -0.06, dim(check ? MALL.pink : MALL.cream), UP);
      if (pillar) wall(FLOOR - 0.5, 0, GALLERY, dim(MALL.cream));
      else {
        wall(FLOOR, 0, 0.6, dim(MALL.ink));
        wall(FLOOR, door ? 0 : 0.6, 3.5, door ? MALL.ink : scaleHex(glow, 0.72 + 0.28 * pick(Math.floor(along * 7), shop)));
        wall(FLOOR, 3.5, GALLERY, dim(paint));
      }
      // The gallery and its rail, then the shops upstairs.
      flat(FLOOR - 3.4, FLOOR, GALLERY, dim(MALL.lilac), [0, -1, 0]);
      wall(FLOOR - 3.4, GALLERY, GALLERY + 0.5, MALL.teal);
      wall(FLOOR - 3.4, GALLERY + 0.5, GALLERY + 1.3, dim(0xd8f6ff));
      wall(FLOOR - 3.4, GALLERY + 1.3, GALLERY + 1.45, PAL.hotPink);
      wall(FLOOR, GALLERY + 1.4, 9.2, pillar ? dim(MALL.cream) : scaleHex(oneOf(NEONS, pick(shop + 9, which + 3)), 0.8));
      wall(FLOOR, 9.2, EAVES, dim(MALL.peach));
      // Ceiling and skylight.
      const top = (c: TrackSample) => onRoad(c, 0, RIDGE);
      const lip = (c: TrackSample) => onRoad(c, side * 5.5, EAVES);
      g.quad(p(a, FLOOR, EAVES), p(b, FLOOR, EAVES), lip(b), lip(a), dim(MALL.cream), [0, -1, 0], true);
      g.quad(lip(a), lip(b), top(b), top(a), i % 4 === 0 ? dim(PAL.white) : hour.skylight[0], add([0, -1, 0], mul(inward, 0.5)), true);
    }
  }

  return {
    lit: tiled(hour, 2),
    shell,
    portal(g, c, dir) {
      const out = mul(forwardOf(c), dir);
      const h = c.width / 2 + 0.45;
      const p = (x: number, y: number, off = 0) => add(onRoad(c, x, y), mul(out, off));
      const face = (x0: number, x1: number, y0: number, y1: number, color: number) => {
        g.quad(p(x0, y0, 0.3), p(x1, y0, 0.3), p(x1, y1, 0.3), p(x0, y1, 0.3), color, out);
        g.quad(p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1), dim(color), mul(out, -1), true);
      };
      for (const s of [-1, 1]) {
        face(s * h, s * (h + 2.2), -1, BLOCK.roof + 1.5, PAL.hotPink);
        face(s * (h + 2.2), s * (h + 9.2), -1, BLOCK.roof, MALL.cream);
        g.quad(p(s * (h + 3), 0.6, 0.4), p(s * (h + 8.4), 0.6, 0.4), p(s * (h + 8.4), 6.5, 0.4), p(s * (h + 3), 6.5, 0.4), hour.windows[0], out, true);
      }
      face(-h, h, DOOR, BLOCK.roof + 1.5, MALL.teal);
      const frame: [number, number][] = [[-h, 0], [-h, DOOR], [h, DOOR], [h, 0]];
      frame.slice(1).forEach(([x, y], k) => g.tube(p(...frame[k], 0.5), p(x, y, 0.5), 0.3, 0.3, 4, PAL.yellow, true));
      g.box(p(0, DOOR + 0.3, 2.2), [2 * h + 5, 0.7, 4.4], PAL.white, { forward: out });
    },
  };
}

/** The road round the fountain. The hall is too big to follow it about, and stands by itself: see `buildHall`. */
export const hall = (hour: Hour): Interior => ({ lit: tiled(hour, 3), shell: () => {}, portal: () => {} });

/** Name boards for the shops, over the doors and across the mouth of the food court; and who is in tonight. */
export function dressConcourses(site: Site): void {
  const { field, sectors, signs } = site;
  const S = field.track.samples;
  S.forEach((c, i) => {
    const next = S[(i + 1) % S.length];
    if (field.zones[i] !== 'concourse' || field.zones[(i + 1) % S.length] !== 'concourse') return;
    const g = sectors.at(c.s);
    const f = forwardOf(c);
    for (const side of [-1, 1] as const) {
      const inward = mul(rightOf(c), -side);
      const out = (o: number, up = -0.06) => onRoad(c, side * (c.width / 2 + 0.45 + o), up);
      const { shop, along, wall } = shopAt(c, side);
      const then = shopAt(next, side).along;
      const passes = (u: number) => (along - u) * (then - u) <= 0 && Math.abs(along - then) < 0.5;
      const food = isFoodCourt(c);
      const inHall = Math.hypot(c.pos.x + HALL.east, c.pos.z - HALL.north) < HALL.radius + 6;
      if (passes(0.56) && !inHall) signs.add((food ? FOOD : SHOPS)[Math.abs(shop * 2 + (wall % 7 > 0 ? 1 : 0)) % (food ? FOOD : SHOPS).length], out(FLOOR - 0.15, 4.45), inward, 7, 1.75);
      if (passes(0.3)) {
        const pot = out(2.6);
        g.box(pot, [1.6, 0.9, 1.6], MALL.teal, { forward: f, top: MALL.trunk });
        if (food) parasolTable(g, out(5.4), pick(shop, wall));
        else palm(g, add(pot, [0, 0.8, 0]), 3.4, shop);
      }
      if (food && passes(0.8)) parasolTable(g, out(4.2), pick(shop + 5, wall));
      const u = pick(i, side + 3);
      if (u < 0.34) shopper(g, out(1.4 + 5 * pick(i, 8 + side)), u < 0.2 ? inward : f, (u * 31) % 1);
      if (pick(i, side + 20) < 0.4) shopper(sectors.extra(c.s), out(FLOOR - 2.9, GALLERY + 0.1), inward, pick(i, side + 60));
    }
    // Pennants under the skylight.
    if (i % 6 === 0) {
      const color = NEONS[(i / 6) % NEONS.length];
      for (const x of [-4.4, 0, 4.4]) {
        const at = (dx: number, y: number) => onRoad(c, x + dx, y);
        doubleTri(g, at(-1.3, 10.6), at(1.3, 10.6), at(0, 8.2), x ? color : PAL.white, true);
      }
    }
  });
  // Over each way in and out.
  S.forEach((c, i) => {
    const before = (i - 1 + S.length) % S.length;
    if (field.indoors[i] === field.indoors[before] || ![field.zones[i], field.zones[before]].includes('concourse')) return;
    const out = mul(forwardOf(c), field.indoors[i] ? -1 : 1);
    signs.add(isFoodCourt(c) ? 'FOOD COURT' : 'GALLERIA', add(onRoad(c, 0, 12.6), mul(out, 0.6)), out, 17, 4.25);
  });
}

function parasolTable(g: GeoBuilder, base: V3, u: number): void {
  g.tube(base, add(base, [0, 2.4, 0]), 0.06, 0.06, 3, PAL.white, true);
  g.tube(add(base, [0, 0.8, 0]), add(base, [0, 0.95, 0]), 0.8, 0.8, 7, PAL.white, true);
  const color = oneOf(NEONS, u);
  for (let i = 0; i < 6; i++) {
    const rim = (k: number): V3 => add(base, [Math.cos((k / 6) * Math.PI * 2) * 1.5, 2.1, Math.sin((k / 6) * Math.PI * 2) * 1.5]);
    doubleTri(g, add(base, [0, 2.75, 0]), rim(i + 1), rim(i), i % 2 ? PAL.white : color, true);
  }
}

/** A round hall three floors high with a glass dome, and in the middle a fountain with flamingos. */
export function buildHall(site: Site): THREE.Object3D {
  const { hour, field, sectors, signs } = site;
  const g = sectors.at(field.track.project(0 - HALL.east, HALL.north).s);
  const dim = hour.shade;
  const TAU = Math.PI * 2;
  const at = (turn: number, r: number, up: number): V3 => add(spot(site, HALL.east, HALL.north, up), [Math.cos(turn * TAU) * r, 0, Math.sin(turn * TAU) * r]);
  const R = HALL.radius;

  const SIDES = 64;
  for (let k = 0; k < SIDES; k++) {
    const [t0, t1] = [k / SIDES, (k + 1) / SIDES];
    const mid = at((t0 + t1) / 2, 1, 0);
    const centre = at(0, 0, 0);
    const inward: V3 = [centre[0] - mid[0], 0, centre[2] - mid[2]];
    const ring = (r: number, y0: number, y1: number, color: number, face = inward, unlit = true) =>
      g.quad(at(t0, r, y0), at(t1, r, y0), at(t1, r, y1), at(t0, r, y1), color, face, unlit);
    const disc = (r0: number, r1: number, y: number, color: number, face: V3 = UP, unlit = true) =>
      g.quad(at(t0, r0, y), at(t1, r0, y), at(t1, r1, y), at(t0, r1, y), color, face, unlit);

    disc(14, 22, -0.12, dim(k % 2 ? MALL.cream : MALL.mint));
    disc(22, 42, -0.14, dim(MALL.lilac));
    disc(42, R, -0.12, dim(k % 2 ? MALL.pink : MALL.cream));

    const door = at((t0 + t1) / 2, R, 0);
    const clear = field.clearance(door[0], door[2]);
    const open = clear < 8.2;
    const shop = Math.floor(k / 4);
    const pillar = k % 4 === 0;
    const glow = oneOf(NEONS, pick(shop, 77));
    if (!open) {
      ring(R, 0, 0.6, dim(MALL.ink));
      ring(R, 0.6, 3.6, pillar ? dim(MALL.cream) : scaleHex(glow, 0.8 + 0.2 * (k % 2)));
      ring(R, 3.6, GALLERY, dim(oneOf(PASTELS, pick(shop, 31))));
      disc(R - 4, R, GALLERY, dim(MALL.lilac), [0, -1, 0]);
      ring(R - 4, GALLERY, GALLERY + 0.6, MALL.teal);
      ring(R - 4, GALLERY + 0.6, GALLERY + 1.4, dim(0xd8f6ff));
      ring(R, GALLERY + 0.4, 10.6, pillar ? dim(MALL.cream) : scaleHex(oneOf(NEONS, pick(shop, 52)), 0.78));
      if (pick(k, 5) < 0.75) shopper(g, at((t0 + t1) / 2, R - 3.4, GALLERY + 0.1), mul(inward, 1 / Math.hypot(...inward)), pick(k, 6));
    }
    // The back of it, where a concourse comes in.
    if (clear < 17) ring(R, open ? 10.6 : 0, HALL.eaves, dim(MALL.cream), mul(inward, -1));
    // The top floor goes all the way round, over the doors as well.
    disc(R - 4, R, 10.6, dim(MALL.peach), [0, -1, 0]);
    ring(R - 4, 10.6, 11.2, PAL.hotPink);
    ring(R - 4, 11.2, 12, dim(0xd8f6ff));
    ring(R, 10.7, 15.4, dim(pillar ? PAL.white : oneOf(PASTELS, pick(shop, 13))));
    ring(R, 15.4, HALL.eaves, k % 2 ? PAL.yellow : PAL.white);
    ring(R, BLOCK.roof - 1, HALL.eaves + 0.6, k % 2 ? MALL.teal : PAL.white, mul(inward, -1), false);

    if (k % 2) continue;
    const [d0, d1] = [t0, (k + 2) / SIDES];
    const shape: [number, number][] = [[R, HALL.eaves], [46, 25], [31, 31], [13, 34], [0, 34.6]];
    for (let j = 0; j < 4; j++) {
      const [[r0, y0], [r1, y1]] = [shape[j], shape[j + 1]];
      const [a, b, c, d] = [at(d0, r0, y0), at(d1, r0, y0), at(d1, r1, y1), at(d0, r1, y1)];
      const glass = (tone: number) => scaleHex(tone, (k / 2 + j) % 2 ? 1 : 0.93);
      const face = add(inward, [0, -20, 0]);
      if (j < 3) {
        g.quad(a, b, c, d, glass(hour.skylight[0]), face, true);
        g.quad(a, b, c, d, glass(hour.skylight[1]), mul(face, -1), hour.night);
      } else {
        doubleTri(g, a, b, c, PAL.yellow, true);
      }
      if (k % 8 === 0) g.tube(a, d, 0.5, 0.5, 4, PAL.white, true);
    }
  }
  [0.06, 0.2, 0.32, 0.44, 0.7, 0.82].forEach((turn, k) => {
    const p = at(turn, R - 0.5, 4.5);
    if (field.clearance(p[0], p[2]) > 10) signs.add(SHOPS[k % SHOPS.length], p, [0 - Math.cos(turn * TAU), 0, 0 - Math.sin(turn * TAU)], 8.4, 2.1);
  });
  const finial = at(0, 0, 38);
  for (const across of [[1, 0, 0], [0, 0, 1]] as const) g.star(finial, across, UP, 4.6, 0.8, PAL.yellow);

  // The fountain.
  const pool = (r: number, y0: number, y1: number, rim: number) => {
    g.tube(at(0, 0, y0), at(0, 0, y1), r * 0.86, r, 20, rim, true);
    g.tube(at(0, 0, y1), at(0, 0, y1 + 0.06), r * 0.92, r * 0.92, 20, scaleHex(MALL.water, hour.night ? 0.8 : 1), true);
  };
  pool(16, -0.2, 1.4, dim(MALL.rose));
  g.tube(at(0, 0, 1), at(0, 0, 6), 3, 2, 8, dim(MALL.cream), true);
  pool(8.5, 4.6, 6.2, dim(MALL.peach));
  g.tube(at(0, 0, 6), at(0, 0, 11), 1.7, 1.2, 8, dim(MALL.cream), true);
  pool(4.6, 10, 11.4, dim(MALL.lilac));
  for (const across of [[1, 0, 0], [0, 0, 1]] as const) g.star(at(0, 0, 15.4), across, UP, 4, 0.9, PAL.yellow);
  for (let k = 0; k < 9; k++) flamingo(g, at(k / 9 + 0.03, 12.6, 1.4), k / 9 + 0.3 * (k % 3), k % 3 === 0);
  for (let k = 0; k < 6; k++) {
    const pot = at(k / 6 + 0.05, 19.6, -0.1);
    g.box(pot, [1.8, 0.9, 1.8], MALL.teal, { top: MALL.trunk });
    palm(g, add(pot, [0, 0.8, 0]), 3, k);
  }

  const jets = new GeoBuilder();
  for (let k = 0; k < 12; k++) {
    const arc = (u: number): V3 => {
      const r = 4 + 9.5 * u;
      const a = (k / 12) * TAU;
      return [Math.cos(a) * r, 11.2 + 9 * u - 19 * u * u, Math.sin(a) * r];
    };
    for (let j = 0; j < 5; j++) jets.tube(arc(j / 5), arc((j + 1) / 5), 0.24, 0.3, 3, j % 2 ? 0xffffff : 0xb8f4ff, true);
  }
  const water = new THREE.Mesh(jets.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  water.position.set(...at(0, 0, 0));
  return water;
}

function flamingo(g: GeoBuilder, base: V3, turn: number, dipping: boolean): void {
  const f: V3 = [Math.cos(turn * Math.PI * 2), 0, Math.sin(turn * Math.PI * 2)];
  const at = (ahead: number, up: number) => add(base, add(mul(f, ahead * 1.5), [0, up * 1.5, 0]));
  g.tube(at(0, 0), at(0, 1.5), 0.08, 0.08, 3, PAL.orange, true);
  g.tube(at(-0.7, 1.8), at(0.5, 1.7), 0.2, 0.75, 5, PAL.pink, true);
  const [neck, head] = dipping ? [at(1, 1.6), at(1.2, 0.7)] : [at(0.95, 2.4), at(0.75, 3.1)];
  g.tube(at(0.4, 1.7), neck, 0.24, 0.18, 4, PAL.hotPink, true);
  g.tube(neck, head, 0.18, 0.18, 4, PAL.hotPink, true);
  g.tube(head, add(head, mul(f, 0.8)), 0.24, 0, 4, MALL.ink, true);
}

/** The outside of it: long pastel walls, a big shop on each corner, the main entrance, and a roof to look down on from the multi-storey. */
export function buildBlock(site: Site): void {
  const { hour, field, signs } = site;
  const { west, east, south, north, roof } = BLOCK;
  const PANEL = 6.7;
  const wall = (from: readonly [number, number], to: readonly [number, number], out: V3) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const n = Math.round(length / PANEL);
    for (let k = 0; k < n; k++) {
      const point = (t: number, up: number) => spot(site, from[0] + ((to[0] - from[0]) * t) / n, from[1] + ((to[1] - from[1]) * t) / n, up);
      const mid = point(k + 0.5, 0);
      if (field.clearance(mid[0], mid[2]) < 8) continue;
      const g = near(site, mid);
      const band = (y0: number, y1: number, color: number, unlit = false) => g.quad(point(k, y0), point(k + 1, y0), point(k + 1, y1), point(k, y1), color, out, unlit);
      const block = PASTELS[Math.floor(k / 4) % PASTELS.length];
      band(-1, 0.8, MALL.ink);
      if (k % 4) band(0.8, 4.6, oneOf(hour.windows, pick(k, length)), true);
      else band(0.8, 4.6, MALL.cream);
      band(4.6, 5.4, PAL.hotPink, true);
      band(5.4, 13, k % 4 ? block : MALL.cream);
      band(13, 13.8, MALL.teal, true);
      band(13.8, roof + 1.2, MALL.cream);
    }
  };
  wall([west, south], [east, south], [0, 0, -1]);
  wall([west, north], [east, north], [0, 0, 1]);
  wall([west, south], [west, north], [1, 0, 0]);
  wall([east, south], [east, north], [-1, 0, 0]);

  const CELL = 17.8;
  const [cols, rows] = [Math.round((east - west) / CELL), Math.round((north - south) / CELL)];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const at = (u: number, v: number) => spot(site, west + ((i + u) * (east - west)) / cols, south + ((j + v) * (north - south)) / rows, roof);
      const c = at(0.5, 0.5);
      if (Math.hypot(c[0] + HALL.east, c[2] - HALL.north) < HALL.radius - 4) continue;
      const g = near(site, c);
      g.quad(at(0, 0), at(1, 0), at(1, 1), at(0, 1), (i + j) % 2 ? 0xd9d0e8 : 0xcfc5e2, UP);
      const over = field.clearance(c[0], c[2]);
      if (over > 16 && pick(i, j) < 0.35 && Math.hypot(c[0] + HALL.east, c[2] - HALL.north) > HALL.radius + 12) {
        g.box(c, [4.5, 2.4, 3.2], MALL.steel, { top: MALL.concrete });
        g.tube(add(c, [0, 2.4, 0]), add(c, [0, 2.7, 0]), 1.1, 1.1, 8, MALL.ink);
      }
    }
  }

  const anchor = (w: number, e: number, s: number, n: number, height: number, color: number, trim: number) => {
    const base = spot(site, (w + e) / 2, (s + n) / 2);
    const g = near(site, base);
    g.box(base, [e - w, height, n - s], color, { top: scaleHex(color, 0.9) });
    for (const [y, tone] of [[height * 0.72, trim], [height * 0.8, PAL.white], [height * 0.88, trim]] as const) {
      g.box(add(base, [0, y, 0]), [e - w + 0.5, height * 0.05, n - s + 0.5], tone, { unlit: true });
    }
    for (let x = w + 4; x < e - 3; x += 7) g.box(spot(site, x, s - 0.1, 1), [4.4, 4, 0.5], oneOf(hour.windows, pick(x, height)), { unlit: true });
  };
  anchor(-79, -42, 61, 80, 25, MALL.lilac, PAL.yellow);
  anchor(132, 191, 61, 104, 23, MALL.peach, PAL.hotPink);
  anchor(70, 191, 152, 241, 21, MALL.mint, PAL.violet);

  // The main entrance: a stepped gable over glass doors, with its name on it.
  const door = 52;
  const g = near(site, spot(site, door, south));
  for (const [w, h, d, color] of [[58, 15, 5, MALL.cream], [44, 21, 7, PAL.hotPink], [30, 27, 9, MALL.teal]] as const) {
    g.box(spot(site, door, south - d / 2 + 0.5), [w, h, d], color);
    g.box(spot(site, door, south - d / 2 + 0.5, h - 0.8), [w + 0.6, 0.8, d + 0.6], PAL.yellow, { unlit: true });
  }
  for (let k = -2; k <= 2; k++) g.box(spot(site, door + k * 5.4, south - 8.7, 0), [4.8, 7.6, 0.6], hour.windows[k % 2 ? 1 : 0], { unlit: true });
  signs.add('GALLERIA', spot(site, door, south - 9.2, 14.5), [0, 0, -1], 28, 7);
  g.star(spot(site, door, south - 4, 32), [-1, 0, 0], UP, 5.5, 1, PAL.yellow);
}
