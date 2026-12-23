import { startDrift } from '../../car/physics';
import { chaser } from './road';
import type { TrickContext, TrickDef, TrickSpot } from './types';

/** Metres from the middle of the car to that of the puddle. */
const DROP = 5;
/** Metres behind that somebody has to be: far enough to see it, near enough for it to be meant for them. */
const REACH = [22, 70] as const;
const LEAST_SPEED = 28;
/** Of the speed of whoever slips on it. */
const KEPT = 0.55;
/** How far the car is thrown round, radians. */
const SPIN = 0.4;
/** Glam it takes with it, so that nobody comes out ahead for the sliding. */
const GLAM = 0.15;
/** Steering beyond this says which way they are turning. */
const TURNING = 0.15;

const behind = ({ self, track }: TrickContext): TrickSpot => ({ s: track.sampleAt(self.car.s - DROP).s, lateral: self.car.lateral });

/** Squall leaves a pink puddle where she has just been, which is where everybody else is about to be, and feels terrible about it. */
export const slick: TrickDef = {
  owner: { driver: 'squall' },
  level: 1,
  warn: 1.5,
  duration: 9,
  size: { halfLength: 3, halfWidth: 1.9 },
  trigger(ctx) {
    const { self, racers } = ctx;
    if (self.car.speed < LEAST_SPEED) return null;
    const target = chaser(self, racers, ...REACH);
    return target && { ...behind(ctx), target: target.id };
  },
  move: (hazard, ctx) => (hazard.phase === 'warn' ? behind(ctx) : hazard),
  effect(car, spec, { first, bus }) {
    if (!first) return;
    // Sliding already, and on purpose: a puddle is nothing to them.
    if (car.drifting) return false;
    car.vx *= KEPT;
    car.vz *= KEPT;
    if (car.showtime === 0 && car.glam < 1) car.glam = Math.max(0, car.glam - GLAM);
    if (car.speed < spec.driftMinSpeed) return;
    // The way they are turning, or else away from the nearer wall.
    const side = Math.abs(car.steer) > TURNING ? Math.sign(car.steer) : car.lateral > 0 ? -1 : 1;
    car.heading -= side * SPIN;
    startDrift(car, side, bus);
  },
};
