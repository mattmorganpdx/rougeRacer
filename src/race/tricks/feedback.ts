import { chaser, stalk } from './road';
import type { TrickContext, TrickDef, TrickSpot } from './types';

const HALF_LENGTH = 18;
/** Metres from the middle of her car to where it begins. */
const FROM_CAR = 3;
/** Metres behind her that somebody has to be. */
const REACH = [6, 36] as const;
const LEAST_SPEED = 25;
/** How fast it swings after her across the road, m/s, once it is on. */
const SWING = 1.5;
/** What it takes from a Glam Meter every second, unless it is full, and what a car with hiccups loses of its speed. */
const GLAM = 0.1;
const SLOWS = 0.12;

const behind = ({ self, track }: TrickContext): TrickSpot => ({ s: track.sampleAt(self.car.s - FROM_CAR - HALF_LENGTH).s, lateral: self.car.lateral });

/**
 * Cortina plays a very long note into a jammer. It comes out of the back of her car in a beam, and SYNTHIA's instruments
 * do not work in it. For what that does to the HUD, see `ui/jam.ts`.
 */
export const feedback: TrickDef = {
  owner: { driver: 'cortina' },
  level: 2,
  warn: 1.6,
  duration: 4.5,
  size: { halfLength: HALF_LENGTH, halfWidth: 1.5 },
  grace: 0.8,
  trigger(ctx) {
    const { self, racers } = ctx;
    if (self.car.speed < LEAST_SPEED) return null;
    const target = chaser(self, racers, ...REACH);
    return target && { ...behind(ctx), target: target.id };
  },
  move({ phase, lateral }, ctx, dt) {
    const { s, lateral: hers } = behind(ctx);
    return { s, lateral: phase === 'warn' ? hers : stalk(ctx.track, s, lateral, hers, SWING * dt) };
  },
  effect(car, _spec, { dt }) {
    if (car.showtime === 0 && car.glam < 1) car.glam = Math.max(0, car.glam - GLAM * dt);
    car.vx *= 1 - SLOWS * dt;
    car.vz *= 1 - SLOWS * dt;
  },
};
