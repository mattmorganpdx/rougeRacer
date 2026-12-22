import { comet } from '../car/specs';
import type { CarSpec, CarState } from '../car/types';

/** Top speed of each gear an automatic is heard to have, m/s. Sixth is only reached with a Showtime boost. */
export const AUTOMATIC_GEARS: readonly number[] = [13, 24, 36, 49, 65, 95];
const DOWNSHIFT = 0.85;
const IDLE = 0.18;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Index of the automatic's gear after `speed` settles, starting from `gear`. Downshifts late so it doesn't hunt around a shift point. */
export function nextGear(gear: number, speed: number): number {
  let g = gear;
  while (g < AUTOMATIC_GEARS.length - 1 && speed > AUTOMATIC_GEARS[g]) g++;
  while (g > 0 && speed < AUTOMATIC_GEARS[g - 1] * DOWNSHIFT) g--;
  return g;
}

export interface EngineTone {
  /** 0..1 */
  revs: number;
  /** Fundamental, Hz. */
  hz: number;
  /** Low-pass cutoff, Hz. */
  cutoff: number;
  /** 0..1 */
  level: number;
}

/** `gear` is an index into `gears`, their top speeds in m/s. */
export function engineTone(gear: number, speed: number, throttle: number, gears = AUTOMATIC_GEARS): EngineTone {
  const rolling = IDLE + (1 - IDLE) * clamp01(speed / gears[gear]);
  // On the grid the clutch is in, so the throttle alone lifts the revs.
  const launch = 0.6 * throttle * clamp01(1 - speed / 8);
  const revs = Math.max(rolling, launch);
  return {
    revs,
    hz: 42 + 138 * revs,
    cutoff: 260 + (500 + 2100 * throttle) * revs,
    level: 0.35 + 0.25 * revs + 0.4 * throttle * (0.5 + 0.5 * revs),
  };
}

/** What sets one car's engine apart from another's at the same speed. */
export interface EngineStyle {
  /** Multiplier on `EngineTone.hz`. */
  pitch: number;
  /** Level of the octave below, 0..1. */
  sub: number;
  /** Multiplier on `EngineTone.cutoff`. */
  bright: number;
  /** Filter resonance (Q). */
  bite: number;
  /** Top speed of each gear when the driver is the one changing them, m/s. */
  gears: readonly number[];
}

/** Heavy cars rumble, light ones buzz, fast ones scream, quick ones are bright and drifters rasp. */
export function engineStyle(spec: Pick<CarSpec, 'mass' | 'maxSpeed' | 'accel' | 'driftSteerRate' | 'gears'>): EngineStyle {
  const top = spec.maxSpeed / comet.maxSpeed;
  return {
    pitch: spec.mass ** -0.7 * top ** 3,
    sub: Math.min(0.8, Math.max(0.1, 0.35 + 0.9 * (spec.mass - 1))),
    bright: (spec.accel / comet.accel) * top ** 2,
    bite: 1.5 + 25 * Math.max(0, spec.driftSteerRate / comet.driftSteerRate - 1),
    gears: spec.gears,
  };
}

/** Throttle guess for when nobody reports the real input: drag slows a coasting car, so holding speed means power is on. */
export function inferThrottle(acceleration: number, car: Pick<CarState, 'speed' | 'drifting'>): number {
  if (car.speed < 1) return 0;
  // Slides scrub speed even with the power on.
  if (car.drifting) return 1;
  return clamp01((acceleration + 1.5) / 1.5);
}

/** Tyre squeal loudness, 0..1. */
export function squealLevel(car: Pick<CarState, 'speed' | 'driftAngle' | 'drifting'>): number {
  // driftAngle is meaningless when crawling and close to π in reverse.
  if (car.speed < 5) return 0;
  const slip = clamp01((Math.abs(car.driftAngle) - 0.08) / 0.5);
  const floor = car.drifting ? 0.25 : 0;
  return Math.max(floor, slip) * clamp01(car.speed / 28);
}
