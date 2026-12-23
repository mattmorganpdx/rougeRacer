import { add, type GeoBuilder, mul, norm, rng, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, onRoad, rightOf } from '../../road';
import { BILLBOARD } from '../../signs';
import type { Steps } from '../../steps';
import { MALL } from './palette';
import { BLOCK, GOLF, LOT, near, oneOf, pick, type Site, spot, SUNK } from './plan';
import { doubleTri, lampPost, palm, parkedCar, trolleys } from './props';

const SECTIONS = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.violet, PAL.mint, PAL.orange] as const;

/** The marquee over the start line: two stepped picture-palace towers with the bill between them, all in light bulbs. */
export function buildMarquee({ field, sectors, signs }: Site): void {
  const c = field.track.sampleAt(0);
  const g = sectors.at(0);
  const f = forwardOf(c);
  const r = rightOf(c);
  const half = c.width / 2;
  for (const side of [-1, 1]) {
    const foot = onRoad(c, side * (half + 3.4), -0.4);
    for (const [w, h, d, color] of [[4.4, 11, 4.4, MALL.cream], [3.2, 15, 3.2, PAL.hotPink], [2, 19, 2, MALL.teal]] as const) {
      g.box(foot, [w, h, d], color, { forward: f });
      g.box(add(foot, [0, h, 0]), [w + 0.5, 0.5, d + 0.5], PAL.yellow, { forward: f, unlit: true });
    }
    g.star(add(foot, [0, 21.6, 0]), r, UP, 2, 0.5, PAL.yellow);
    for (let k = 0; k < 6; k++) g.box(add(foot, [0, 1 + k * 1.7, 0]), [4.6, 0.35, 4.6], k % 2 ? PAL.hotPink : MALL.teal, { forward: f, unlit: true });
  }
  const board = onRoad(c, 0, 7.4);
  const wide = 2 * half + 3;
  g.box(board, [wide, 5.2, 3.4], MALL.cream, { forward: f });
  for (const y of [-0.5, 5.2]) g.box(add(board, [0, y, 0]), [wide + 1, 0.55, 4.6], PAL.hotPink, { forward: f, unlit: true });
  for (const z of [-1, 1]) {
    signs.add(z < 0 ? 'GLAMOUR PRIX' : 'GALLERIA', add(board, add(mul(f, z * 1.8), [0, 2.6, 0])), mul(f, z), 17, 4.25);
    const bulbs = 18;
    for (let k = 0; k <= bulbs; k++) {
      for (const y of [-0.28, 5.42]) {
        g.box(add(board, add(mul(r, (k / bulbs - 0.5) * wide), add(mul(f, z * 2.35), [0, y, 0]))), [0.34, 0.34, 0.2], k % 2 ? PAL.yellow : PAL.white, { forward: f, unlit: true });
      }
    }
  }
  for (let k = -3; k <= 3; k++) g.star(add(board, add(mul(r, k * 2.6), [0, 7.1 - Math.abs(k) * 0.35, 0])), r, UP, k ? 0.8 : 1.5, 0.3, k % 2 ? PAL.cyan : PAL.yellow);
}

/** A vast painted car park: bays by the hundred, cars in some, lamp posts with coloured balls, and trolleys where the corners are. */
export function* buildCarPark(site: Site): Steps<void> {
  const { field, sectors } = site;
  const { west, east, south, north } = LOT;
  const TILE = 32;
  const onGolf = (e: number, n: number, edge = 0) => Math.hypot(e - GOLF.east, n - GOLF.north) < GOLF.radius + edge;
  const inBlock = (e: number, n: number, edge = 0) => e < BLOCK.east + edge && n > BLOCK.south - edge;
  for (let e = west; e < east; e += TILE) {
    for (let n = south; n < north; n += TILE) {
      const [e1, n1] = [Math.min(east, e + TILE), Math.min(north, n + TILE)];
      const at = (x: number, z: number) => spot(site, x, z);
      near(site, at((e + e1) / 2, (n + n1) / 2)).quad(at(e, n), at(e1, n), at(e1, n1), at(e, n1), Math.round((e + n) / TILE) % 2 ? MALL.tarmac : MALL.tarmacAlt, UP);
    }
  }

  const ROW = 19;
  const BAY = 3.1;
  for (let row = 0, n = south + 12; n < north - 8; n += ROW, row++) {
    yield;
    for (let e = west + 8, k = 0; e < east - 8; e += BAY, k++) {
      if (inBlock(e, n, 14) || onGolf(e, n, 10)) continue;
      const p = spot(site, e, n, 0.05 - SUNK);
      const clear = field.clearance(p[0], p[2]);
      if (clear < 10 || clear > 84) continue;
      const g = near(site, p);
      const line = (a: V3, w: number, d: number) => {
        const q = (x: number, z: number): V3 => add(a, [x * w, 0, z * d]);
        g.quad(q(-0.5, -0.5), q(0.5, -0.5), q(0.5, 0.5), q(-0.5, 0.5), PAL.white, UP);
      };
      if (clear < 46) line(p, 0.18, 10.4);
      // An empty bay now and then, and an empty aisle's worth further out, where nobody parks.
      for (const s of [-1, 1]) {
        if (pick(k, row * 2 + s) > (clear < 46 ? 0.6 : 0.3)) continue;
        // From a seat in a car only the nearest rows make a difference.
        parkedCar(clear < 24 ? g : near(site, p, true), spot(site, e + BAY / 2, n + s * 2.7), [0, 0, pick(k, row + 50) < 0.5 ? 1 : -1], pick(k + 9, row * 2 + s));
      }
    }
  }
  yield;
  for (let e = west + 24, i = 0; e < east; e += 44, i++) {
    for (let n = south + 21.5, j = 0; n < north; n += 38, j++) {
      const p = spot(site, e, n);
      const clear = field.clearance(p[0], p[2]);
      if (inBlock(e, n, 8) || onGolf(e, n, 4) || clear < 5 || clear > 120) continue;
      lampPost(near(site, p), p, 12, SECTIONS[(i + j * 2) % SECTIONS.length]);
      if (site.hour.night) near(site, p).tube(add(p, [0, -0.3, 0]), add(p, [0, 0.03, 0]), 9, 9, 12, 0x4a5492, true);
    }
  }

  yield;
  // Palms on the islands at the ends of the rows.
  for (let e = west + 46, i = 0; e < east; e += 44, i++) {
    for (let n = south + 21.5; n < north; n += 38) {
      const p = spot(site, e, n);
      const clear = field.clearance(p[0], p[2]);
      if (inBlock(e, n, 8) || onGolf(e, n, 4) || clear < 5 || clear > 52) continue;
      const g = near(site, p);
      g.box(p, [5, 0.35, 2.4], PAL.white, { top: MALL.lawn });
      palm(g, add(p, [0, 0.3, 0]), 6.5, i);
    }
  }

  const S = field.track.samples;
  // Flags along the verge, of the sort that go with a sale.
  S.forEach((c, i) => {
    if (field.zones[i] !== 'carpark' || i % 11) return;
    const g = sectors.at(c.s);
    for (const side of [-1, 1] as const) {
      const foot = onRoad(c, side * (c.width / 2 + 2.6), -0.2);
      const up = (y: number, back = 0) => add(foot, add([0, y, 0], mul(rightOf(c), side * back)));
      const color = SECTIONS[(i / 11 + (side > 0 ? 3 : 0)) % SECTIONS.length];
      g.tube(foot, up(5.4), 0.08, 0.06, 4, PAL.white, true);
      for (const [y0, y1, tone] of [[1.5, 4.2, color], [4.2, 5.3, PAL.white]] as const) {
        doubleTri(g, up(y0), up(y1), up(y1, 1.3), tone, true);
        doubleTri(g, up(y0), up(y1, 1.3), up(y0, 1.1), tone, true);
      }
    }
  });

  // Trolley racks on the outside of the bends.
  let last = -99;
  S.forEach((c, i) => {
    if (field.zones[i] !== 'carpark' || Math.abs(field.curvature[i]) < 1 / 110 || i - last < 22) return;
    const side = field.curvature[i] > 0 ? -1 : 1;
    const p = onRoad(c, side * (c.width / 2 + 5), -0.15);
    if (field.clearance(p[0], p[2]) < 4) return;
    last = i;
    trolleys(sectors.at(c.s), p, forwardOf(c), 9);
  });

  const at = spot(site, GOLF.east - 34, GOLF.north - 58);
  if (field.clearance(at[0], at[2]) < 6) return;
  const f = norm([3, 0, -1]);
  const across: V3 = [f[2], 0, -f[0]];
  const g = near(site, at);
  for (const x of [-9, 9]) g.tube(add(at, mul(across, x)), add(at, add(mul(across, x), [0, 8, 0])), 0.6, 0.5, 6, PAL.white);
  g.box(add(at, add(mul(f, -0.5), [0, 7, 0])), [33, 12.8, 0.7], PAL.hotPink, { forward: f, unlit: true });
  site.signs.add(BILLBOARD, add(at, [0, 13.4, 0]), f, 31.5, 11.8);
}

/** Nine holes round a volcano, at the far end of the lot. */
export function buildGolf(site: Site): void {
  const { hour } = site;
  const at = (east: number, north: number, up = 0) => spot(site, GOLF.east + east, GOLF.north + north, up);
  const g = near(site, at(0, 0));
  g.tube(at(0, 0, -1), at(0, 0, 0.08), GOLF.radius + 1, GOLF.radius, 28, MALL.lawn);
  g.tube(at(0, 0, -1), at(0, 0, 0.02), GOLF.radius + 3, GOLF.radius + 2.6, 28, PAL.white);

  const ROCK = [0x9a5a7a, 0x8a4c70, 0x7a4068] as const;
  const rings: [number, number][] = [[19, 0], [13, 8], [8, 17], [5, 24]];
  rings.slice(1).forEach(([r, y], k) => g.tube(at(0, 0, rings[k][1]), at(0, 0, y), rings[k][0], r, 9, ROCK[k]));
  g.tube(at(0, 0, 23.4), at(0, 0, 24.4), 5.3, 4.8, 9, PAL.orange, true);
  g.tube(at(0, 0, 24.2), at(0, 0, 24.6), 4, 4, 9, PAL.yellow, true);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.4;
    const flow = (r: number, y: number) => at(Math.cos(a) * r, Math.sin(a) * r, y);
    g.tube(flow(4.9, 24.2), flow(8.4, 17), 0.9, 1.1, 5, PAL.orange, true);
    g.tube(flow(8.4, 17), flow(13.4, 8), 1.1, 0.7, 5, PAL.hotPink, true);
  }
  // Something for it to have woken up.
  const [body, dark] = [PAL.mint, scaleHex(PAL.mint, 0.8)];
  g.tube(at(-27, -12, 3), at(-19, -16, 3.4), 2.6, 2.4, 7, body);
  g.tube(at(-19, -16, 3.6), at(-15, -18, 12), 1.5, 0.9, 6, body);
  g.box(at(-14, -18.5, 11.6), [3.4, 1.6, 1.7], dark);
  g.tube(at(-27, -12, 3), at(-36, -8, 0.4), 2.1, 0.2, 6, body);
  for (const [e, n] of [[-26, -10], [-25, -14.4], [-20, -13.6], [-19, -18]]) g.tube(at(e, n, 0), at(e, n, 2.8), 0.9, 0.8, 5, dark);

  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.2;
    const r = k % 2 ? 33 : 39;
    const hole = at(Math.cos(a) * r, Math.sin(a) * r, 0.1);
    g.tube(hole, add(hole, [0, 0.12, 0]), 4.6, 4.4, 9, scaleHex(MALL.lawn, hour.night ? 1.3 : 0.8));
    g.tube(hole, add(hole, [0, 4.4, 0]), 0.09, 0.09, 4, PAL.white, true);
    doubleTri(g, add(hole, [0, 4.4, 0]), add(hole, [0, 3, 0]), add(hole, [2.2, 3.7, 0]), SECTIONS[k % SECTIONS.length], true);
  }
}

/** Palms in a row each side of the boulevard, flower beds between them, and pastel bungalows behind. */
export function buildBoulevard(site: Site): void {
  const { field, sectors, hour } = site;
  const { track } = field;
  const S = track.samples;
  const rand = rng(1987);
  const every = (metres: number, i: number) => i % Math.round(metres / track.sampleSpacing) === 0;
  const houses: V3[] = [];
  S.forEach((c, i) => {
    const zone = field.zones[i];
    if (zone !== 'boulevard' && zone !== 'marquee') return;
    const g = sectors.at(c.s);
    for (const side of [-1, 1] as const) {
      const beside = (out: number, y = -0.12) => onRoad(c, side * (c.width / 2 + out), y);
      const inward = mul(rightOf(c), -side);
      const boulevard = zone === 'boulevard';
      const row = boulevard ? 3.6 : 15;
      if (every(boulevard ? 15 : 24, i + (side > 0 ? 3 : 0)) && field.clearance(beside(row)[0], beside(row)[2]) > row - 0.8) palm(g, beside(row), boulevard ? 10 + rand() * 2 : 8.5, i);
      if (!boulevard) continue;
      if (every(6, i) && field.vergeWidth(i, side, 3) > 2.6) {
        const tone = SECTIONS[Math.floor(i / 9) % 3 === 0 ? 0 : Math.floor(i / 9) % 3 === 1 ? 2 : 5];
        g.box(beside(1.7), [1.1, 0.75, 2.2], MALL.leafDark, { forward: forwardOf(c), top: tone });
      }
      if (every(18, i)) {
        const out = 21 + rand() * 7;
        const p = beside(out);
        const base: V3 = [p[0], site.street - SUNK, p[2]];
        const clash = houses.some((h) => Math.hypot(h[0] - base[0], h[2] - base[2]) < 21);
        const [east, north] = [0 - base[0], base[2]];
        const inTown = east > BLOCK.west - 22 && north > 0;
        const garage = north > 262;
        if (clash || inTown || garage || field.clearance(base[0], base[2]) < 13) continue;
        houses.push(base);
        bungalow(g, base, inward, rand, hour.windows);
      }
    }
  });
}

function bungalow(g: GeoBuilder, base: V3, forward: V3, rand: () => number, windows: readonly number[]): void {
  const color = oneOf([MALL.pink, MALL.mint, MALL.peach, MALL.lilac, MALL.lemon], rand());
  const across: V3 = [forward[2], 0, -forward[0]];
  const at = (x: number, y: number, z: number) => add(base, add(mul(across, x), add(mul(forward, z), [0, y, 0])));
  g.box(at(0, -0.3, 0), [15, 4.6, 9], color, { forward });
  g.box(at(-3.6, 4, -1), [7, 3.4, 6.6], scaleHex(color, 1.06), { forward });
  g.box(at(0, 4.3, 0.4), [16.4, 0.45, 10.8], PAL.white, { forward });
  g.box(at(-3.6, 7.4, -1), [8.2, 0.45, 7.8], PAL.white, { forward });
  for (const x of [-5.4, -1.8]) g.box(at(x, 1.2, 4.5), [2.7, 1.8, 0.14], oneOf(windows, rand()), { forward, unlit: true });
  g.box(at(-3.6, 5, 2.3), [4.4, 1.5, 0.14], oneOf(windows, rand()), { forward, unlit: true });
  g.box(at(1.4, 0, 4.5), [1.4, 2.7, 0.16], MALL.teal, { forward, unlit: true });
  g.box(at(5.1, 0, 4.5), [3.8, 2.9, 0.14], PAL.white, { forward });
  if (rand() < 0.6) parkedCar(g, at(5.1, 0.05, 8.2), forward, rand());
}

/** Offices and flats a long way off, so that the plain does not go on for ever. */
export function buildSkyline(site: Site, sun: V3): void {
  const { hour } = site;
  const flat = Math.hypot(sun[0], sun[2]);
  for (let k = 0; k < 46; k++) {
    const a = (k / 46) * Math.PI * 2 + pick(k, 1) * 0.1;
    const r = 1 + 0.35 * pick(k, 2);
    const [e, n] = [200 + Math.cos(a) * 760 * r, 100 + Math.sin(a) * 560 * r];
    // Nothing below the sun, where the select screen has its turntable.
    if (0 - Math.cos(a) * sun[0] + Math.sin(a) * sun[2] > 0.5 * flat) continue;
    const [w, h, d] = [26 + pick(k, 3) * 40, 16 + pick(k, 4) ** 2 * 62, 24 + pick(k, 5) * 20];
    const base = spot(site, e, n, -3);
    const g = near(site, base);
    const color = oneOf([MALL.pink, MALL.mint, MALL.peach, MALL.lilac, MALL.cream], pick(k, 6));
    g.box(base, [w, h, d], color, { top: PAL.white });
    for (let y = 6; y < h - 3; y += 7) g.box(add(base, [0, y, 0]), [w + 0.6, 2.4, d + 0.6], oneOf(hour.windows, pick(k, y)), { unlit: hour.night });
  }
}

/** The yard behind the mall, between the north doors and the ramp. */
export function buildYard(site: Site): void {
  const { hour, field } = site;
  const lorry = (east: number, north: number, color: number) => {
    const p = spot(site, east, north);
    if (field.clearance(p[0], p[2]) < 7) return;
    const g = near(site, p);
    g.box(add(p, [0, 0.9, 0]), [2.6, 3.2, 9], color, {});
    g.box(add(p, [0, 1.8, 0]), [2.7, 0.8, 9.1], PAL.white, { unlit: true });
    g.box(add(p, [0, 0.5, 6]), [2.5, 2.5, 2.2], PAL.white, {});
    g.box(add(p, [0, 1.7, 7.1]), [2.2, 0.9, 0.1], hour.windows[0], { unlit: true });
    for (const z of [-3, 3, 6]) g.box(add(p, [0, 0, z]), [2.65, 0.95, 1], MALL.ink);
  };
  [-66, -58, -46, 14, 26, 38, 56].forEach((e, k) => lorry(e, 248 + (k % 2) * 1.5, SECTIONS[k % SECTIONS.length]));
  const slab = (w: number, e: number, s: number, n: number) => {
    for (let x = w; x < e; x += 20) {
      const at = (u: number, v: number) => spot(site, u, v, 0.04 - SUNK);
      near(site, at(x + 10, (s + n) / 2)).quad(at(x, s), at(Math.min(e, x + 20), s), at(Math.min(e, x + 20), n), at(x, n), (x / 20) % 2 ? MALL.concreteDark : MALL.tarmac, UP);
    }
  };
  slab(-84, 116, 240, 302);
}
