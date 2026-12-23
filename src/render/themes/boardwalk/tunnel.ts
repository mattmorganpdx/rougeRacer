import type { TrackSample } from '../../../track/types';
import { add, type GeoBuilder, mixHex, mul, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, HEADROOM as CEILING, type Interior, onRoad, rightOf } from '../../road';

/** Track samples from one neon rib to the next. */
export const RIB_EVERY = 8;

function tunnelGlow(i: number): { rib: boolean; tint: number; level: number } {
  const k = i % RIB_EVERY;
  const d = Math.min(k, RIB_EVERY - k);
  return {
    rib: k === 0,
    tint: Math.floor((i + RIB_EVERY / 2) / RIB_EVERY) % 2 ? PAL.hotPink : PAL.cyan,
    level: Math.exp(-d / 1.6),
  };
}

function shell(g: GeoBuilder, a: TrackSample, b: TrackSample, i: number): void {
  const glow = tunnelGlow(i);
  const ring = (c: TrackSample, grow: number): V3[] => {
    const w = c.width / 2 + 0.45 - grow;
    const top = CEILING - grow;
    return [onRoad(c, -w), onRoad(c, -w, 4.6), onRoad(c, -w * 0.6, top), onRoad(c, w * 0.6, top), onRoad(c, w, 4.6), onRoad(c, w)];
  };
  const [ra, rb] = [ring(a, 0), ring(b, 0)];
  const centre = onRoad(a, 0, 3);
  const base = [PAL.plaza, PAL.violet, PAL.indigo, PAL.violet, PAL.plaza];
  for (let k = 0; k < 5; k++) {
    const face = add(centre, mul(ra[k], -1));
    const wall = mixHex(scaleHex(base[k], 0.75), glow.tint, glow.level * 0.45);
    g.quad(ra[k], rb[k], rb[k + 1], ra[k + 1], glow.rib ? glow.tint : wall, face, true);
  }
  // Continuous light bar down the middle of the ceiling.
  const bar = (c: TrackSample, x: number) => onRoad(c, x, CEILING - 0.12);
  if (i % 4 < 3) g.quad(bar(a, -0.6), bar(b, -0.6), bar(b, 0.6), bar(a, 0.6), PAL.white, [0, -1, 0], true);

  // Outside: the arcade building the road runs through.
  const O = 3.2;
  for (const side of [-1, 1]) {
    const face = mul(rightOf(a), side);
    const p = (c: TrackSample, up: number) => onRoad(c, side * (c.width / 2 + O), up);
    g.quad(p(a, -8), p(b, -8), p(b, 8), p(a, 8), Math.floor(i / 6) % 2 ? PAL.plaza : scaleHex(PAL.plaza, 1.25), face);
    g.quad(p(a, 8), p(b, 8), p(b, 9), p(a, 9), Math.floor(i / 3) % 2 ? PAL.cyan : PAL.hotPink, face, true);
  }
  const r = (c: TrackSample, side: number) => onRoad(c, side * (c.width / 2 + O), 9);
  g.quad(r(a, -1), r(b, -1), r(b, 1), r(a, 1), PAL.indigo, UP);
}

/** End wall of the tunnel building. `dir` is -1 for the entrance (faces oncoming cars), +1 for the exit. */
function portal(g: GeoBuilder, c: TrackSample, dir: 1 | -1): void {
  const face = mul(forwardOf(c), dir);
  const w = c.width / 2 + 0.45;
  const O = c.width / 2 + 3.2;
  const col = PAL.plaza;
  const p = (x: number, y: number) => add(onRoad(c, x, y), mul(face, 0.05));
  for (const s of [-1, 1]) {
    g.quad(p(s * w, -8), p(s * O, -8), p(s * O, 9), p(s * w, 9), col, face);
    g.quad(p(s * w, 4.6), p(s * w, 9), p(s * w * 0.6, 9), p(s * w * 0.6, CEILING), col, face);
  }
  g.quad(p(-w * 0.6, CEILING), p(w * 0.6, CEILING), p(w * 0.6, 9), p(-w * 0.6, 9), col, face);
  // Neon outline of the mouth.
  const outline: [number, number][] = [[-w, 0], [-w, 4.6], [-w * 0.6, CEILING], [w * 0.6, CEILING], [w, 4.6], [w, 0]];
  outline.slice(1).forEach(([x, y], k) => {
    const [px, py] = outline[k];
    const off = mul(face, 0.25);
    g.tube(add(p(px, py), off), add(p(x, y), off), 0.22, 0.22, 4, k % 2 ? PAL.cyan : PAL.hotPink, true);
  });
}

/** The pier arcade: neon ribs down a dark tunnel. */
export const arcade: Interior = {
  lit: (color, i) => {
    const { tint, level } = tunnelGlow(i);
    return mixHex(scaleHex(color, 0.62), tint, level * 0.28);
  },
  shell,
  portal,
};
