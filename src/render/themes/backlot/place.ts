import type { TrackSample, ZoneKind } from '../../../track/types';
import type { TrackField } from '../../field';
import { mul, type V3 } from '../../geometry';
import { forwardOf, onRoad, rightOf } from '../../road';

/** Ground that something large stands on. */
export interface Plot {
  x: number;
  z: number;
  r: number;
}

/** A spot beside the road that is in the same place on the ground whichever way the lap is driven. */
export interface Place {
  c: TrackSample;
  /** Index of `c`. */
  i: number;
  /** Which side of the road that is for the traffic: 1 right, -1 left. */
  side: 1 | -1;
  /** Towards the road. */
  inward: V3;
  /** The way the standard layout goes. */
  ahead: V3;
  /** `out` metres from the edge of the road, `up` from its surface. */
  at(out: number, up?: number): V3;
}

/** `fraction` of the way through the zones of this kind, on the `side` that is right (1) or left (-1) in the standard layout. */
export function placeIn(field: TrackField, kind: ZoneKind, fraction: number, side: 1 | -1): Place | null {
  const i = field.landmark(kind, fraction);
  return i === null ? null : placeAt(field, i, side);
}

export function placeAt(field: TrackField, i: number, side: 1 | -1): Place {
  const c = field.track.samples[i];
  const turn = field.track.def.reversed ? -1 : 1;
  const here = (side * turn) as 1 | -1;
  return {
    c,
    i,
    side: here,
    inward: mul(rightOf(c), -here),
    ahead: mul(forwardOf(c), turn),
    at: (out, up = 0) => onRoad(c, here * (c.width / 2 + out), up),
  };
}

/** Metres of road in zones of this kind. */
export const lengthOf = (field: TrackField, kind: ZoneKind): number => field.zones.filter((z) => z === kind).length * field.track.sampleSpacing;

/** Horizontal unit direction from one spot to another. */
export function toward(from: V3, to: { x: number; z: number }): V3 {
  const [dx, dz] = [to.x - from[0], to.z - from[2]];
  const len = Math.hypot(dx, dz) || 1;
  return [dx / len, 0, dz / len];
}

/** From a spot back to where the traffic is `metres` before it, for signs and faces that should meet it. */
export const facingTraffic = (field: TrackField, from: V3, s: number, metres: number): V3 => toward(from, field.track.sampleAt(s - metres).pos);
