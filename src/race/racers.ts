import { createCar } from '../car/physics';
import type { CarInput, CarSpec, CarState } from '../car/types';
import type { Track } from '../track/types';
import type { DriverDef } from './roster';

/** Metres from the start line back to pole. */
export const GRID_OFFSET = 8;
/** Metres between rows of the grid. */
const ROW_SPACING = 8;
/** Metres the second car of a row sits behind the first. */
const STAGGER = ROW_SPACING / 2;

/** One entrant in the race under way. New objects on every grid. */
export interface Racer {
  /** `driver.id`; unique in the field. */
  readonly id: string;
  readonly driver: DriverDef;
  readonly spec: CarSpec;
  readonly car: CarState;
  readonly isPlayer: boolean;
  /** The controls as of the last step, for brake lamps and engine notes. Neutral on the grid. */
  input: CarInput;
  /** 1-based place, live. Settled for good when the racer takes the flag or the player's race ends. */
  position: number;
  /** Lap in progress, 1-based. Stays on the last lap once finished. */
  lap: number;
  /** Took the flag. A rival can still do so behind the results screen. */
  finished: boolean;
  /** Seconds from GO to the flag. */
  finishTime: number | null;
}

/** A line of the final classification, taken when the player's race ends. */
export interface Standing {
  id: string;
  position: number;
  /** Null if still racing when the player's race ended. */
  finishTime: number | null;
  /** Seconds behind the winner; null without a finish time. */
  gap: number | null;
  /** Whole laps behind the leader on the road, the leader's distance being capped at the flag. */
  lapsDown: number;
}

export interface GridSlot {
  /** Metres behind the start line. */
  back: number;
  /** Metres right of the centreline. */
  lateral: number;
}

/** Slot `index` (0 = pole) of a grid of `total`: staggered pairs, and a car with a row to itself sits in the middle. */
export function gridSlot(track: Track, index: number, total: number): GridSlot {
  const second = index % 2 === 1;
  const back = GRID_OFFSET + Math.floor(index / 2) * ROW_SPACING + (second ? STAGGER : 0);
  if (!second && index === total - 1) return { back, lateral: 0 };
  const quarter = track.sampleAt(-back).width / 4;
  return { back, lateral: second ? quarter : -quarter };
}

/** Everyone on the grid: rivals from pole in the order given, the player last. The player is first in the result. */
export function createRacers(track: Track, player: DriverDef, rivals: readonly DriverDef[]): Racer[] {
  const total = rivals.length + 1;
  const place = (driver: DriverDef, slot: number): Racer => {
    const { back, lateral } = gridSlot(track, slot, total);
    const car = createCar(track, -back, lateral);
    car.progress = -back;
    return {
      id: driver.id,
      driver,
      spec: driver.spec,
      car,
      isPlayer: driver === player,
      input: { throttle: 0, brake: 0, steer: 0, showtime: false },
      position: slot + 1,
      lap: 1,
      finished: false,
      finishTime: null,
    };
  };
  return [place(player, total - 1), ...rivals.map(place)];
}

/** A copy in race order: finishers by time, then everyone else; ties and the unfinished by progress. */
export function rankRacers<T extends Pick<Racer, 'finishTime' | 'car'>>(racers: readonly T[]): T[] {
  const time = (r: T) => r.finishTime ?? Infinity;
  return [...racers].sort((a, b) => (time(a) === time(b) ? b.car.progress - a.car.progress : time(a) - time(b)));
}

/** Update laps and finishes at `time` seconds from GO. Returns whoever has just taken the flag, in finishing order. */
export function updateLaps(racers: readonly Racer[], track: Track, time: number): Racer[] {
  const { laps } = track.def;
  const flagged: Racer[] = [];
  for (const r of racers) {
    if (r.finished) continue;
    r.lap = Math.min(laps, Math.max(r.lap, Math.floor(r.car.progress / track.length) + 1));
    if (r.car.progress < laps * track.length) continue;
    r.finished = true;
    r.finishTime = time;
    flagged.push(r);
  }
  return rankRacers(flagged);
}

/** Classify the field as it stands, in order of `position`. */
export function standingsOf(racers: readonly Racer[], track: Track): Standing[] {
  const distance = (r: Racer) => (r.finished ? track.def.laps * track.length : r.car.progress);
  const order = [...racers].sort((a, b) => a.position - b.position);
  const [leader] = order;
  return order.map((r) => ({
    id: r.id,
    position: r.position,
    finishTime: r.finishTime,
    gap: r.finishTime === null || leader.finishTime === null ? null : r.finishTime - leader.finishTime,
    lapsDown: Math.max(0, Math.floor((distance(leader) - distance(r)) / track.length)),
  }));
}
