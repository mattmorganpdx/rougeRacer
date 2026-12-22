import type { Track, TrackSample } from './types';

export interface TrackStats {
  length: number;
  /** Tightest centreline radius and where it is. */
  minRadius: number;
  minRadiusS: number;
  minY: number;
  maxY: number;
  /** Steepest slope either way, rise over run. */
  maxGrade: number;
  minWidth: number;
  maxWidth: number;
}

export interface Corner {
  from: number;
  to: number;
  /** Total heading change in radians, positive for right-handers. */
  turn: number;
  minRadius: number;
}

/** Signed centreline curvature in 1/m at a sample index, positive for right-handers. */
export function curvatureAt(track: Track, index: number): number {
  const n = track.samples.length;
  const a = track.samples[(index - 1 + n) % n].right;
  const b = track.samples[(index + 1) % n].right;
  return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (2 * track.sampleSpacing);
}

export function trackStats(track: Track): TrackStats {
  const stats: TrackStats = {
    length: track.length,
    minRadius: Infinity,
    minRadiusS: 0,
    minY: Infinity,
    maxY: -Infinity,
    maxGrade: 0,
    minWidth: Infinity,
    maxWidth: 0,
  };
  track.samples.forEach((c, i) => {
    const radius = 1 / Math.abs(curvatureAt(track, i));
    if (radius < stats.minRadius) {
      stats.minRadius = radius;
      stats.minRadiusS = c.s;
    }
    stats.minY = Math.min(stats.minY, c.pos.y);
    stats.maxY = Math.max(stats.maxY, c.pos.y);
    stats.maxGrade = Math.max(stats.maxGrade, Math.abs(c.tangent.y) / Math.hypot(c.tangent.x, c.tangent.z));
    stats.minWidth = Math.min(stats.minWidth, c.width);
    stats.maxWidth = Math.max(stats.maxWidth, c.width);
  });
  return stats;
}

/** Spline ripple where a straight meets an arc is not a corner; ignore anything under about 5°. */
const MIN_CORNER_TURN = 0.09;

/** Stretches that keep turning one way tighter than `maxRadius`, in lap order. */
export function findCorners(track: Track, maxRadius = 300): Corner[] {
  const corners: Corner[] = [];
  let open: Corner | null = null;
  track.samples.forEach((c, i) => {
    const k = curvatureAt(track, i);
    if (open && (Math.abs(k) < 1 / maxRadius || Math.sign(k) !== Math.sign(open.turn))) open = null;
    if (Math.abs(k) < 1 / maxRadius) return;
    if (!open) corners.push((open = { from: c.s, to: c.s, turn: 0, minRadius: Infinity }));
    open.to = c.s;
    open.turn += k * track.sampleSpacing;
    open.minRadius = Math.min(open.minRadius, 1 / Math.abs(k));
  });
  return corners.filter((c) => Math.abs(c.turn) > MIN_CORNER_TURN);
}

/** Clear ground required between the edges of two separate stretches of road, in metres. */
const MIN_GAP = 2;

/** Problems that would break driving or rendering, as readable messages. Empty means the track is sound. */
export function validateTrack(track: Track): string[] {
  const { def, samples, length } = track;
  const problems: string[] = [];

  const tight = worst(samples, (c, i) => {
    const inside = 1 / Math.abs(curvatureAt(track, i)) - c.width / 2;
    return c.width / 2 - inside;
  });
  if (tight.excess > 0) {
    problems.push(`Corner at s=${tight.at.s.toFixed(0)} is too tight: inside radius is under half the road width`);
  }

  // Roads may not cross even at different heights: projection is horizontal, so a bridge would be ambiguous.
  let overlap: { a: TrackSample; b: TrackSample; excess: number } | null = null;
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      const a = samples[i];
      const b = samples[j];
      const along = Math.min(b.s - a.s, length - (b.s - a.s));
      if (along < a.width + b.width) continue;
      const excess = (a.width + b.width) / 2 + MIN_GAP - Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      if (excess > (overlap?.excess ?? 0)) overlap = { a, b, excess };
    }
  }
  if (overlap) {
    problems.push(`Road overlaps itself between s=${overlap.a.s.toFixed(0)} and s=${overlap.b.s.toFixed(0)}`);
  }

  const marks = [0, ...def.checkpoints, 1];
  if (marks.some((m, i) => i > 0 && !(m > marks[i - 1]))) {
    problems.push('Checkpoints must be ascending fractions strictly between 0 and 1');
  }

  const zones = def.zones ?? [];
  for (const z of zones) {
    if (!(z.from >= 0 && z.from < 1 && z.to > z.from && z.to - z.from <= 1)) {
      problems.push(`Zone ${z.kind} has a bad range ${z.from}..${z.to}`);
    }
  }
  const covers = (z: { from: number; to: number }, u: number) => (u >= z.from && u < z.to) || u + 1 < z.to;
  zones.forEach((a, i) => {
    zones.forEach((b, j) => {
      if (i !== j && covers(a, b.from)) problems.push(`Zone ${b.kind} starts inside zone ${a.kind}`);
    });
  });

  return problems;
}

function worst(samples: readonly TrackSample[], excessOf: (c: TrackSample, i: number) => number) {
  let at = samples[0];
  let excess = -Infinity;
  samples.forEach((c, i) => {
    const e = excessOf(c, i);
    if (e > excess) {
      excess = e;
      at = c;
    }
  });
  return { at, excess };
}
