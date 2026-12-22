import type { Track, TrackSample, TrackZone } from './types';

/** The scenery zone at arc-length `s` (any real number), or undefined on plain road. */
export function zoneAt(track: Pick<Track, 'def' | 'length'>, s: number): TrackZone | undefined {
  const laps = s / track.length;
  const u = laps - Math.floor(laps);
  return track.def.zones?.find((z) => (u >= z.from && u < z.to) || u + 1 < z.to);
}

/** World height of the banked road surface `lateral` metres right of the centreline. */
export function surfaceY(sample: TrackSample, lateral: number): number {
  const { pos, right, up } = sample;
  return pos.y - (lateral * (up.x * right.x + up.z * right.z)) / up.y;
}
