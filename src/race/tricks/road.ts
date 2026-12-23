import type { CarSpec, CarState } from '../../car/types';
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
