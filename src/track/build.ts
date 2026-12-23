import type { Track, TrackDef, TrackNode, TrackProjection, TrackSample, Vec3 } from './types';

const SUBDIV = 24;
const TARGET_SPACING = 2;
/** Metres either side of the hint that `project` searches. */
const HINT_REACH = 40;
const REFINE_STEPS = 6;

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

/** A point of the centreline, `dist` metres along it. */
export interface RawPoint extends Vec3 {
  width: number;
  bank: number;
  dist: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function unit(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

/** Road normal: perpendicular to travel, leaning toward the lowered edge when banked. */
function surfaceUp(t: Vec3, r: Vec3, bank: number): Vec3 {
  const c = Math.cos(bank);
  const s = Math.sin(bank);
  // right × tangent, with right.y = 0
  return {
    x: -r.z * t.y * c + r.x * s,
    y: (r.z * t.x - r.x * t.z) * c,
    z: r.x * t.y * c + r.z * s,
  };
}

export function buildTrack(def: TrackDef): Track {
  const n = def.nodes.length;
  if (n < 4) throw new Error('A track needs at least 4 nodes');
  const node = (i: number): TrackNode => def.nodes[((i % n) + n) % n];

  const raw: RawPoint[] = [];
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [node(i - 1), node(i), node(i + 1), node(i + 2)];
    for (let k = 0; k < SUBDIV; k++) {
      const t = k / SUBDIV;
      const p: RawPoint = {
        x: catmullRom(a.x, b.x, c.x, d.x, t),
        y: catmullRom(a.y, b.y, c.y, d.y, t),
        z: catmullRom(a.z, b.z, c.z, d.z, t),
        width: lerp(b.width ?? def.defaultWidth, c.width ?? def.defaultWidth, t),
        bank: lerp(b.bank ?? 0, c.bank ?? 0, t),
        dist: 0,
      };
      const prev = raw[raw.length - 1];
      if (prev) dist += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      p.dist = dist;
      raw.push(p);
    }
  }
  const first = raw[0];
  const lastRaw = raw[raw.length - 1];
  const length = dist + Math.hypot(first.x - lastRaw.x, first.y - lastRaw.y, first.z - lastRaw.z);
  raw.push({ ...first, dist: length });

  const count = Math.max(8, Math.round(length / TARGET_SPACING));
  const spacing = length / count;
  const points: RawPoint[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = i * spacing;
    while (j < raw.length - 2 && raw[j + 1].dist < s) j++;
    const a = raw[j];
    const b = raw[j + 1];
    const t = b.dist > a.dist ? (s - a.dist) / (b.dist - a.dist) : 0;
    points.push({
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      z: lerp(a.z, b.z, t),
      width: lerp(a.width, b.width, t),
      bank: lerp(a.bank, b.bank, t),
      dist: s,
    });
  }
  return trackThrough(def, points, length);
}

/** The track of this length whose centreline goes through these points, all as far apart. After the last comes the first again. */
export function trackThrough(def: TrackDef, points: readonly RawPoint[], length: number): Track {
  const count = points.length;
  const spacing = length / count;
  const samples: TrackSample[] = points.map((p, i) => {
    const prev = points[(i - 1 + count) % count];
    const next = points[(i + 1) % count];
    const tangent = unit({ x: next.x - prev.x, y: next.y - prev.y, z: next.z - prev.z });
    const right = unit({ x: -tangent.z, y: 0, z: tangent.x });
    return {
      s: p.dist,
      pos: { x: p.x, y: p.y, z: p.z },
      tangent,
      right,
      up: surfaceUp(tangent, right, p.bank),
      width: p.width,
      bank: p.bank,
    };
  });

  const wrap = (s: number) => ((s % length) + length) % length;

  function sampleAt(s: number): TrackSample {
    const at = wrap(s);
    const u = at / spacing;
    const i = Math.floor(u);
    const t = u - i;
    const a = samples[i % count];
    const b = samples[(i + 1) % count];
    const mix = (p: Vec3, q: Vec3): Vec3 => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t) });
    return {
      s: at,
      pos: mix(a.pos, b.pos),
      tangent: unit(mix(a.tangent, b.tangent)),
      right: unit(mix(a.right, b.right)),
      up: unit(mix(a.up, b.up)),
      width: lerp(a.width, b.width, t),
      bank: lerp(a.bank, b.bank, t),
    };
  }

  /** Nearest sample among `from..to`, which may run past either end of the lap. The result is not wrapped. */
  function nearestIndex(x: number, z: number, from: number, to: number): number {
    let best = from;
    let bestD = Infinity;
    for (let k = from; k <= to; k++) {
      const p = samples[((k % count) + count) % count].pos;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  }

  /** Slide from a nearby sample to the `s` whose cross-section passes through (x, z). */
  function refine(x: number, z: number, index: number): TrackProjection {
    let sample = sampleAt(index * spacing);
    for (let k = 0; ; k++) {
      const { pos, right } = sample;
      const dx = x - pos.x;
      const dz = z - pos.z;
      const along = dx * right.z - dz * right.x;
      if (k === REFINE_STEPS || Math.abs(along) < 1e-4) {
        return { s: sample.s, lateral: dx * right.x + dz * right.z, sample };
      }
      sample = sampleAt(sample.s + along);
    }
  }

  function project(x: number, z: number, hintS?: number): TrackProjection {
    if (hintS !== undefined) {
      const reach = Math.min(Math.ceil(HINT_REACH / spacing), Math.floor((count - 1) / 2));
      const centre = Math.round(wrap(hintS) / spacing);
      const i = nearestIndex(x, z, centre - reach, centre + reach);
      if (Math.abs(i - centre) < reach) {
        const p = refine(x, z, i);
        if (Math.abs(p.lateral) < p.sample.width) return p;
      }
      // The hint is stale (respawn, teleport): search the whole lap instead.
    }
    return refine(x, z, nearestIndex(x, z, 0, count - 1));
  }

  return { def, length, samples, sampleSpacing: spacing, sampleAt, project };
}
