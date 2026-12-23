import { findDriver, ROSTER, rivalsOf } from '../race/roster';
import { venues, venueTrack } from '../track/tracks';
import type { VariantId } from '../track/types';
import { variantsOf } from '../track/variants';
import { PROFILES } from './bot';
import { reseeded } from './field-watch';
import { playtest } from './playtest';

/** One race to run, as plain data, so that it can be sent to a worker. */
export interface BalanceJob {
  venue: string;
  variant: VariantId;
  profile: keyof typeof PROFILES;
  driver: string;
  seed: number;
  /** In place of the track's own `RivalRules.lead`. */
  lead?: Record<string, number>;
}

export interface BalanceRace {
  finished: boolean;
  position: number;
  total: number;
  /** Seconds the best rival came in behind the player; negative is ahead. */
  margin: number;
  /** Seconds on the clock at the flag, null without one. */
  spare: number | null;
  /** Of the player. */
  walls: number;
  rivalHits: number;
  rivalLaps: number;
  /** Rivals who stood still for over 3 s. */
  stuck: number;
}

export const DRIVERS = ROSTER.map((d) => ({ id: d.id, car: d.spec.id }));

/** Every track there is a balance to look at. Night drives the same as standard unless it has rules of its own. */
export const STOPS = venues.flatMap((venue) =>
  variantsOf(venue)
    .filter((variant) => variant !== 'night' || venue.night)
    .map((variant) => ({ venue: venue.id, variant })),
);

export const leadsAt = (venue: string, variant: VariantId): Readonly<Record<string, number>> => venueTrack(venue, variant).def.rivals?.lead ?? {};

export function runJob({ venue, variant, profile, driver, seed, lead }: BalanceJob): BalanceRace {
  const track = venueTrack(venue, variant);
  if (lead) track.def.rivals = { ...track.def.rivals, lead };
  const me = findDriver(driver)!;
  const { outcome, position, total, walls, gates, field } = playtest(track, me, { ...PROFILES[profile], seed: seed + 1 }, reseeded(rivalsOf(driver), seed));
  const rivals = field!.racers.slice(1);
  const finished = outcome === 'finish';
  return {
    finished,
    position,
    total,
    margin: Math.min(...rivals.map((r) => r.finishTime ?? Infinity)) - total,
    spare: finished ? gates[gates.length - 1].spare : null,
    walls: walls.length,
    rivalHits: rivals.reduce((sum, r) => sum + r.hits.length, 0),
    rivalLaps: rivals.reduce((sum, r) => sum + r.laps.length, 0),
    stuck: rivals.filter((r) => r.stuck > 3).length,
  };
}
