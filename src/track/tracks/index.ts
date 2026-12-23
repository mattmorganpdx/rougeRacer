import type { Track, TrackDef, VariantId, VenueDef } from '../types';
import { trackOf, VARIANTS, variantDef, variantsOf } from '../variants';
import { galleriaLoopVenue } from './galleria-loop';
import { laserPeakVenue } from './laser-peak';
import { backlotBoulevardVenue } from './backlot-boulevard';
import { neonBoardwalkVenue } from './neon-boardwalk';

/** Every venue, in order. */
export const venues: readonly VenueDef[] = [
  neonBoardwalkVenue,
  galleriaLoopVenue,
  laserPeakVenue,
  backlotBoulevardVenue,
];

/** Every variant of every venue. Tests validate each one, and the dev tools can use any. */
export const trackDefs: readonly TrackDef[] = venues.flatMap((venue) => variantsOf(venue).flatMap((v) => variantDef(venue, v) ?? []));

/** Throws if there is no such venue or it has no such variant. */
export function venueTrack(venue: string, variant: VariantId = 'standard'): Track {
  const known = venues.find((v) => v.id === venue);
  if (!known) throw new Error(`Unknown venue "${venue}". Known: ${venues.map((v) => v.id).join(', ')}`);
  const track = VARIANTS.includes(variant) ? trackOf(known, variant) : undefined;
  if (!track) throw new Error(`${known.name} has no variant "${variant}". It has: ${variantsOf(known).join(', ')}`);
  return track;
}
