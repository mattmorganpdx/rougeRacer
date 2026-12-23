import type { Track, VariantId, VenueDef } from '../track/types';
import { trackId, trackOf, variantsOf } from '../track/variants';
import type { KeyValueStore } from './records';

const KEY = 'rouge-racer:venue';

/** The venue `step` stops along the tour, wrapping round, in the same variant if it has it. */
export function nextVenue(venues: readonly VenueDef[], { venue, variant }: { venue: VenueDef; variant: VariantId }, step: number): [id: string, variant: VariantId] {
  const to = venues[(venues.indexOf(venue) + step + venues.length) % venues.length];
  return [to.id, variantsOf(to).includes(variant) ? variant : 'standard'];
}

/** Where the race is, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class VenuePick {
  venue: VenueDef;
  variant: VariantId = 'standard';

  /** Whatever is in the store, if it is still on the tour; otherwise `fallback`, which has to be, or the first stop. Both are track ids. */
  constructor(
    private venues: readonly VenueDef[],
    fallback?: string,
    private store: KeyValueStore | null = null,
  ) {
    this.venue = venues[0];
    if (fallback !== undefined && !this.find(fallback)) throw new Error(`No track "${fallback}" on the tour`);
    Object.assign(this, this.find(this.saved()) ?? this.find(fallback));
  }

  get track(): Track {
    return trackOf(this.venue, this.variant)!;
  }

  /** Returns true, and saves, if this changes the pick. */
  choose(venue: string, variant: VariantId): boolean {
    const id = trackId(venue, variant);
    const found = this.find(id);
    if (!found || (found.venue === this.venue && found.variant === this.variant)) return false;
    Object.assign(this, found);
    try {
      this.store?.setItem(KEY, id);
    } catch {
      // Quota or privacy mode: the pick still stands for this session.
    }
    return true;
  }

  private find(id: string | null | undefined): { venue: VenueDef; variant: VariantId } | undefined {
    for (const venue of this.venues) {
      const variant = variantsOf(venue).find((v) => trackId(venue.id, v) === id);
      if (variant) return { venue, variant };
    }
    return undefined;
  }

  private saved(): string | null {
    try {
      return this.store?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  }
}
