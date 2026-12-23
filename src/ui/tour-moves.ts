import type { DriverDef } from '../race/roster';
import { type BandStanding, bandStandings, type DriverStanding, standings, stopsOf, type TourState, type TourView } from '../race/tour';

type Tour = Pick<TourView, 'def' | 'state' | 'standings' | 'bands'>;

/** The standings before the last race, with what the bonus stages until then were worth; null if there has been none. */
export function standingsBefore({ def, state }: Pick<TourView, 'def' | 'state'>, roster: readonly DriverDef[]): DriverStanding[] | null {
  if (state.results.length === 0) return null;
  const results = state.results.slice(0, -1);
  const played = stopsOf(def).slice(0, results.length).filter((s) => s.bonus).length;
  const then: TourState = { ...state, results, bonuses: state.bonuses.slice(0, played), cut: false };
  return standings(def, then, roster);
}

/** Whether there was a table to go up or down in: before the first race everybody was level. */
export const hasMoved = ({ state }: Pick<TourView, 'state'>): boolean => state.results.length > 1;

/** Places gained in the last race, by driver id: negative for lost, null for somebody who was not on the tour yet. Empty until there has been a second. */
export function movesOf(tour: Tour, roster: readonly DriverDef[]): ReadonlyMap<string, number | null> {
  const before = standingsBefore(tour, roster);
  if (!before || !hasMoved(tour)) return new Map();
  const was = new Map(before.map((d) => [d.id, d.position]));
  return new Map(tour.standings.map((d) => [d.id, was.has(d.id) ? was.get(d.id)! - d.position : null]));
}

interface Place {
  points: number;
  /** 1-based. */
  position: number;
}

/** One line of a table that is about to change. */
export interface TallyRow<Key extends string = string> {
  key: Key;
  from: Place;
  to: Place;
}

/** Seconds into the tally at which the points start and stop counting, and the rows start and stop moving. */
const COUNT = { from: 0.7, to: 1.7 };
const MOVE = { from: 2.1, to: 2.9 };
/** From here on it is the table as it stands. */
export const TALLY_END = MOVE.to;

function tally<Key extends string>(after: readonly ({ key: Key } & Place)[], before: readonly ({ key: Key } & Place)[]): TallyRow<Key>[] {
  let last = before.length;
  return after.map(({ key, points, position }) => {
    const { points: had, position: was } = before.find((b) => b.key === key) ?? { points: 0, position: ++last };
    return { key, from: { points: had, position: was }, to: { points, position } };
  });
}

const byDriver = (d: DriverStanding) => ({ key: d.id, points: d.points, position: d.position });
const byBand = (b: BandStanding) => ({ key: b.band, points: b.points, position: b.position });

/** How the last race changed the tables, in the order they are in now. */
export function tallyOf(tour: Tour, roster: readonly DriverDef[]): { drivers: TallyRow[]; bands: TallyRow<DriverDef['band']>[] } {
  const before = standingsBefore(tour, roster) ?? [];
  return { drivers: tally(tour.standings.map(byDriver), before.map(byDriver)), bands: tally(tour.bands.map(byBand), bandStandings(before).map(byBand)) };
}

const through = (t: number, { from, to }: { from: number; to: number }): number => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smooth = (x: number): number => x * x * (3 - 2 * x);

/** Where a row is `t` seconds in: `position` is where to draw it, which is between two places while it moves. */
export function tallyFrame({ from, to }: TallyRow, t: number): Place {
  const moved = smooth(through(t, MOVE));
  return {
    points: Math.round(from.points + (to.points - from.points) * through(t, COUNT)),
    position: from.position + (to.position - from.position) * moved,
  };
}
