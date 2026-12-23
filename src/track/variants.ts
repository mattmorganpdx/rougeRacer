import { buildTrack } from './build';
import type { Track, TrackDef, TrackNode, TrackZone, VariantId, VenueDef } from './types';

/** In the order to offer them. */
export const VARIANTS: readonly VariantId[] = ['standard', 'reverse', 'night', 'extended'];

/** The standard layout's id is the venue's own. */
export const trackId = (venue: string, variant: VariantId): string => (variant === 'standard' ? venue : `${venue}:${variant}`);

export const variantsOf = (venue: VenueDef): VariantId[] => VARIANTS.filter((v) => v !== 'extended' || venue.extended);

/** The same road driven the other way, from the same start line. Everything stays where it is on the ground. */
export function reversed(def: TrackDef): TrackDef {
  const [start, ...rest] = def.nodes;
  const turned = (node: TrackNode): TrackNode => (node.bank === undefined ? node : { ...node, bank: 0 - node.bank });
  return {
    ...def,
    reversed: !def.reversed,
    nodes: [start, ...rest.reverse()].map(turned),
    checkpoints: def.checkpoints.map((f) => 1 - f).reverse(),
    zones: def.zones?.map(turnZone).reverse(),
  };
}

function turnZone(zone: TrackZone): TrackZone {
  const from = 1 - zone.to;
  const lap = Math.floor(from);
  return { ...zone, from: from - lap, to: 1 - zone.from - lap };
}

/** Undefined for a variant the venue does not have. */
export function variantDef(venue: VenueDef, variant: VariantId): TrackDef | undefined {
  const { standard, extended } = venue;
  const id = trackId(venue.id, variant);
  switch (variant) {
    case 'standard':
      return standard;
    case 'reverse':
      return { ...reversed(standard), ...venue.reverse, id };
    case 'night':
      return { ...standard, ...venue.night, id, night: true };
    case 'extended':
      return extended && { ...extended, id };
  }
}

const tracks = new WeakMap<VenueDef, Map<VariantId, Track>>();

/** Always the same object for the same venue and variant. Undefined for a variant the venue does not have. */
export function trackOf(venue: VenueDef, variant: VariantId): Track | undefined {
  const known = tracks.get(venue) ?? new Map<VariantId, Track>();
  tracks.set(venue, known);
  const def = known.has(variant) ? undefined : variantDef(venue, variant);
  if (def) known.set(variant, buildTrack(def));
  return known.get(variant);
}

/** The same road for another number of laps, with records of its own; the same object for the number it has. */
export const withLaps = (track: Track, laps = track.def.laps): Track =>
  laps === track.def.laps ? track : { ...track, def: { ...track.def, id: `${track.def.id}:x${laps}`, laps } };

/** The same road to another song; the same object for its own. */
export const withSong = (track: Track, song = track.def.song): Track => (song === track.def.song ? track : { ...track, def: { ...track.def, song } });

/** The same road with this many seconds more on the clock at the start and at every checkpoint; the same object for none. Its records are the same too. */
export const withClock = (track: Track, more = 0): Track =>
  more === 0 ? track : { ...track, def: { ...track.def, startTime: track.def.startTime + more, checkpointBonus: track.def.checkpointBonus + more } };
