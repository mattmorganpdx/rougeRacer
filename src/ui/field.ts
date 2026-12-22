import type { Racer, Standing } from '../race/racers';
import type { DriverDef } from '../race/roster';
import { formatGap, formatTime, NO_TIME } from './format';

export const BANDS: Record<DriverDef['band'], string> = { lumigrams: 'LUMIGRAMS', misfires: 'MISFIRES' };

/** `0xrrggbb` → `#rrggbb` */
export const cssColor = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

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

export interface ClassificationTimes {
  /** Seconds behind the leader on the road, for cars that have not finished. */
  gap(id: string): number | null;
  bestLap(id: string): number | null;
}

/**
 * The classification as a table. The winner gets a time and everyone else a gap: the official one with a finish time,
 * otherwise whole laps or the gap on the road.
 */
export function classification(
  standings: readonly Standing[],
  racers: readonly Pick<Racer, 'id' | 'driver' | 'isPlayer'>[],
  times: ClassificationTimes,
): ClassifiedRow[] {
  const entrants = new Map(racers.map((r) => [r.id, r]));
  const bests = standings.map(({ id }) => times.bestLap(id));
  const fastest = Math.min(...bests.map((t) => t ?? Infinity));

  const time = ({ id, finishTime, gap, lapsDown }: Standing, leading: boolean): string => {
    if (leading) return finishTime === null ? 'LEADER' : formatTime(finishTime);
    if (gap !== null) return formatGap(gap);
    if (lapsDown > 0) return `+${lapsDown} LAP${lapsDown > 1 ? 'S' : ''}`;
    const onRoad = times.gap(id);
    return onRoad === null ? NO_TIME : formatGap(onRoad);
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
