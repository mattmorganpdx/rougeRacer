import type { Track, TrackDef, TrackNode, TrackProjection, TrackSample, Vec3 } from './types';

const SUBDIV = 24;
const TARGET_SPACING = 2;

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

interface RawPoint extends Vec3 {
  width: number;
  bank: number;
  dist: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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

  const samples: TrackSample[] = points.map((p, i) => {
    const prev = points[(i - 1 + count) % count];
    const next = points[(i + 1) % count];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tz = next.z - prev.z;
    const tl = Math.hypot(tx, ty, tz) || 1;
    const hl = Math.hypot(tx, tz) || 1;
    return {
      s: p.dist,
      pos: { x: p.x, y: p.y, z: p.z },
      tangent: { x: tx / tl, y: ty / tl, z: tz / tl },
      right: { x: -tz / hl, y: 0, z: tx / hl },
      width: p.width,
      bank: p.bank,
    };
  });

  const wrap = (s: number) => ((s % length) + length) % length;

  function sampleAt(s: number): TrackSample {
    const u = wrap(s) / spacing;
    const i = Math.floor(u) % count;
    const t = u - Math.floor(u);
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const mix = (p: Vec3, q: Vec3): Vec3 => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t) });
    const unit = (v: Vec3): Vec3 => {
      const l = Math.hypot(v.x, v.y, v.z) || 1;
      return { x: v.x / l, y: v.y / l, z: v.z / l };
    };
    return {
      s: wrap(s),
      pos: mix(a.pos, b.pos),
      tangent: unit(mix(a.tangent, b.tangent)),
      right: unit(mix(a.right, b.right)),
      width: lerp(a.width, b.width, t),
      bank: lerp(a.bank, b.bank, t),
    };
  }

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
    return ((best % count) + count) % count;
  }

  function project(x: number, z: number, hintS?: number): TrackProjection {
    const window = Math.ceil(40 / spacing);
    const i =
      hintS === undefined
        ? nearestIndex(x, z, 0, count - 1)
        : nearestIndex(x, z, Math.round(wrap(hintS) / spacing) - window, Math.round(wrap(hintS) / spacing) + window);
    const a = samples[i];
    const hl = Math.hypot(a.tangent.x, a.tangent.z) || 1;
    const along = ((x - a.pos.x) * a.tangent.x + (z - a.pos.z) * a.tangent.z) / hl;
    const s = wrap(a.s + along);
    const sample = sampleAt(s);
    const lateral = (x - sample.pos.x) * sample.right.x + (z - sample.pos.z) * sample.right.z;
    return { s, lateral, sample };
  }

  return { def, length, samples, sampleSpacing: spacing, sampleAt, project };
}
