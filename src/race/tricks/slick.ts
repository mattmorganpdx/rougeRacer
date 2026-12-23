import { startDrift } from '../../car/physics';
import { chaser, gapAlong } from './road';
import type { Track } from '../../track/types';
import type { Racer } from '../racers';
import type { TrickContext, TrickDef, TrickSpot } from './types';

/** Metres from the middle of the car to that of the puddle. */
const DROP = 5;
/** Metres behind that somebody has to be: far enough to see it, near enough for it to be meant for them. */
const REACH = [22, 70] as const;
/**
 * One can also be thrown, over somebody in one of the first `places`, who is so far up the road that nobody else gets at them: metres
 * ahead they have to be, the seconds they have left once it has landed, and the metres it keeps from the walls.
 */
const THROWN = { places: 3, reach: [15, 230], notice: 1.2, clear: 3.5, turn: 400 } as const;
const WARN = 1.5;
const LEAST_SPEED = 28;
/** Of the speed of whoever slips on it. */
const KEPT = 0.55;
/** How far the car is thrown round, radians. */
const SPIN = 0.4;
/** Glam it takes with it, so that nobody comes out ahead for the sliding. */
const GLAM = 0.15;
/** Steering beyond this says which way they are turning. */
const TURNING = 0.15;

/** Whether this one comes down ahead of Squall. The others drip off the back of the car. */
export const isThrown = ({ s }: TrickSpot, { car }: Pick<Racer, 'car'>, { length }: Track): boolean => gapAlong(car.s, s, length) > 0;

const behind = ({ self, track }: TrickContext): TrickSpot => ({ s: track.sampleAt(self.car.s - DROP).s, lateral: self.car.lateral });

/** The nearest of the first few, if it is not too far ahead. */
function atTheFront(self: Readonly<Racer>, racers: readonly Readonly<Racer>[]): Readonly<Racer> | null {
  const [least, most] = THROWN.reach;
  const ahead = (r: Readonly<Racer>) => r.car.progress - self.car.progress;
  return racers.filter((r) => r !== self && r.position <= THROWN.places && !r.finished && ahead(r) >= least && ahead(r) <= most).sort((a, b) => ahead(a) - ahead(b))[0] ?? null;
}

/** On the road in front of somebody ahead, where they will be soon after it has landed. Null if that is past the flag. */
function over({ car }: Readonly<Racer>, track: Track): TrickSpot | null {
  const at = car.progress + car.speed * (WARN + THROWN.notice);
  if (at > track.length * track.def.laps) return null;
  const { s, width } = track.sampleAt(at);
  const most = width / 2 - THROWN.clear;
  return { s, lateral: Math.min(most, Math.max(-most, car.lateral)) };
}

/**
 * Squall leaves a pink puddle just behind, which is where everybody else is about to be, or throws a bottle of it over somebody near the
 * front, and feels terrible about it.
 */
export const slick: TrickDef = {
  owner: { driver: 'squall' },
  level: 1,
  warn: WARN,
  duration: 9,
  size: { halfLength: 3, halfWidth: 1.9 },
  trigger(ctx) {
    const { self, racers } = ctx;
    if (self.car.speed < LEAST_SPEED) return null;
    const [after, before] = [chaser(self, racers, ...REACH), atTheFront(self, racers)];
    // With one of each, by turns.
    if (before && (!after || Math.floor(self.car.progress / THROWN.turn) % 2 === 0)) {
      const spot = over(before, ctx.track);
      if (spot) return { ...spot, target: before.id };
    }
    return after && { ...behind(ctx), target: after.id };
  },
  move: (hazard, ctx) => (hazard.phase === 'active' || isThrown(hazard, ctx.self, ctx.track) ? hazard : behind(ctx)),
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
