import { add, type GeoBuilder, mul, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { MALL } from './palette';
import { oneOf } from './plan';

export function doubleTri(g: GeoBuilder, a: V3, b: V3, c: V3, color: number, unlit = false): void {
  g.tri(a, b, c, color, unlit);
  g.tri(a, c, b, color, unlit);
}

/** A straight, tidy palm of the sort that is delivered by lorry. */
export function palm(g: GeoBuilder, base: V3, height: number, turn: number): void {
  const top = add(base, [0, height, 0]);
  g.tube(add(base, [0, -0.5, 0]), add(base, [0, height * 0.12, 0]), 0.5, 0.3, 6, MALL.trunk);
  g.tube(add(base, [0, height * 0.12, 0]), add(base, [0, height * 0.88, 0]), 0.27, 0.22, 5, MALL.trunk);
  g.tube(add(base, [0, height * 0.86, 0]), top, 0.34, 0.2, 5, MALL.leaf);
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = turn + (i / fronds) * Math.PI * 2;
    const out: V3 = [Math.cos(a), 0, Math.sin(a)];
    const side: V3 = [-out[2] * 0.6, -0.35, out[0] * 0.6];
    const mid = add(top, add(mul(out, 1.7), [0, i % 2 ? 1.1 : 0.4, 0]));
    const tip = add(top, add(mul(out, 3.5), [0, i % 2 ? -0.4 : -1.5, 0]));
    const leaf = i % 2 ? MALL.leaf : MALL.leafDark;
    for (const s of [1, -1]) {
      const edge = add(mid, [side[0] * s, side[1], side[2] * s]);
      doubleTri(g, top, mid, edge, leaf);
      doubleTri(g, mid, tip, edge, scaleHex(leaf, 0.86));
    }
  }
}

/** Somebody with nowhere to be. */
export function shopper(g: GeoBuilder, base: V3, forward: V3, u: number): void {
  g.box(base, [0.36, 0.8, 0.26], oneOf([MALL.ink, 0x5a78d8, MALL.cream], u), { forward, unlit: true });
  g.box(add(base, [0, 0.8, 0]), [0.56, 0.62, 0.32], oneOf([PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint, PAL.orange, PAL.violet], (u * 7) % 1), { forward, unlit: true });
  g.box(add(base, [0, 1.42, 0]), [0.34, 0.3, 0.3], 0xffcfb4, { forward, unlit: true });
  g.box(add(base, [0, 1.66, -0.03]), [0.58, 0.26, 0.5], oneOf([0x6a3a2a, 0xffd86a, 0xff7ab8, 0x3a2350], (u * 13) % 1), { forward, unlit: true });
}

const PAINT = [0xff7fb4, 0x57cfd8, 0xffd968, 0xf4eefc, 0xb490f0, 0xff9d6c, 0x7fdca8, 0x6f8ce8];

/** Nobody's car in particular. */
export function parkedCar(g: GeoBuilder, base: V3, forward: V3, u: number): void {
  const paint = oneOf(PAINT, u);
  const long = 3.9 + ((u * 11) % 1) * 0.8;
  const tall = (u * 17) % 1 < 0.25 ? 0.85 : 0.6;
  g.box(add(base, [0, 0.28, 0]), [1.8, 0.62, long], paint, { forward });
  g.box(add(add(base, mul(forward, -0.15)), [0, 0.9, 0]), [1.55, tall, long * 0.5], 0x7cc6e8, { forward, top: paint });
}

/** A line of them, nose to tail, in a rack. */
export function trolleys(g: GeoBuilder, base: V3, along: V3, count: number): void {
  const across: V3 = [along[2], 0, -along[0]];
  const at = (a: number, x: number, y: number) => add(base, add(mul(along, a), add(mul(across, x), [0, y, 0])));
  const length = count * 0.75 + 1.6;
  for (const x of [-1, 1]) {
    g.tube(at(0, x, 1.15), at(length, x, 1.15), 0.09, 0.09, 4, PAL.yellow, true);
    for (const a of [0, length / 2, length]) g.tube(at(a, x, 0), at(a, x, 1.15), 0.08, 0.08, 4, PAL.yellow);
  }
  for (let i = 0; i < count; i++) {
    const a = 1 + i * 0.75;
    g.box(at(a, 0, 0.45), [1, 0.6, 0.66], i % 2 ? MALL.steel : scaleHex(MALL.steel, 0.86), { forward: along });
    g.box(at(a - 0.3, 0, 1.05), [1.05, 0.12, 0.12], PAL.hotPink, { forward: along, unlit: true });
  }
  g.box(at(length, 0, 2.6), [2.6, 1.3, 0.16], MALL.teal, { forward: along, unlit: true });
  g.tube(at(length, 0, 1.1), at(length, 0, 2.6), 0.07, 0.07, 4, MALL.steel);
  g.star(at(length, 0, 3.25), across, UP, 0.5, 0.2, PAL.yellow);
}

/** Two lamps back to back on a tall pole, with a coloured ball for finding your car by. */
export function lampPost(g: GeoBuilder, base: V3, height: number, color: number): void {
  const top = add(base, [0, height, 0]);
  g.box(base, [1.1, 1, 1.1], PAL.yellow);
  g.tube(base, top, 0.18, 0.12, 5, PAL.white);
  g.box(add(top, [0, -0.1, 0]), [4.6, 0.2, 0.3], PAL.white);
  for (const x of [-2, 2]) g.box(add(top, [x, -0.4, 0]), [1.5, 0.3, 0.7], 0xfff6c8, { unlit: true });
  g.box(add(base, [0, height * 0.58, 0]), [1.9, 1.9, 1.9], color, { unlit: true });
}
