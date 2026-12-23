import type { TrackSample } from '../../../track/types';
import { add, type GeoBuilder, mixHex, mul, rng, scaleHex, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, HEADROOM as CEILING, type Interior, onRoad } from '../../road';
import { ALPINE } from './palette';

/** Track samples from one ring of lamps to the next. */
export const LAMPS_EVERY = 10;

/** Repeatable 0..1 for a corner of the rock. */
const rough = (i: number, k: number) => rng(i * 31 + k * 977 + 5)();

function lampGlow(i: number): { lamp: boolean; tint: number; level: number } {
  const k = i % LAMPS_EVERY;
  const d = Math.min(k, LAMPS_EVERY - k);
  return {
    lamp: k === 0,
    tint: Math.floor((i + LAMPS_EVERY / 2) / LAMPS_EVERY) % 2 ? PAL.mint : PAL.violet,
    level: Math.exp(-d / 2.2),
  };
}

/** Half of the mouth: metres past the edge of the road, and up. */
const wallOut = 0.45;

/** The bore at a sample, from the left foot over the top to the right. Rock only ever stands back from the clear width. */
function ring(c: TrackSample, i: number): V3[] {
  const w = c.width / 2 + wallOut;
  const back = (k: number) => rough(Math.floor(i / 2), k) * 1.1;
  return [
    onRoad(c, -w),
    onRoad(c, -w - back(1), 2.4),
    onRoad(c, -w - back(2) * 0.4, 5.2),
    onRoad(c, -w * 0.55, CEILING + 0.4 + back(3)),
    onRoad(c, w * 0.55, CEILING + 0.4 + back(4)),
    onRoad(c, w + back(5) * 0.4, 5.2),
    onRoad(c, w + back(6), 2.4),
    onRoad(c, w),
  ];
}

const FACES = [0x2c5fb8, 0x3f86d8, 0x2a4fae, 0x20308a, 0x2a4fae, 0x3f86d8, 0x2c5fb8];

function shell(g: GeoBuilder, a: TrackSample, b: TrackSample, i: number): void {
  const { lamp, tint, level } = lampGlow(i);
  const [ra, rb] = [ring(a, i), ring(b, i + 1)];
  const centre = onRoad(a, 0, 3);
  for (let k = 0; k < FACES.length; k++) {
    const face = add(centre, mul(ra[k], -1));
    const ice = scaleHex(FACES[k], 0.6 + 0.35 * rough(i, k + 20));
    g.quad(ra[k], rb[k], rb[k + 1], ra[k + 1], mixHex(ice, tint, level * 0.5), face, true);
  }
  if (!lamp) return;
  // A cluster of glowing crystals either side, and a lamp on the roof between them.
  for (const s of [-1, 1]) {
    const w = a.width / 2 + wallOut;
    for (const [up, out, len] of [[1.2, 0.1, 1.5], [1.7, 0.4, 2.3], [1.4, 0.7, 1.2]]) {
      const foot = add(onRoad(a, s * (w + 0.5), up), mul(forwardOf(a), (out - 0.4) * 1.6));
      g.tube(foot, add(foot, add(mul(forwardOf(a), out - 0.4), [0, len, 0])), 0.32, 0, 4, mixHex(tint, PAL.white, 0.35), true);
    }
  }
  const roof = onRoad(a, 0, CEILING + 0.15);
  g.box(roof, [a.width * 0.42, 0.16, 0.7], mixHex(tint, PAL.white, 0.5), { forward: forwardOf(a), unlit: true });
}

/** Outline of the rock over the road, from the left foot to the right, `far` metres past the edge at its widest. */
export function massif(c: TrackSample, i: number): V3[] {
  const w = c.width / 2;
  const n = (k: number) => rough(i, k + 40);
  return [
    onRoad(c, -w - 27 - 5 * n(0), -9),
    onRoad(c, -w - 15 - 4 * n(1), 9 + 5 * n(2)),
    onRoad(c, -w - 3, 17 + 6 * n(3)),
    onRoad(c, (n(4) - 0.5) * 8, 23 + 10 * n(5)),
    onRoad(c, w + 3, 17 + 6 * n(6)),
    onRoad(c, w + 15 + 4 * n(7), 9 + 5 * n(8)),
    onRoad(c, w + 27 + 5 * n(9), -9),
  ];
}

/** A cliff with a hole in it. `dir` is -1 for the way in (faces oncoming cars), +1 for the way out. */
function portal(g: GeoBuilder, c: TrackSample, dir: 1 | -1): void {
  const face = mul(forwardOf(c), dir);
  const w = c.width / 2 + wallOut;
  const mouth: V3[] = [
    onRoad(c, -w, -1), onRoad(c, -w, 4.6), onRoad(c, -w * 0.55, CEILING), onRoad(c, 0, CEILING), onRoad(c, w * 0.55, CEILING), onRoad(c, w, 4.6), onRoad(c, w, -1),
  ];
  const edge = massif(c, 0);
  // Halfway out the rock stands forward, so that the cliff has facets to catch the light.
  const middle = mouth.map((m, k) => add(mul(add(m, edge[k]), 0.5), mul(face, k === 0 || k === 6 ? 0.5 : 2.2 + 2.5 * rough(k, 70))));
  for (let k = 0; k < mouth.length - 1; k++) {
    const tone = scaleHex(k % 2 ? ALPINE.rock : ALPINE.rockDark, 0.95 + 0.25 * rough(k, 80));
    for (const [a, b, colour] of [[mouth, middle, scaleHex(tone, 0.85)], [middle, edge, tone]] as const) {
      g.quad(a[k], a[k + 1], b[k + 1], b[k], colour, face);
    }
  }
  const rim = [mouth[0], mouth[1], mouth[2], mouth[4], mouth[5], mouth[6]].map((p) => add(p, mul(face, 0.5)));
  rim.slice(1).forEach((p, k) => g.tube(rim[k], p, 0.24, 0.24, 4, k % 2 ? PAL.cyan : PAL.mint, true));
}

/** Blue ice down a bore through the mountain, lit by crystals. */
export const iceTunnel: Interior = {
  lit: (color, i) => {
    const { tint, level } = lampGlow(i);
    return mixHex(scaleHex(color, 0.7), tint, level * 0.26);
  },
  shell,
  portal,
};
