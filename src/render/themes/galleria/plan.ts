import type { TrackField } from '../../field';
import type { GeoBuilder, SectorBuilder, V3 } from '../../geometry';
import type { SignBuilder } from '../../signs';
import type { Hour } from './palette';

/**
 * The buildings by the map the track is drawn on (`track/tracks/galleria-loop.ts`): metres east and north of the start
 * line. They stand where they stand whichever way the road is driven, and on both routes.
 */
export const BLOCK = { west: -78, east: 190, south: 62, north: 240, roof: 15 } as const;
/** The round hall in the middle of the mall, with the fountain in the middle of that. */
export const HALL = { east: -10, north: 134, radius: 53, eaves: 17 } as const;
/** The top level of the multi-storey, between its two drums. */
export const DECK = { west: -164, east: 52, south: 302, north: 366 } as const;
export const DRUMS = { up: [71, 317], down: [-183, 317] } as const;
export const LOT = { west: 110, east: 740, south: -150, north: 215 } as const;
export const GOLF = { east: 607, north: 26, radius: 47 } as const;

/** What everything here is built with. */
export interface Site {
  field: TrackField;
  sectors: SectorBuilder;
  signs: SignBuilder;
  hour: Hour;
  /** Height of the roads on the flat. */
  street: number;
}

/** How far the ground lies below the road. */
export const SUNK = 0.22;

export const spot = ({ street }: Site, east: number, north: number, up = 0 - SUNK): V3 => [0 - east, street + up, north];

/** The part of the scenery a thing belongs to: that of the nearest road. */
export const near = ({ field, sectors }: Site, p: V3, extra = false): GeoBuilder => {
  const { s } = field.track.project(p[0], p[2]);
  return extra ? sectors.extra(s) : sectors.at(s);
};

/** 0..1, always the same for the same two whole numbers. */
export function pick(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export const oneOf = <T>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];
