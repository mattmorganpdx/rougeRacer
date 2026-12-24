import { GhostBook } from '../race/ghost/book';
import { fromCode, toCode } from '../race/ghost/ghost';
import { type StaffGhosts, type Tier, TIERS, withNights } from '../race/ghost/staff';
import * as boardwalk from '../race/ghost/staff/neon-boardwalk';
import * as galleria from '../race/ghost/staff/galleria-loop';
import * as peak from '../race/ghost/staff/laser-peak';
import * as backlot from '../race/ghost/staff/backlot-boulevard';
import { ROSTER } from '../race/roster';
import { featFor } from '../race/unlocks';
import { trackDefs, venues } from '../track/tracks';
import type { VariantId } from '../track/types';
import { trackId, variantsOf } from '../track/variants';
import { type BotProfile, PROFILES } from './bot';
import { memoryStore, tapedGame } from './taped';

export const STAFF: Readonly<Record<string, StaffGhosts>> = {
  'neon-boardwalk': withNights('neon-boardwalk', boardwalk.GHOSTS),
  'galleria-loop': withNights('galleria-loop', galleria.GHOSTS),
  'laser-peak': withNights('laser-peak', peak.GHOSTS),
  'backlot-boulevard': withNights('backlot-boulevard', backlot.GHOSTS),
};

export { TIERS };
export const PLACES = venues.flatMap((venue) => variantsOf(venue).map((variant) => ({ venue: venue.id, variant })));
export const TRACKS = trackDefs.map((d) => d.id);
/** Whoever is there from the start: a ghost of somebody still locked would give them away. */
export const OPEN = ROSTER.filter((d) => featFor('driver', d.id) === null).map((d) => d.id);
export const EVERYBODY = ROSTER.map((d) => d.id);

/** Who drove them there. */
export const driverOf = ({ venue, variant }: { venue: string; variant: VariantId }): string => fromCode(STAFF[venue][trackId(venue, variant)][0])!.driver;

/** One of theirs as it is, the `i`th of `TIERS`. */
export function staffOf({ venue, variant }: { venue: string; variant: VariantId }, i: number): { steps: number; code: string } {
  const code = STAFF[venue][trackId(venue, variant)][i];
  return { steps: fromCode(code)!.steps, code };
}

/** One race of Time Attack to run, as plain data for a worker. */
export interface StaffJob {
  venue: string;
  variant: VariantId;
  driver: string;
  seed: number;
  /** Of `PROFILES`, and what is different about this one. */
  profile: keyof typeof PROFILES;
  twist?: Partial<BotProfile>;
  /** Brings back the whole run and not only the time. */
  code?: boolean;
  /** Which of the staff's ghosts to race against. */
  against?: Tier;
}

export interface StaffRace {
  /** Steps; null for one that was not finished. */
  steps: number | null;
  code?: string;
  /** Seconds behind the ghost at the flag; and at every gate on the way. */
  behind?: number;
  splits?: number[];
}

export function runStaff({ venue, variant, driver, seed, profile, twist, code, against }: StaffJob): StaffRace {
  const store = memoryStore();
  if (against === 'ace') store.setItem('rouge-racer:staff', JSON.stringify(TRACKS));
  const { game, desk, race, heard } = tapedGame({ venue, variant, driver, mode: 'timeAttack', staff: STAFF, store });
  desk.choose(against ?? 'none');
  const splits = heard('split');
  const result = race({ ...PROFILES[profile], ...twist, seed: seed + 1 });
  if (result.outcome !== 'finish') return { steps: null };
  const book = new GhostBook(store);
  const best = book.entries.find((e) => e.bestRace)!;
  const outcome = game.lastGhost;
  return { steps: best.race, ...(code && { code: toCode(book.open(best.id)!) }), ...(outcome && { behind: outcome.seconds, splits: splits.map((s) => s.seconds) }) };
}
