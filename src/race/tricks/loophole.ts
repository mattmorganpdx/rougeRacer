import { curvatureAt } from '../../track/inspect';
import type { Track } from '../../track/types';
import { chaser } from './road';
import type { TrickDef, TrickSpot } from './types';

const LENGTH = 100;
/** Of the part that the side of a car has to reach, so that most of the car is in the lane. It is drawn wider. */
const HALF_WIDTH = 0.7;
/** Seconds of warning, which is also how long Moxie takes to get there, and the metres it opens in front of her. */
const WARN = 1.5;
const AHEAD = 8;
const LEAST_SPEED = 30;
/** Metres behind her that somebody has to be to be cheated, or to follow her through. */
const REACH = [8, 45] as const;
/** Metres from the barrier to the middle of the lane. */
const FROM_WALL = 2.3;
/** The tightest bend there can be one along, 1/m. */
const MOST_CURVE = 1 / 90;
/** Curves gentler than this over the whole of it have no inside. */
const STRAIGHT = 1 / 600;
/** How much further than it looks every metre in it gets a car. */
const SHORTER = 0.4;

/** The lane along the inside of the road that starts here, or null if the bends are too tight for one. `side` is where to put it on a straight. */
export function laneFrom(track: Track, from: number, side: number): TrickSpot | null {
  const { samples, sampleSpacing } = track;
  const first = Math.floor(track.sampleAt(from).s / sampleSpacing);
  let turn = 0;
  let width = Infinity;
  const count = Math.ceil(LENGTH / sampleSpacing);
  for (let i = 0; i <= count; i++) {
    const at = (first + i) % samples.length;
    const k = curvatureAt(track, at);
    if (Math.abs(k) > MOST_CURVE) return null;
    turn += k / count;
    width = Math.min(width, samples[at].width);
  }
  const inside = Math.abs(turn) > STRAIGHT ? Math.sign(turn) : side;
  return { s: track.sampleAt(from + LENGTH / 2).s, lateral: inside * (width / 2 - FROM_WALL) };
}

/**
 * A section of the barrier slides open for Moxie, and there is a service lane behind it that is not on any map: shorter than
 * the road, somehow. It shuts behind her, but not at once.
 */
export const loophole: TrickDef = {
  owner: { driver: 'moxie' },
  level: 2,
  advice: 'take',
  warn: WARN,
  duration: 2.8,
  size: { halfLength: LENGTH / 2, halfWidth: HALF_WIDTH },
  // Not for somebody who only runs a little wide.
  grace: 0.3,
  trigger({ self, racers, track }) {
    const { speed, s, lateral } = self.car;
    if (speed < LEAST_SPEED) return null;
    const target = chaser(self, racers, ...REACH)?.id ?? null;
    // By herself she would only be showing off.
    if (!target && !self.isPlayer) return null;
    const lane = laneFrom(track, s + speed * WARN + AHEAD, lateral < 0 ? -1 : 1);
    return lane && { ...lane, target };
  },
  effect(car, _spec, { dt }) {
    car.x += car.vx * SHORTER * dt;
    car.z += car.vz * SHORTER * dt;
  },
};
