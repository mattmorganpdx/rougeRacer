import { add, type GeoBuilder, mul, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { LOT } from './palette';

/** The horizontal direction to the right of someone looking at a face that looks along `facing`. */
export const acrossOf = (facing: V3): V3 => [facing[2], 0, -facing[0]];

/** A place described from `base`: metres across, up, and out along `facing`. */
export function frame(base: V3, facing: V3): (x: number, y: number, z: number) => V3 {
  const across = acrossOf(facing);
  return (x, y, z) => add(base, add(add(mul(across, x), mul(facing, z)), [0, y, 0]));
}

/** An upright rectangle, seen from the side it faces. */
export function panel(g: GeoBuilder, centre: V3, facing: V3, w: number, h: number, color: number, unlit = false): void {
  const p = frame(centre, facing);
  g.quad(p(-w / 2, -h / 2, 0), p(w / 2, -h / 2, 0), p(w / 2, h / 2, 0), p(-w / 2, h / 2, 0), color, facing, unlit);
}

/** Rows of three pixels, as bits. */
const GLYPHS: Record<string, readonly number[]> = {
  '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 7, 1, 7], '4': [5, 5, 7, 1, 1],
  '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 1, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7],
};

/** A number painted on a wall, `height` metres high, in blocks. */
export function numeral(g: GeoBuilder, value: number, centre: V3, facing: V3, height: number, color: number, unlit = false): void {
  const p = frame(centre, facing);
  const cell = height / 5;
  const text = String(value);
  const width = text.length * 4 - 1;
  [...text].forEach((ch, k) =>
    GLYPHS[ch].forEach((bits, row) => {
      for (let col = 0; col < 3; col++) {
        if (!(bits & (4 >> col))) continue;
        // Neighbours in a row are one block.
        const from = col;
        while (bits & (2 >> col)) col++;
        const [x0, x1, y] = [(k * 4 + from - width / 2) * cell, (k * 4 + col + 1 - width / 2) * cell, (2.5 - row) * cell];
        g.quad(p(x0, y - cell, 0), p(x1, y - cell, 0), p(x1, y, 0), p(x0, y, 0), color, facing, unlit);
      }
    }),
  );
}

/** A faceted ball. `paint` colours it by row, from the bottom, and by facet. */
export function ball(g: GeoBuilder, centre: V3, r: number, paint: (row: number, facet: number) => number, unlit = false, sides = 9, rows = 6): void {
  const at = (row: number, k: number): V3 => {
    const [lat, lon] = [(row / rows - 0.5) * Math.PI, (k / sides) * Math.PI * 2];
    return add(centre, [Math.cos(lat) * Math.cos(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.sin(lon) * r]);
  };
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [at(row, k), at(row, k + 1), at(row + 1, k + 1), at(row + 1, k)];
      const color = paint(row, k);
      if (row > 0) g.tri(a, c, b, color, unlit);
      if (row < rows - 1) g.tri(a, d, c, color, unlit);
    }
  }
}

/** A ring of round section, in the plane of `u` and `v`. */
export function ring(g: GeoBuilder, centre: V3, u: V3, v: V3, radius: number, thick: number, paint: (k: number) => number, unlit = false, segments = 14, sides = 6): void {
  const at = (k: number): V3 => {
    const a = (k / segments) * Math.PI * 2;
    return add(centre, add(mul(u, Math.cos(a) * radius), mul(v, Math.sin(a) * radius)));
  };
  for (let k = 0; k < segments; k++) g.tube(at(k), at(k + 1), thick, thick, sides, paint(k), unlit);
}

/** A flat disc looking along `facing`, in slices. */
export function disc(g: GeoBuilder, centre: V3, facing: V3, radius: number, slices: number, paint: (k: number) => number, unlit = false): void {
  const p = frame(centre, facing);
  const at = (k: number): V3 => p(Math.cos((k / slices) * Math.PI * 2) * radius, Math.sin((k / slices) * Math.PI * 2) * radius, 0);
  for (let k = 0; k < slices; k++) g.tri(centre, at(k), at(k + 1), paint(k), unlit);
}

export function truss(g: GeoBuilder, from: V3, to: V3, width: number, bays: number, side: V3, color: number): void {
  const other = mul(side, width / 2);
  const step = mul(add(to, mul(from, -1)), 1 / bays);
  g.tube(add(from, other), add(to, other), 0.17, 0.17, 4, color);
  g.tube(add(from, mul(other, -1)), add(to, mul(other, -1)), 0.17, 0.17, 4, color);
  for (let i = 0; i < bays; i++) {
    const s = i % 2 ? 1 : -1;
    g.tube(add(add(from, mul(step, i)), mul(other, s)), add(add(from, mul(step, i + 1)), mul(other, -s)), 0.09, 0.09, 3, color);
  }
}

/** A studio lamp hanging from `at` and shining along `facing`. */
export function spot(g: GeoBuilder, at: V3, facing: V3, glow: number, size = 1): void {
  const p = frame(at, facing);
  g.tube(p(0, -0.5 * size, -0.5 * size), p(0, -0.9 * size, 0.7 * size), 0.38 * size, 0.62 * size, 6, LOT.ink);
  g.tube(p(0, -0.9 * size, 0.7 * size), p(0, -0.93 * size, 0.8 * size), 0.52 * size, 0.52 * size, 6, glow, true);
}

export function crate(g: GeoBuilder, base: V3, forward: V3, size: number, tone: number): void {
  g.box(base, [size, size, size], tone, { forward, top: scaleHex(tone, 1.15) });
  const p = frame(add(base, [0, size / 2, 0]), forward);
  for (const s of [-1, 1]) {
    g.quad(p(-size * 0.46, s * size * 0.36, size * 0.51), p(size * 0.46, s * size * 0.36, size * 0.51), p(size * 0.46, s * size * 0.46, size * 0.51), p(-size * 0.46, s * size * 0.46, size * 0.51), scaleHex(tone, 0.72), forward);
  }
}

export function barrel(g: GeoBuilder, base: V3, tone: number): void {
  g.tube(base, add(base, [0, 0.7, 0]), 0.42, 0.55, 7, tone);
  g.tube(add(base, [0, 0.7, 0]), add(base, [0, 1.4, 0]), 0.55, 0.42, 7, scaleHex(tone, 1.1));
}

/** One of the little carts everybody gets about in. */
export function cart(g: GeoBuilder, base: V3, forward: V3, color: number): void {
  const p = frame(base, forward);
  g.box(p(0, 0.35, 0), [1.5, 0.6, 2.7], color, { forward });
  g.box(p(0, 0.95, -0.35), [1.4, 0.55, 0.3], LOT.cream, { forward });
  g.box(p(0, 2.1, -0.1), [1.7, 0.14, 2.3], LOT.cream, { forward });
  for (const x of [-0.7, 0.7]) {
    for (const z of [-1.05, 0.85]) {
      g.tube(p(x, 0.9, z), p(x, 2.1, z), 0.06, 0.06, 3, LOT.steel);
      g.tube(p(x - 0.12, 0.35, z), p(x + 0.12, 0.35, z), 0.35, 0.35, 7, LOT.ink);
    }
  }
}

/** A lorry side on to whoever `side` faces, with its nose along `forward`. */
export function lorry(g: GeoBuilder, base: V3, forward: V3, body: number, stripe: number): void {
  const p = frame(base, forward);
  g.box(p(0, 0.9, -1.2), [2.7, 3.2, 7.4], body, { forward, top: scaleHex(body, 1.1) });
  g.box(p(0, 1.6, -1.2), [2.76, 0.5, 7.46], stripe, { forward });
  g.box(p(0, 0.7, 3.7), [2.5, 1.3, 2.3], stripe, { forward });
  g.box(p(0, 2, 3.45), [2.3, 1.1, 1.7], LOT.ink, { forward, top: stripe });
  for (const z of [-3.4, -2.2, 3.7]) g.tube(p(-1.38, 0.55, z), p(1.38, 0.55, z), 0.55, 0.55, 8, LOT.ink);
}

/** A table under a striped umbrella. */
export function table(g: GeoBuilder, base: V3, stripe: number): void {
  g.tube(base, add(base, [0, 3, 0]), 0.07, 0.07, 4, LOT.cream);
  g.tube(add(base, [0, 0.85, 0]), add(base, [0, 0.95, 0]), 1.1, 1.1, 8, LOT.cream);
  const rim = (k: number): V3 => add(base, [Math.cos((k / 8) * Math.PI * 2) * 1.8, 2.35, Math.sin((k / 8) * Math.PI * 2) * 1.8]);
  for (let k = 0; k < 8; k++) {
    const [apex, tone] = [add(base, [0, 3.1, 0]), k % 2 ? LOT.cream : stripe];
    g.tri(apex, rim(k + 1), rim(k), tone);
    g.tri(apex, rim(k), rim(k + 1), scaleHex(tone, 0.75));
  }
}

/** A rail of costumes on wheels. */
export function rail(g: GeoBuilder, base: V3, forward: V3, turn: number): void {
  const p = frame(base, forward);
  for (const x of [-2, 2]) g.tube(p(x, 0, 0), p(x, 2, 0), 0.06, 0.06, 4, LOT.steel);
  g.tube(p(-2, 2, 0), p(2, 2, 0), 0.06, 0.06, 4, LOT.steel);
  const cloth = [PAL.pink, PAL.mint, LOT.gold, PAL.violet, PAL.cyan, LOT.coral];
  for (let k = 0; k < 7; k++) g.box(p(-1.65 + k * 0.55, 0.55, 0), [0.4, 1.4, 0.7], cloth[(k + turn) % cloth.length], { forward });
}

/** Scenery flats stacked on edge: painted on one side, bare battens on the other. */
export function flats(g: GeoBuilder, base: V3, facing: V3, turn: number): void {
  const p = frame(base, facing);
  const paint = [LOT.gold, LOT.coral, PAL.mint, PAL.pink, 0x6fc8e0, LOT.cream, PAL.violet];
  for (let k = 0; k < 4; k++) {
    const [x, z, h] = [(k % 2) * 1.1 - k * 0.5, k * 0.55, 5.2 - k * 0.5];
    g.quad(p(x - 2.6, 0, z), p(x + 2.6, 0, z), p(x + 2.6, h, z - 0.9), p(x - 2.6, h, z - 0.9), paint[(k * 2 + turn + paint.length) % paint.length], facing);
    g.quad(p(x - 2.6, 0, z - 0.1), p(x + 2.6, 0, z - 0.1), p(x + 2.6, h, z - 1), p(x - 2.6, h, z - 1), LOT.card, mul(facing, -1));
  }
}

export function hedge(g: GeoBuilder, base: V3, forward: V3, length: number): void {
  g.box(add(base, [0, -0.6, 0]), [1.3, 2, length], LOT.hedge, { forward, top: scaleHex(LOT.hedge, 1.35) });
}

/** A clipped tree: three balls on a stick. */
export function topiary(g: GeoBuilder, base: V3): void {
  g.tube(add(base, [0, -0.6, 0]), add(base, [0, 4.6, 0]), 0.16, 0.12, 4, LOT.woodDark);
  for (const [y, r] of [[1.4, 1.15], [3.1, 0.85], [4.5, 0.55]]) ball(g, add(base, [0, y, 0]), r, (row) => scaleHex(LOT.hedge, 0.85 + row * 0.16), false, 6, 3);
}

/** A cypress: the tall thin tree every dream factory plants. */
export function cypress(g: GeoBuilder, base: V3, height: number): void {
  g.tube(add(base, [0, -1, 0]), add(base, [0, height * 0.35, 0]), 0.5, height * 0.1, 6, scaleHex(LOT.hedge, 0.85));
  g.tube(add(base, [0, height * 0.35, 0]), add(base, [0, height, 0]), height * 0.1, 0, 6, LOT.hedge);
}

/** A block with a bowed roof, a big door on the road side and a number to find it by. */
export function shed(g: GeoBuilder, base: V3, forward: V3, [w, h, d]: V3, body: number, trim: number, number: number, lit: boolean): void {
  const p = frame(base, forward);
  g.box(p(0, -8, 0), [w, h + 8, d], body, { forward });
  g.box(p(0, h - 1.3, 0), [w + 0.3, 1, d + 0.3], trim, { forward });
  // The bow runs front to back, so its ends are what faces the road.
  const bow: [number, number][] = [[-0.5, 0], [-0.32, 0.13], [-0.11, 0.19], [0.11, 0.19], [0.32, 0.13], [0.5, 0]];
  bow.slice(1).forEach(([x1, y1], k) => {
    const [x0, y0] = bow[k];
    const q = (x: number, y: number, z: number) => p(x * w, h + y * w, z * d);
    const tone = scaleHex(LOT.steel, 0.8 + k * 0.1);
    g.quad(q(x0, y0, -0.5), q(x1, y1, -0.5), q(x1, y1, 0.5), q(x0, y0, 0.5), tone, add(UP, mul(acrossOf(forward), (x0 + x1) * 0.8)));
    for (const s of [-1, 1]) g.quad(q(x0, 0, s * 0.5), q(x1, 0, s * 0.5), q(x1, y1, s * 0.5), q(x0, y0, s * 0.5), body, mul(forward, s));
  });
  const front = d / 2 + 0.12;
  const door = Math.min(w * 0.42, 11);
  const doorHeight = Math.min(h * 0.55, 8);
  panel(g, p(-w * 0.2, doorHeight / 2, front), forward, door, doorHeight, lit ? LOT.gold : scaleHex(body, 0.6), lit);
  for (let k = 1; k < 4; k++) panel(g, p(-w * 0.2 + (k / 4 - 0.5) * door, doorHeight / 2, front + 0.05), forward, 0.25, doorHeight, scaleHex(body, 0.45));
  numeral(g, number, p(w * 0.26, h * 0.52, front), forward, Math.min(h * 0.55, 8), trim, lit);
}
