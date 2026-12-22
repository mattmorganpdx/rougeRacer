import { gripYaw } from './physics';
import type { CarSpec } from './types';

/** What the select screen says about a car: whole numbers from 1, the worst of the nine, to 5. */
export interface CarRatings {
  speed: number;
  acceleration: number;
  handling: number;
  drift: number;
}

/** What each rating measures, and the values that earn a 1 and a 5. */
const SCALES: Record<keyof CarRatings, { measure: (spec: CarSpec) => number; from: number; to: number }> = {
  /** Top speed, m/s. */
  speed: { measure: (s) => s.maxSpeed, from: 54, to: 63 },
  /** Standing-start acceleration, m/s². */
  acceleration: { measure: (s) => s.accel, from: 9, to: 16.5 },
  /** Radians per second it turns without sliding at 45 m/s, less for tyres slow to follow the nose. */
  handling: { measure: (s) => gripYaw(s, 45) * (1 - 1 / s.grip), from: 0.52, to: 0.8 },
  /** Radians per second it turns in a slide held at full lock, less for the speed that costs. */
  drift: { measure: (s) => s.driftSteerRate * s.driftKeep, from: 0.92, to: 1.44 },
};

/** Worked out from the numbers the car is driven with, so they cannot disagree. */
export function rateCar(spec: CarSpec): CarRatings {
  const rate = (axis: keyof CarRatings) => {
    const { measure, from, to } = SCALES[axis];
    return Math.min(5, Math.max(1, Math.round(1 + (4 * (measure(spec) - from)) / (to - from))));
  };
  return { speed: rate('speed'), acceleration: rate('acceleration'), handling: rate('handling'), drift: rate('drift') };
}
