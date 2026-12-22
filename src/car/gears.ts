import type { CarInput, CarSpec, CarState } from './types';

/** Pull in the right gear, against an automatic's 1. The reward for changing gear yourself. */
const STRONG = 1.08;
/** What a manual makes of `maxSpeed`: an automatic loses this much in its own workings. */
const FREE = 1.015;
/** Pull in a gear far too high, which is what being slow to change down after a corner gets: a nudge, not a disaster. */
const LUGGING = 0.6;
/** Pull in a gear far too low. Enough to get round to the flag on. */
const WEAK = 0.25;
/** Revs, as a fraction of the gear's top speed, at which it has bogged right down, and from which it pulls properly. */
const BOGGED = 0.3;
const IN_BAND = 0.62;
/** Revs at which there is nothing more to come. Between 1 and this the pull falls away. */
const BLOWN = 1.25;
/** Seconds without drive while a gear goes in. */
const SHIFT_TIME = 0.1;
/** Revs at which the shift light comes on. */
const LIGHT = 0.9;
/** The light asks for a lower gear once that gear would be doing no more than this. */
const LOWER = 0.75;

const ramp = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** Multiplier on the engine at `speed` m/s along the heading. Always exactly 1 in an automatic. */
export function gearPull(car: Pick<CarState, 'gear' | 'shifting'>, spec: Pick<CarSpec, 'gears'>, speed: number): number {
  if (car.gear === 0) return 1;
  if (car.shifting > 0) return 0;
  const revs = Math.abs(speed) / spec.gears[car.gear - 1];
  // There is no lower gear than first to be in.
  const low = car.gear === 1 ? 1 : ramp(revs, BOGGED, IN_BAND);
  return Math.min(LUGGING + (STRONG - LUGGING) * low, STRONG - (STRONG - WEAK) * ramp(revs, 1, BLOWN));
}

/** The speed the car would settle at, m/s, before any Showtime. */
export function topSpeed(car: Pick<CarState, 'gear'>, spec: Pick<CarSpec, 'maxSpeed'>): number {
  return car.gear === 0 ? spec.maxSpeed : spec.maxSpeed * FREE;
}

/** What the shift light says: 1 to change up, -1 to change down, 0 when the gear suits the speed or the car is an automatic. */
export function shiftLight(car: Pick<CarState, 'gear' | 'speed'>, spec: Pick<CarSpec, 'gears'>): -1 | 0 | 1 {
  const { gears } = spec;
  if (car.gear === 0) return 0;
  if (car.gear < gears.length && car.speed > gears[car.gear - 1] * LIGHT) return 1;
  return car.gear > 1 && car.speed < gears[car.gear - 2] * LOWER ? -1 : 0;
}

/** Change gear if asked to and there is one to change to. Returns whether that was a change down. */
export function changeGear(car: CarState, input: CarInput, spec: CarSpec, dt: number): boolean {
  if (car.gear === 0) return false;
  car.shifting = Math.max(0, car.shifting - dt);
  const gear = Math.min(spec.gears.length, Math.max(1, car.gear + (input.shift ?? 0)));
  if (gear === car.gear) return false;
  const down = gear < car.gear;
  car.gear = gear;
  car.shifting = SHIFT_TIME;
  return down;
}
