import { surfaceY } from '../track/query';
import type { Track, TrackSample, ZoneKind } from '../track/types';
import type { TrackField } from './field';
import { add, mixHex, mul, scaleHex, UP, type GeoBuilder, type SectorBuilder, type V3 } from './geometry';
import { PAL } from './palette';
import type { Steps } from './steps';

export const BARRIER_HEIGHT = 0.95;
export const VERGE = 6;
/** Metres above the road that any roof or gantry has to leave clear: the chase camera keeps below this, everywhere. */
export const HEADROOM = 6.8;
/** Bends tighter than this (1/m) get kerbs. */
const KERB_CURVATURE = 1 / 260;
/** Bends tighter than this get arrow boards on the outside. */
const CHEVRON_CURVATURE = 1 / 90;
export const KERB_WIDTH = 0.9;
const LINE_WIDTH = 0.28;
const LANES = 3;

/** The colours of the road and what lines it. All of it is painted as given, whatever the light, but for the verge. */
export interface RoadLook {
  /** Bands across the road. */
  asphalt: readonly [number, number];
  line: number;
  shoulder: number;
  kerb: readonly [number, number];
  /** Across the road at a checkpoint. */
  gate: number;
  /** Arrow boards on the outside of tight bends. */
  chevron: { board: number; arrow: number; post: number };
  /** `panel` goes 0, 1, 0, 1 along the wall. The trim is the stripe along the top; it is what shows where the road goes. */
  barrier(zone: ZoneKind | null, panel: number, side: 1 | -1): readonly [body: number, trim: number];
  /** The ground beside the road and the slope down from it. `band` goes 0, 1, 0, 1. */
  verge(zone: ZoneKind | null, band: number): readonly [top: number, bank: number];
  /** For zones that are `indoors`. */
  interior?(zone: ZoneKind | null): Interior;
}

/** What is over and around the road under a roof. `i` is an index into `Track.samples`. */
export interface Interior {
  /** A road colour as it looks in there. */
  lit(color: number, i: number): number;
  /** Walls and roof from sample `a`, which is number `i`, to the next. */
  shell(g: GeoBuilder, a: TrackSample, b: TrackSample, i: number): void;
  /** End wall. `dir` is -1 where the road goes in and the wall faces oncoming cars, +1 where it comes out. */
  portal(g: GeoBuilder, c: TrackSample, dir: 1 | -1): void;
}

/** Point on (or `up` metres above) the road surface plane, `lateral` metres right of the centreline. */
export function onRoad(c: TrackSample, lateral: number, up = 0): V3 {
  return [c.pos.x + c.right.x * lateral, surfaceY(c, lateral) + up, c.pos.z + c.right.z * lateral];
}

export const rightOf = (c: TrackSample): V3 => [c.right.x, 0, c.right.z];
/** Horizontal unit direction of travel. */
export const forwardOf = (c: TrackSample): V3 => [c.right.z, 0, -c.right.x];

/** Where the stripe across the road at a checkpoint starts, as an index into the samples; it goes on to the next one. */
export const gateSample = ({ samples: { length } }: Track, f: number): number => Math.round(f * length) % length;

export function* buildRoad(field: TrackField, sectors: SectorBuilder, look: RoadLook): Steps<void> {
  const S = field.track.samples;
  const n = S.length;
  const gates = new Set(field.track.def.checkpoints.map((f) => gateSample(field.track, f)));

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
    if (i % 100 === 0) yield;
    const a = S[i];
    const b = S[(i + 1) % n];
    const g = sectors.at(a.s);
    const indoors = field.indoors[i];
    const interior = indoors ? look.interior?.(field.zones[i]) : undefined;
    const lit = (hex: number) => (interior ? interior.lit(hex, i) : hex);

    /** A strip of road between two laterals given as signed distances in from each half-width. */
    const strip = (from: (half: number) => number, to: (half: number) => number, color: number, up = 0) => {
      const [ha, hb] = [a.width / 2, b.width / 2];
      g.quad(onRoad(a, from(ha), up), onRoad(a, to(ha), up), onRoad(b, to(hb), up), onRoad(b, from(hb), up), lit(color), UP, true);
    };

    const kerbed = Math.abs(field.curvature[i]) > KERB_CURVATURE;
    const kerb = kerbed ? look.kerb[Math.floor(i / 2) % 2] : look.shoulder;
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
      strip((h) => -h + KERB_WIDTH, (h) => h - KERB_WIDTH, look.gate);
    } else {
      strip((h) => -h + KERB_WIDTH, (h) => -inner(h), look.line);
      strip((h) => inner(h), (h) => h - KERB_WIDTH, look.line);
      const asphalt = look.asphalt[Math.floor(i / 5) % 2];
      const dash = i % 6 < 2 ? look.line : asphalt;
      const d = LINE_WIDTH / 2;
      for (let lane = 0; lane < LANES; lane++) {
        const x0 = (h: number) => -inner(h) + (lane / LANES) * 2 * inner(h) + (lane ? d : 0);
        const x1 = (h: number) => -inner(h) + ((lane + 1) / LANES) * 2 * inner(h) - (lane < LANES - 1 ? d : 0);
        strip(x0, x1, asphalt);
        if (lane < LANES - 1) strip(x1, (h) => x1(h) + 2 * d, dash);
      }
    }

    for (const side of [-1, 1] as const) {
      buildBarrier(g, a, b, side, look.barrier(field.zones[i], Math.floor(i / 3) % 2, side), lit);
      if (!indoors) {
        const w = verge[side === 1 ? 1 : 0];
        buildVerge(g, a, b, side, w[i], w[(i + 1) % n], look.verge(field.zones[i], Math.floor(i / 2) % 2));
      }
    }
    interior?.shell(g, a, b, i);

    const k = field.curvature[i];
    if (!indoors && Math.abs(k) > CHEVRON_CURVATURE && i % 7 === 0) chevron(g, a, k > 0 ? -1 : 1, look.chevron);
  }

  for (let i = 0; i < n; i++) {
    const before = (i - 1 + n) % n;
    if (field.indoors[i] === field.indoors[before]) continue;
    const entering = field.indoors[i];
    look.interior?.(field.zones[entering ? i : before]).portal(sectors.at(S[i].s), S[i], entering ? -1 : 1);
  }
}

function buildBarrier(
  g: GeoBuilder,
  a: TrackSample,
  b: TrackSample,
  side: 1 | -1,
  [body, trim]: readonly [number, number],
  lit: (hex: number) => number,
): void {
  const [ha, hb] = [a.width / 2, b.width / 2];
  const T = 0.45;
  const H = BARRIER_HEIGHT;
  const inward = mul(rightOf(a), -side);
  const at = (c: TrackSample, h: number, out: number, up: number) => onRoad(c, side * (h + out), up);
  const wall = (o0: number, y0: number, o1: number, y1: number, color: number, face: V3) =>
    g.quad(at(a, ha, o0, y0), at(b, hb, o0, y0), at(b, hb, o1, y1), at(a, ha, o1, y1), color, face, true);
  wall(0, 0, 0, H * 0.68, lit(scaleHex(body, 0.9)), inward);
  wall(0, H * 0.68, 0, H, trim, inward);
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
  [top, bank]: readonly [number, number],
): void {
  const at = (c: TrackSample, out: number, up: number) => onRoad(c, side * (c.width / 2 + 0.4 + out), up);
  g.quad(at(a, 0, -0.05), at(b, 0, -0.05), at(b, wb, -0.15), at(a, wa, -0.15), top, UP);
  // Embankment down into the terrain; drops steeply where the verge had to be pinched.
  const run = (w: number) => (w >= VERGE - 0.01 ? 7 : 0.6);
  const out = add(mul(rightOf(a), side), mul(UP, 0.6));
  g.quad(at(a, wa, -0.15), at(b, wb, -0.15), at(b, wb + run(wb), -8), at(a, wa + run(wa), -8), bank, out);
}

/** Arrow board on the outside of a tight bend, pointing the way the road goes. */
function chevron(g: GeoBuilder, c: TrackSample, side: 1 | -1, { board, arrow, post }: RoadLook['chevron']): void {
  const back = mul(forwardOf(c), -1);
  const r = rightOf(c);
  const base = onRoad(c, side * (c.width / 2 + 1.1));
  const facing = add(mul(back, 0.8), mul(r, -side * 0.6));
  const along: V3 = [facing[2], 0, -facing[0]];
  // `along` is the viewer's right when looking at the board; the arrow points away from the outside wall.
  const toInside = Math.sign(along[0] * r[0] + along[2] * r[2]) * -side || 1;
  const p = (x: number, y: number, off: number) => add(add(base, mul(along, x * toInside)), add(mul(UP, y), mul(facing, off)));
  g.box(add(base, mul(UP, 0.9)), [2.6, 1.9, 0.15], board, { forward: facing, unlit: true });
  for (const x of [-0.75, 0.25]) {
    g.quad(p(x - 0.35, 2.65, 0.1), p(x + 0.1, 2.65, 0.1), p(x + 0.65, 1.85, 0.1), p(x + 0.2, 1.85, 0.1), arrow, facing, true);
    g.quad(p(x - 0.35, 1.05, 0.1), p(x + 0.1, 1.05, 0.1), p(x + 0.65, 1.85, 0.1), p(x + 0.2, 1.85, 0.1), arrow, facing, true);
  }
  g.tube(add(base, mul(UP, -0.3)), add(base, mul(UP, 0.9)), 0.1, 0.1, 4, post);
}
