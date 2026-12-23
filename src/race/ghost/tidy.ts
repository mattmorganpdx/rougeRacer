import type { CarInput } from '../../car/types';
import { rampSteer } from '../../core/input-curves';
import { STEP } from '../../core/loop';

/** Steps of the wheel from the middle to full lock, and of a pedal, for anything that is not on or off. */
export const LOCK = 127;
export const PEDAL = 63;

export const onGrid = (v: number, size: number) => Math.round(v * size) / size + 0;

/** Where a key held or let go takes the wheel from `before`: the only values between the ends that keys give. */
export const ramped = (before: number, target: number) => rampSteer(before, target, STEP);
export const WAYS = [0, 1, -1] as const;

/**
 * The same frame as something short to write down. Call it on what is on its way to the car, with where the wheel was the step before: keys
 * go through as they are, and a stick, a thumb or a helping hand is rounded to less than anybody can feel.
 */
export function tidy(input: CarInput, before: number): CarInput {
  const { steer, throttle, brake } = input;
  const steady = WAYS.some((way) => steer === ramped(before, way));
  return { ...input, steer: steady ? steer : onGrid(steer, LOCK), throttle: onGrid(throttle, PEDAL), brake: onGrid(brake, PEDAL) };
}
