import type { TrackSample, ZoneKind } from '../../../track/types';
import type { TrackField } from '../../field';
import { add, mul, type V3 } from '../../geometry';
import { onRoad, rightOf } from '../../road';

export interface Spot {
  /** On the ground. */
  base: V3;
  /** Unit horizontal direction from there to the road. */
  toRoad: V3;
  /** The road beside it. */
  c: TrackSample;
}

/**
 * Off to one side of the road, `fraction` of the way through a kind of zone: the first place from `near` to `far` metres
 * past the edge that is `gap` metres clear of all of the lap. `side` is +1 for the right as the standard layout runs, so
 * that a landmark stays put when the track is reversed.
 */
export function beside(field: TrackField, kind: ZoneKind, fraction: number, side: 1 | -1, near: number, far: number, gap: number): Spot | null {
  const at = field.landmark(kind, fraction);
  if (at === null) return null;
  const c = field.track.samples[at];
  const way = field.track.def.reversed ? -side : side;
  for (let out = near; out <= far; out += 3) {
    const p = onRoad(c, way * (c.width / 2 + out));
    if (field.clearance(p[0], p[2]) < gap) continue;
    return { base: [p[0], field.ground(p[0], p[2]).y, p[2]], toRoad: mul(rightOf(c), -way), c };
  }
  return null;
}

/** Horizontal unit direction from one point to another. */
export function toward(from: V3, to: V3): V3 {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const len = Math.hypot(dx, dz) || 1;
  return [dx / len, 0, dz / len];
}

/** To the right of whoever looks along `forward`. */
export const across = (forward: V3): V3 => [-forward[2], 0, forward[0]];

/** `x` along `right`, `y` up and `z` along `forward` from `base`. */
export const local = (base: V3, forward: V3) => {
  const right = across(forward);
  return (x: number, y: number, z: number): V3 => add(base, add(mul(right, x), add(mul(forward, z), [0, y, 0])));
};
