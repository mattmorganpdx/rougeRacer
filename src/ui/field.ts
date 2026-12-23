import type { Racer, Standing } from '../race/racers';
import type { DriverDef } from '../race/roster';
import { formatGap, formatTime, marksOf, NO_TIME } from './format';

export const BANDS: Record<DriverDef['band'], string> = { lumigrams: 'LUMIGRAMS', misfires: 'MISFIRES', zingers: 'ZINGERS' };

/** `0xrrggbb` → `#rrggbb` */
export const cssColor = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** Who set a record and, if so, that it was in a manual or with help, for display. Blank if nobody has, or it is not known who. */
export function holder(roster: readonly Pick<DriverDef, 'id' | 'name'>[], id: string | null, manual = false, helped = false): string {
  const name = roster.find((d) => d.id === id)?.name.toUpperCase();
  return name === undefined ? '' : `${name}${marksOf({ manual, helped })}`;
}

type Placed = Pick<Racer, 'id' | 'position' | 'isPlayer'>;

export function runningOrder<T extends Placed>(racers: readonly T[]): T[] {
  return [...racers].sort((a, b) => a.position - b.position);
}

export interface TowerRow<T> {
  racer: T;
  /** Row when only the player's neighbours are shown; null for everyone else. */
  near: number | null;
  /** Seconds to the player, for those same neighbours. */
  gap: number | null;
}

/** The tower from first to last. `gap` is asked for the car in front first. */
export function towerRows<T extends Placed>(racers: readonly T[], gap: (ahead: T, behind: T) => number | null): TowerRow<T>[] {
  const order = runningOrder(racers);
  const me = order.findIndex((r) => r.isPlayer);
  return order.map((racer, i) => {
    if (i === me - 1) return { racer, near: 0, gap: gap(racer, order[me]) };
    if (i === me + 1) return { racer, near: me > 0 ? 1 : 0, gap: gap(order[me], racer) };
    return { racer, near: null, gap: null };
  });
}

export interface ClassifiedRow {
  id: string;
  position: number;
  name: string;
  band: DriverDef['band'];
  isPlayer: boolean;
  time: string;
  bestLap: string;
  /** Holds the fastest lap of everyone's. */
  fastest: boolean;
}

/**
 * The classification as a table. The winner gets a time and everyone else a gap: the official one with a finish time,
 * otherwise whole laps or the gap on the road: `onRoad` gives the seconds behind the leader there.
 */
export function classification(
  standings: readonly Standing[],
  racers: readonly Pick<Racer, 'id' | 'driver' | 'isPlayer' | 'bestLap'>[],
  onRoad: (id: string) => number | null,
): ClassifiedRow[] {
  const entrants = new Map(racers.map((r) => [r.id, r]));
  const bests = standings.map(({ id }) => entrants.get(id)?.bestLap ?? null);
  const fastest = Math.min(...bests.map((t) => t ?? Infinity));

  const time = ({ id, finishTime, gap, lapsDown }: Standing, leading: boolean): string => {
    if (leading) return finishTime === null ? 'LEADER' : formatTime(finishTime);
    if (gap !== null) return formatGap(gap);
    if (lapsDown > 0) return `+${lapsDown} LAP${lapsDown > 1 ? 'S' : ''}`;
    const seconds = onRoad(id);
    return seconds === null ? NO_TIME : formatGap(seconds);
  };

  return standings.flatMap((standing, i) => {
    const entrant = entrants.get(standing.id);
    if (!entrant) return [];
    const { driver, isPlayer } = entrant;
    return {
      id: standing.id,
      position: standing.position,
      name: driver.name.toUpperCase(),
      band: driver.band,
      isPlayer,
      time: time(standing, i === 0),
      bestLap: formatTime(bests[i]),
      fastest: bests[i] !== null && bests[i] === fastest,
    };
  });
}
