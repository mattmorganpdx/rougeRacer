import { chaser } from './road';
import type { TrickContext, TrickDef, TrickSpot } from './types';

/** Metres from the middle of the car to where the cones land. */
const DROP = 4;
/** Metres behind that somebody has to be for it to be worth it: far enough to see them land, near enough to have to do something about it. */
const REACH = [22, 60] as const;
/** Slower than this and there is time to walk round them, m/s. */
const LEAST_SPEED = 30;
/** Of the speed of whoever runs into them. */
const KEPT = 0.85;

const behind = ({ self, track }: TrickContext): TrickSpot => ({ s: track.sampleAt(self.car.s - DROP).s, lateral: self.car.lateral });

/** A stack of traffic cones rattles loose on the boot of a Misfire and falls off in front of whoever is behind. */
export const coneSpill: TrickDef = {
  owner: { band: 'misfires' },
  level: 1,
  warn: 1.5,
  duration: 8,
  size: { halfLength: 2, halfWidth: 1.7 },
  trigger(ctx) {
    const { self, racers } = ctx;
    if (self.car.speed < LEAST_SPEED) return null;
    const target = chaser(self, racers, ...REACH);
    return target && { ...behind(ctx), target: target.id };
  },
  // On the car until they fall off it.
  move: (hazard, ctx) => (hazard.phase === 'warn' ? behind(ctx) : hazard),
  effect(car, _spec, { first }) {
    if (!first) return;
    car.vx *= KEPT;
    car.vz *= KEPT;
  },
};
