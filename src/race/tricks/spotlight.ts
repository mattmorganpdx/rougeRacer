import { gripYaw } from '../../car/physics';
import { leaderOf, stalk } from './road';
import type { TrickDef } from './types';

/** Metres ahead of Razz that somebody has to be for her to mind. */
const REACH = [8, 80] as const;
/** Slower than this and nobody is looking anyway, m/s. */
const LEAST_SPEED = 25;
/** Metres to the side of the target that it comes on, and how fast it gets to them, m/s. */
const ASIDE = 7;
const SWEEP = 5;
/** How fast it follows somebody who is trying to get away, m/s. Any car can do better than that. */
const FOLLOW = 1.2;
/** Fraction of the steering lost to somebody who cannot see, and of their speed every second. */
const BLIND = 0.3;
const SLOWS = 0.2;

/** Razz has a searchlight put on whoever has the cheek to be ahead of her. In it there is not much to be seen of the road. */
export const spotlight: TrickDef = {
  owner: { driver: 'razz' },
  level: 1,
  warn: 1.7,
  duration: 4.5,
  size: { halfLength: 5, halfWidth: 1.8 },
  grace: 0.7,
  trigger({ self, racers }) {
    const target = self.car.speed < LEAST_SPEED ? null : leaderOf(self, racers, ...REACH);
    if (!target) return null;
    const { s, lateral } = target.car;
    return { s, lateral: lateral + (lateral > 0 ? -ASIDE : ASIDE), target: target.id };
  },
  move({ phase, target, decoyed, s, lateral }, { racers, track }, dt) {
    const car = racers.find((r) => r.id === target)?.car;
    // Off with the hologram, wherever that is going.
    if (!car || decoyed) return { s: track.sampleAt(s + (car?.speed ?? 0) * 1.25 * dt).s, lateral };
    return { s: car.s, lateral: stalk(track, car.s, lateral, car.lateral, (phase === 'warn' ? SWEEP : FOLLOW) * dt) };
  },
  effect(car, spec, { dt }) {
    if (!car.drifting) car.heading += car.steer * gripYaw(spec, Math.abs(car.speed)) * BLIND * dt;
    car.vx *= 1 - SLOWS * dt;
    car.vz *= 1 - SLOWS * dt;
  },
};
