import { zoneAt } from '../track/query';
import type { Track, TrackSample, ZoneKind } from '../track/types';

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1)));
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number): number {
  const h = (i: number, j: number) => {
    const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [smoothstep(0, 1, x - i), smoothstep(0, 1, z - j)];
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

/** The lie of the land around a track, by the kinds of zone it runs through. A theme with neither is flat and inland. */
export interface Land {
  /** The sea is on the outside of the lap along zones of this kind. */
  coast?: ZoneKind;
  /**
   * Zones of these kinds have ground that goes up from the road, or down if negative: by `rise` metres everywhere and up
   * to `rough` more here and there. It starts some 25 m from the centreline and is all there at 140 m.
   */
  relief?: Readonly<Record<ZoneKind, { rise: number; rough: number }>>;
}

export interface Ground {
  y: number;
  /** 0 inland .. 1 at and beyond the waterline. */
  shore: number;
  /** 0..1, how much of the surrounding road is in zones with `relief`. */
  hill: number;
  /** Metres to the nearest centreline. */
  distance: number;
  zone: ZoneKind | null;
}

/** Terrain vertices this close to a road edge are held below the road so coarse triangles never poke through it. */
const ROAD_CLEARANCE = 20;
const COAST_COLUMN = 25;

/** Everything the scenery needs to know about the land around a track. Pure: no Three.js. */
export class TrackField {
  readonly zones: (ZoneKind | null)[];
  /** Per sample, whether it is under a roof. */
  readonly indoors: boolean[];
  /** Signed curvature per sample, 1/m, positive when the road bends right. */
  readonly curvature: number[];
  /** +1 if the outside of the circuit is on the right of travel, else -1. */
  readonly outerSide: 1 | -1;
  readonly seaLevel: number;
  /** Unit horizontal direction out to sea, or null when there is no sea. */
  readonly seaDir: { x: number; z: number } | null;
  private coast: number[] = [];
  private coastFrom = 0;
  private baseY: number;

  constructor(
    readonly track: Track,
    private land: Land = {},
  ) {
    const S = track.samples;
    const n = S.length;
    this.zones = S.map((c) => zoneAt(track, c.s)?.kind ?? null);
    this.indoors = S.map((c) => zoneAt(track, c.s)?.indoors ?? false);

    const raw = S.map((c, i) => {
      const next = S[(i + 1) % n].tangent;
      return (next.x * c.right.x + next.z * c.right.z) / track.sampleSpacing;
    });
    const W = 5;
    this.curvature = raw.map((_, i) => {
      let sum = 0;
      for (let k = -W; k <= W; k++) sum += raw[(i + k + n) % n];
      return sum / (2 * W + 1);
    });

    const cx = S.reduce((a, c) => a + c.pos.x, 0) / n;
    const cz = S.reduce((a, c) => a + c.pos.z, 0) / n;
    const flux = S.reduce((a, c) => a + c.right.x * (c.pos.x - cx) + c.right.z * (c.pos.z - cz), 0);
    this.outerSide = flux >= 0 ? 1 : -1;

    this.baseY = Math.min(...S.map((c) => c.pos.y)) - 1.5;
    this.seaLevel = this.baseY - 1.8;
    this.seaDir = this.findCoast();
  }

  /**
   * How far through its zone sample `i` is, 0..1, as the standard layout runs: the same spot has the same answer when the
   * track is reversed. Use it, or `landmark`, to place whatever should not move.
   */
  zoneProgress(i: number): number {
    const { s } = this.track.samples[i];
    const zone = zoneAt(this.track, s);
    if (!zone) return 0;
    const u = s / this.track.length;
    const along = ((u < zone.from ? u + 1 : u) - zone.from) / (zone.to - zone.from);
    return this.track.def.reversed ? 1 - along : along;
  }

  /** The sample that is `fraction` of the way through all the road in zones of this kind, as the standard layout runs. */
  landmark(kind: ZoneKind, fraction: number): number | null {
    const inside = this.zones.flatMap((z, i) => (z === kind ? [i] : []));
    if (this.track.def.reversed) inside.reverse();
    return inside[Math.min(inside.length - 1, Math.floor(inside.length * fraction))] ?? null;
  }

  private findCoast(): { x: number; z: number } | null {
    const S = this.track.samples;
    let x = 0;
    let z = 0;
    S.forEach((c, i) => {
      if (this.zones[i] !== this.land.coast) return;
      x += c.right.x * this.outerSide;
      z += c.right.z * this.outerSide;
    });
    const len = Math.hypot(x, z);
    if (len < 1e-3) return null;
    const dir = { x: x / len, z: z / len };
    const along = (c: TrackSample) => c.pos.x * dir.z - c.pos.z * dir.x;
    const us = S.map(along);
    this.coastFrom = Math.min(...us);
    const cols = Math.ceil((Math.max(...us) - this.coastFrom) / COAST_COLUMN) + 1;
    const reach = Array.from({ length: cols }, (_, k) => {
      const u = this.coastFrom + k * COAST_COLUMN;
      let best = -Infinity;
      S.forEach((c, i) => {
        if (Math.abs(us[i] - u) < 70) best = Math.max(best, c.pos.x * dir.x + c.pos.z * dir.z + c.width / 2);
      });
      return best;
    });
    this.coast = reach.map((_, k) => {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, k - 2); j <= Math.min(cols - 1, k + 2); j++) {
        if (reach[j] === -Infinity) continue;
        sum += reach[j];
        count++;
      }
      return Math.max(reach[k], count ? sum / count : -Infinity);
    });
    return dir;
  }

  /** Metres past the waterline; negative inland. -Infinity when there is no sea. */
  seaward(x: number, z: number): number {
    if (!this.seaDir) return -Infinity;
    const u = (x * this.seaDir.z - z * this.seaDir.x - this.coastFrom) / COAST_COLUMN;
    const k = Math.max(0, Math.min(this.coast.length - 1, u));
    const i = Math.min(this.coast.length - 1, Math.floor(k));
    const j = Math.min(this.coast.length - 1, i + 1);
    const line = this.coast[i] + (this.coast[j] - this.coast[i]) * (k - i);
    return x * this.seaDir.x + z * this.seaDir.z - line - 58;
  }

  /** Distance from (x, z) to the nearest road edge anywhere on the lap; negative on the road. */
  clearance(x: number, z: number): number {
    let best = Infinity;
    for (const c of this.track.samples) {
      best = Math.min(best, Math.hypot(c.pos.x - x, c.pos.z - z) - c.width / 2);
    }
    return best;
  }

  /**
   * How far the verge beside sample `i` can extend past the road edge, up to `want` metres,
   * before it folds over itself on the inside of a bend or runs into another part of the lap.
   */
  vergeWidth(i: number, side: 1 | -1, want: number): number {
    const S = this.track.samples;
    const n = S.length;
    const c = S[i];
    const half = c.width / 2;
    const k = this.curvature[i] * side;
    let width = k > 1e-4 ? Math.min(want, Math.max(0, 0.85 / k - half)) : want;
    const x = c.pos.x + c.right.x * side * (half + width);
    const z = c.pos.z + c.right.z * side * (half + width);
    const near = Math.ceil(60 / this.track.sampleSpacing);
    for (let j = near; j <= n - near; j++) {
      const o = S[(i + j) % n];
      const gap = Math.hypot(o.pos.x - x, o.pos.z - z) - o.width / 2 - 1;
      if (gap < 0) width = Math.max(0, width + gap);
    }
    return width;
  }

  ground(x: number, z: number): Ground {
    const S = this.track.samples;
    let bestD = Infinity;
    let best = 0;
    let ceiling = Infinity;
    let wSum = 0;
    let ySum = 0;
    let hSum = 0;
    let rise = 0;
    let rough = 0;
    for (let i = 0; i < S.length; i += 3) {
      const c = S[i];
      const d2 = (c.pos.x - x) ** 2 + (c.pos.z - z) ** 2;
      const w = 1 / (d2 + 300) ** 2;
      wSum += w;
      ySum += w * c.pos.y;
      const relief = this.land.relief?.[this.zones[i] ?? ''];
      if (relief) {
        hSum += w;
        rise += w * relief.rise;
        rough += w * relief.rough;
      }
      if (d2 < bestD) {
        bestD = d2;
        best = i;
      }
      const reach = c.width / 2 + ROAD_CLEARANCE;
      if (d2 < reach * reach) {
        ceiling = Math.min(ceiling, c.pos.y - Math.abs(Math.tan(c.bank)) * (c.width / 2) - 0.9);
      }
    }
    const distance = Math.sqrt(bestD);
    const half = S[best].width / 2;
    const hill = hSum / wSum;
    const away = smoothstep(half + 90, half + 420, distance);
    let y = (ySum / wSum) * (1 - away) + this.baseY * away - 1;
    y += ((rise + rough * valueNoise(x / 95 + 7, z / 95 + 3)) / wSum) * smoothstep(half + 16, half + 130, distance);
    const sea = this.seaward(x, z);
    const shore = smoothstep(-46, 14, sea);
    y = y * (1 - shore) + (this.seaLevel - 4) * shore;
    return { y: Math.min(y, ceiling), shore, hill, distance, zone: this.zones[best] };
  }
}
