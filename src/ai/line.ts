import type { Track, TrackSample } from '../track/types';

/** A path round the lap: one entry per track sample. */
export interface RacingLine {
  /** Metres right of the centreline. */
  lateral: readonly number[];
  /** Metres moved right per metre of centreline. */
  slope: readonly number[];
  /** Signed, 1/m, positive for right-handers. */
  curvature: readonly number[];
  /** Metres along the path from this sample to the next. */
  step: readonly number[];
}

/** Sample strides, coarse to fine: long sweeps settle on the coarse passes, corners on the fine ones. */
const STRIDES = [16, 8, 4, 2, 1];
const SWEEPS = 60;

/** By the road itself, which a stop of the tour shares with the venue it is at. */
const lines = new WeakMap<readonly TrackSample[], Map<number, readonly number[]>>();

/** The offset from the centreline, per sample, of the smoothest path that stays `clearance` metres from both walls. */
function smoothestPath(track: Track, clearance: number): readonly number[] {
  const { samples } = track;
  const n = samples.length;
  const lateral = new Array<number>(n).fill(0);
  const x = samples.map((c) => c.pos.x);
  const z = samples.map((c) => c.pos.z);
  for (const stride of STRIDES) {
    const count = Math.floor(n / stride);
    /** The k-th knot of this pass; the last gap of a lap is a little longer when the stride does not divide it. */
    const knot = (k: number) => (((k % count) + count) % count) * stride;
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
      for (let k = 0; k < count; k++) {
        const i = k * stride;
        const a = (k < 2 ? k - 2 + count : k - 2) * stride;
        const b = (k < 1 ? count - 1 : k - 1) * stride;
        const c = (k + 1 < count ? k + 1 : k + 1 - count) * stride;
        const d = (k + 2 < count ? k + 2 : k + 2 - count) * stride;
        const { pos, right, width } = samples[i];
        // The spot that leaves the least bending energy in the path, its four neighbours being where they are.
        const wantX = (4 * (x[b] + x[c]) - x[a] - x[d]) / 6;
        const wantZ = (4 * (z[b] + z[c]) - z[a] - z[d]) / 6;
        const room = Math.max(0, width / 2 - clearance);
        const to = Math.min(room, Math.max(-room, (wantX - pos.x) * right.x + (wantZ - pos.z) * right.z));
        lateral[i] = to;
        x[i] = pos.x + right.x * to;
        z[i] = pos.z + right.z * to;
      }
    }
    for (let k = 0; k < count && stride > 1; k++) {
      const from = knot(k);
      const gap = k === count - 1 ? n - from : stride;
      for (let j = 1; j < gap; j++) {
        const i = from + j;
        const { pos, right } = samples[i];
        lateral[i] = lateral[from] + ((lateral[knot(k + 1)] - lateral[from]) * j) / gap;
        x[i] = pos.x + right.x * lateral[i];
        z[i] = pos.z + right.z * lateral[i];
      }
    }
  }
  return lateral;
}

/**
 * The racing line: wide into a corner, in to the apex, wide out. `use` is how much of the road it takes, from 0, the
 * centreline, to 1, everything but `clearance` metres either side.
 */
export function racingLine(track: Track, clearance: number, use = 1): RacingLine {
  const known = lines.get(track.samples) ?? new Map<number, readonly number[]>();
  lines.set(track.samples, known);
  const full = known.get(clearance) ?? smoothestPath(track, clearance);
  known.set(clearance, full);

  const { samples, sampleSpacing } = track;
  const n = samples.length;
  const lateral = full.map((l) => l * use);
  const x = samples.map((c, i) => c.pos.x + c.right.x * lateral[i]);
  const z = samples.map((c, i) => c.pos.z + c.right.z * lateral[i]);
  const step = x.map((_, i) => Math.hypot(x[(i + 1) % n] - x[i], z[(i + 1) % n] - z[i]));
  const bend = x.map((_, i) => {
    const [p, q] = [(i - 1 + n) % n, (i + 1) % n];
    const [ax, az, bx, bz] = [x[i] - x[p], z[i] - z[p], x[q] - x[i], z[q] - z[i]];
    // Heading falls as the path turns right.
    return Math.atan2(az * bx - ax * bz, ax * bx + az * bz) / -((step[p] + step[i]) / 2);
  });
  return {
    lateral,
    slope: lateral.map((_, i) => (lateral[(i + 1) % n] - lateral[(i - 1 + n) % n]) / (2 * sampleSpacing)),
    curvature: bend.map((_, i) => (bend[(i - 1 + n) % n] + bend[i] + bend[(i + 1) % n]) / 3),
    step,
  };
}
