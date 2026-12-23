import type { TourMarks } from '../race/tour-log';
import type { VariantId, VenueDef } from '../track/types';
import { trackId, VARIANTS, variantsOf } from '../track/variants';

/** The most the player has done somewhere; null until they have finished a race there. */
export type Mark = 'win' | 'finish' | null;

export function markOf(tour: TourMarks, venue: string, variant: VariantId): Mark {
  const done = tour[trackId(venue, variant)] ?? [];
  return done.includes('win') ? 'win' : done.includes('finish') ? 'finish' : null;
}

export interface Ticket {
  variant: VariantId;
  /** Whether the venue has it. */
  onSale: boolean;
  mark: Mark;
}

/** A ticket for every variant there is, so that they are in the same place at every venue. */
export function ticketsFor(venue: VenueDef, tour: TourMarks): Ticket[] {
  const has = variantsOf(venue);
  return VARIANTS.map((variant) => ({ variant, onSale: has.includes(variant), mark: markOf(tour, venue.id, variant) }));
}

/** Over every variant of every venue. */
export function tally(venues: readonly VenueDef[], tour: TourMarks): { finished: number; won: number; of: number } {
  const marks = venues.flatMap((venue) => variantsOf(venue).map((v) => markOf(tour, venue.id, v)));
  return { finished: marks.filter(Boolean).length, won: marks.filter((m) => m === 'win').length, of: marks.length };
}

/** Lettering size for a venue on its poster, in em, by its longest word: they go one below the other. */
export const posterSize = (name: string): number => Math.min(3.3, 25 / Math.max(...name.split(' ').map((word) => word.length)));
