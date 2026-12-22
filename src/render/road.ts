import { surfaceY } from '../track/query';
import type { TrackSample } from '../track/types';
import type { TrackField } from './field';
import { add, mixHex, mul, scaleHex, UP, type GeoBuilder, type SectorBuilder, type V3 } from './geometry';
import { PAL } from './palette';

export const BARRIER_HEIGHT = 0.95;
export const TUNNEL_CEILING = 6.8;
export const VERGE = 6;
/** Bends tighter than this (1/m) get kerbs. */
const KERB_CURVATURE = 1 / 260;
/** Bends tighter than this get arrow boards on the outside. */
const CHEVRON_CURVATURE = 1 / 90;
const KERB_WIDTH = 0.9;
const LINE_WIDTH = 0.28;
const LANES = 3;
const TUNNEL_RIB_EVERY = 8;

/** Point on (or `up` metres above) the road surface plane, `lateral` metres right of the centreline. */
export function onRoad(c: TrackSample, lateral: number, up = 0): V3 {
  return [c.pos.x + c.right.x * lateral, surfaceY(c, lateral) + up, c.pos.z + c.right.z * lateral];
}

export const rightOf = (c: TrackSample): V3 => [c.right.x, 0, c.right.z];
/** Horizontal unit direction of travel. */
export const forwardOf = (c: TrackSample): V3 => [c.right.z, 0, -c.right.x];

function tunnelGlow(i: number): { rib: boolean; tint: number; level: number } {
  const k = i % TUNNEL_RIB_EVERY;
  const d = Math.min(k, TUNNEL_RIB_EVERY - k);
  return {
    rib: k === 0,
    tint: Math.floor((i + TUNNEL_RIB_EVERY / 2) / TUNNEL_RIB_EVERY) % 2 ? PAL.hotPink : PAL.cyan,
    level: Math.exp(-d / 1.6),
  };
}

export function buildRoad(field: TrackField, sectors: SectorBuilder): void {
  const S = field.track.samples;
  const n = S.length;
  const gates = new Set(field.track.def.checkpoints.map((f) => Math.round(f * n) % n));

  const verge = ([-1, 1] as const).map((side) => {
    const raw = S.map((_, i) => field.vergeWidth(i, side, VERGE));
    // Ease into pinched spots so the verge edge has no steps.
    return raw.map((_, i) => {
      let m = Infinity;
      for (let k = -4; k <= 4; k++) m = Math.min(m, raw[(i + k + n) % n] + Math.abs(k) * 0.8);
      return m;
    });
  });

  for (let i = 0; i < n; i++) {
    const a = S[i];
    const b = S[(i + 1) % n];
    const g = sectors.at(a.s);
    const tunnel = field.zones[i] === 'tunnel';
    const glow = tunnel ? tunnelGlow(i) : null;
    const lit = (hex: number) => (glow ? mixHex(scaleHex(hex, 0.62), glow.tint, glow.level * 0.28) : hex);

    /** A strip of road between two laterals given as signed distances in from each half-width. */
    const strip = (from: (half: number) => number, to: (half: number) => number, color: number, up = 0) => {
      const [ha, hb] = [a.width / 2, b.width / 2];
      g.quad(onRoad(a, from(ha), up), onRoad(a, to(ha), up), onRoad(b, to(hb), up), onRoad(b, from(hb), up), lit(color), UP, true);
    };

    const kerbed = Math.abs(field.curvature[i]) > KERB_CURVATURE;
    const kerb = kerbed ? (Math.floor(i / 2) % 2 ? PAL.hotPink : PAL.white) : PAL.shoulder;
    strip((h) => -h, (h) => -h + KERB_WIDTH, kerb);
    strip((h) => h - KERB_WIDTH, (h) => h, kerb);

    const inner = (h: number) => h - KERB_WIDTH - LINE_WIDTH;
    if (i === 0) {
      const cols = 14;
      for (let row = 0; row < 2; row++) {
        for (let k = 0; k < cols; k++) {
          const at = (c: TrackSample, u: number) => onRoad(c, (u / cols - 0.5) * 2 * (c.width / 2 - KERB_WIDTH));
          const mid = (u: number, t: number) => add(mul(at(a, u), 1 - t), mul(at(b, u), t));
          const [t0, t1] = [row / 2, (row + 1) / 2];
          g.quad(mid(k, t0), mid(k + 1, t0), mid(k + 1, t1), mid(k, t1), (row + k) % 2 ? PAL.white : PAL.ink, UP, true);
        }
      }
    } else if (gates.has(i)) {
      strip((h) => -h + KERB_WIDTH, (h) => h - KERB_WIDTH, PAL.cyan);
    } else {
      strip((h) => -h + KERB_WIDTH, (h) => -inner(h), PAL.line);
      strip((h) => inner(h), (h) => h - KERB_WIDTH, PAL.line);
      const asphalt = Math.floor(i / 5) % 2 ? PAL.asphaltA : PAL.asphaltB;
      const dash = i % 6 < 2 ? PAL.line : asphalt;
      const d = LINE_WIDTH / 2;
      for (let lane = 0; lane < LANES; lane++) {
        const x0 = (h: number) => -inner(h) + (lane / LANES) * 2 * inner(h) + (lane ? d : 0);
        const x1 = (h: number) => -inner(h) + ((lane + 1) / LANES) * 2 * inner(h) - (lane < LANES - 1 ? d : 0);
        strip(x0, x1, asphalt);
        if (lane < LANES - 1) strip(x1, (h) => x1(h) + 2 * d, dash);
      }
    }

    for (const side of [-1, 1] as const) {
      buildBarrier(g, a, b, side, i, field, lit);
      if (!tunnel) {
        const w = verge[side === 1 ? 1 : 0];
        buildVerge(g, a, b, side, w[i], w[(i + 1) % n], i, field);
      }
    }
    if (glow) buildTunnel(g, a, b, i, glow);

    const k = field.curvature[i];
    if (!tunnel && Math.abs(k) > CHEVRON_CURVATURE && i % 7 === 0) chevron(g, a, k > 0 ? -1 : 1);
  }

  for (let i = 0; i < n; i++) {
    const here = field.zones[i] === 'tunnel';
    if (here !== (field.zones[(i - 1 + n) % n] === 'tunnel')) portal(sectors.at(S[i].s), S[i], here ? -1 : 1);
  }
}

function buildBarrier(
  g: GeoBuilder,
  a: TrackSample,
  b: TrackSample,
  side: 1 | -1,
  i: number,
  field: TrackField,
  lit: (hex: number) => number,
): void {
  const zone = field.zones[i];
  const [ha, hb] = [a.width / 2, b.width / 2];
  const T = 0.45;
  const H = BARRIER_HEIGHT;
  const panel = Math.floor(i / 3) % 2;
  const [body, trim] =
    zone === 'beach'
      ? [panel ? PAL.white : scaleHex(PAL.pink, 0.95), PAL.white]
      : zone === 'hill'
        ? [panel ? PAL.steel : scaleHex(PAL.steel, 0.85), panel ? PAL.yellow : PAL.ink]
        : zone === 'stage'
          ? [panel ? PAL.indigo : scaleHex(PAL.violet, 0.7), PAL.yellow]
          : [panel ? PAL.indigo : scaleHex(PAL.indigo, 1.35), side > 0 ? PAL.hotPink : PAL.cyan];
  const inward = mul(rightOf(a), -side);
  const at = (c: TrackSample, h: number, out: number, up: number) => onRoad(c, side * (h + out), up);
  const wall = (o0: number, y0: number, o1: number, y1: number, color: number, face: V3) =>
    g.quad(at(a, ha, o0, y0), at(b, hb, o0, y0), at(b, hb, o1, y1), at(a, ha, o1, y1), color, face, true);
  wall(0, 0, 0, H * 0.68, lit(scaleHex(body, 0.9)), inward);
  wall(0, H * 0.68, 0, H, zone === 'tunnel' ? trim : lit(trim), inward);
  wall(0, H, T, H, lit(mixHex(body, PAL.white, 0.35)), UP);
  wall(T, H, T, -0.4, lit(scaleHex(body, 0.55)), mul(inward, -1));
}

function buildVerge(
  g: GeoBuilder,
  a: TrackSample,
  b: TrackSample,
  side: 1 | -1,
  wa: number,
  wb: number,
  i: number,
  field: TrackField,
): void {
  const zone = field.zones[i];
  const band = Math.floor(i / 2) % 2;
  const [top, bank] =
    zone === 'beach'
      ? [band ? PAL.boards : PAL.boardsAlt, PAL.sand]
      : zone === 'hill'
        ? [band ? PAL.grass : scaleHex(PAL.grass, 0.94), PAL.rock]
        : [band ? PAL.plaza : scaleHex(PAL.plaza, 1.12), PAL.indigo];
  const at = (c: TrackSample, out: number, up: number) => onRoad(c, side * (c.width / 2 + 0.4 + out), up);
  g.quad(at(a, 0, -0.05), at(b, 0, -0.05), at(b, wb, -0.15), at(a, wa, -0.15), top, UP);
  // Embankment down into the terrain; drops steeply where the verge had to be pinched.
  const run = (w: number) => (w >= VERGE - 0.01 ? 7 : 0.6);
  const out = add(mul(rightOf(a), side), mul(UP, 0.6));
  g.quad(at(a, wa, -0.15), at(b, wb, -0.15), at(b, wb + run(wb), -8), at(a, wa + run(wa), -8), bank, out);
}

function buildTunnel(g: GeoBuilder, a: TrackSample, b: TrackSample, i: number, glow: ReturnType<typeof tunnelGlow>): void {
  const ring = (c: TrackSample, grow: number): V3[] => {
    const w = c.width / 2 + 0.45 - grow;
    const top = TUNNEL_CEILING - grow;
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
  const bar = (c: TrackSample, x: number) => onRoad(c, x, TUNNEL_CEILING - 0.12);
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
    g.quad(p(s * w, 4.6), p(s * w, 9), p(s * w * 0.6, 9), p(s * w * 0.6, TUNNEL_CEILING), col, face);
  }
  g.quad(p(-w * 0.6, TUNNEL_CEILING), p(w * 0.6, TUNNEL_CEILING), p(w * 0.6, 9), p(-w * 0.6, 9), col, face);
  // Neon outline of the mouth.
  const outline: [number, number][] = [[-w, 0], [-w, 4.6], [-w * 0.6, TUNNEL_CEILING], [w * 0.6, TUNNEL_CEILING], [w, 4.6], [w, 0]];
  outline.slice(1).forEach(([x, y], k) => {
    const [px, py] = outline[k];
    const off = mul(face, 0.25);
    g.tube(add(p(px, py), off), add(p(x, y), off), 0.22, 0.22, 4, k % 2 ? PAL.cyan : PAL.hotPink, true);
  });
}

/** Arrow board on the outside of a tight bend, pointing the way the road goes. */
function chevron(g: GeoBuilder, c: TrackSample, side: 1 | -1): void {
  const back = mul(forwardOf(c), -1);
  const r = rightOf(c);
  const base = onRoad(c, side * (c.width / 2 + 1.1));
  const facing = add(mul(back, 0.8), mul(r, -side * 0.6));
  const along: V3 = [facing[2], 0, -facing[0]];
  // `along` is the viewer's right when looking at the board; the arrow points away from the outside wall.
  const toInside = Math.sign(along[0] * r[0] + along[2] * r[2]) * -side || 1;
  const p = (x: number, y: number, off: number) => add(add(base, mul(along, x * toInside)), add(mul(UP, y), mul(facing, off)));
  g.box(add(base, mul(UP, 0.9)), [2.6, 1.9, 0.15], PAL.ink, { forward: facing, unlit: true });
  for (const x of [-0.75, 0.25]) {
    g.quad(p(x - 0.35, 2.65, 0.1), p(x + 0.1, 2.65, 0.1), p(x + 0.65, 1.85, 0.1), p(x + 0.2, 1.85, 0.1), PAL.yellow, facing, true);
    g.quad(p(x - 0.35, 1.05, 0.1), p(x + 0.1, 1.05, 0.1), p(x + 0.65, 1.85, 0.1), p(x + 0.2, 1.85, 0.1), PAL.yellow, facing, true);
  }
  g.tube(add(base, mul(UP, -0.3)), add(base, mul(UP, 0.9)), 0.1, 0.1, 4, PAL.steel);
}
