import type { CarSpec, CarState } from '../../car/types';
import type { Track } from '../../track/types';
import type { Racer } from '../racers';
import type { Hazard } from './types';

/** Metres along the road from `from` to `to`, the short way round a lap of this length: negative is behind. */
export function gapAlong(from: number, to: number, length: number): number {
  const gap = (((to - from) % length) + length) % length;
  return gap > length / 2 ? gap - length : gap;
}

/** Whether any of the car is in it. */
export const isIn = (car: Readonly<CarState>, spec: CarSpec, hazard: Pick<Hazard, 's' | 'lateral' | 'halfLength' | 'halfWidth'>, length: number): boolean =>
  Math.abs(gapAlong(car.s, hazard.s, length)) < hazard.halfLength + spec.halfLength && Math.abs(car.lateral - hazard.lateral) < hazard.halfWidth + spec.halfWidth;

/** The nearest car between `least` and `most` metres behind `self`, still racing. */
export function chaser({ id, car }: Readonly<Racer>, racers: readonly Readonly<Racer>[], least: number, most: number): Readonly<Racer> | null {
  const behind = (r: Readonly<Racer>) => car.progress - r.car.progress;
  return racers.filter((r) => r.id !== id && !r.finished && behind(r) >= least && behind(r) <= most).sort((a, b) => behind(a) - behind(b))[0] ?? null;
}

/** The nearest car between `least` and `most` metres ahead of `self`, still racing. */
export function leaderOf({ id, car }: Readonly<Racer>, racers: readonly Readonly<Racer>[], least: number, most: number): Readonly<Racer> | null {
  const ahead = (r: Readonly<Racer>) => r.car.progress - car.progress;
  return racers.filter((r) => r.id !== id && !r.finished && ahead(r) >= least && ahead(r) <= most).sort((a, b) => ahead(a) - ahead(b))[0] ?? null;
}

/** Metres from the middle of anything that comes after a car to the side of the road, at the least: it leaves a strip along both walls wide enough to get away to. */
const STRIP = 6;

/** Where across the road something at `lateral` gets to that is after a car at `goal`, moving no more than `step`. */
export function stalk(track: Track, s: number, lateral: number, goal: number, step: number): number {
  const most = Math.max(0, track.sampleAt(s).width / 2 - STRIP);
  const wanted = Math.min(most, Math.max(-most, goal));
  return lateral + Math.min(step, Math.max(-step, wanted - lateral));
}
