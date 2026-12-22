import { describe, expect, it } from 'vitest';
import { createCar } from '../car/physics';
import { createRacers, type Racer } from '../race/racers';
import { findDriver, rivalsOf } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { racingLine } from './line';
import { passingSide, Traffic, type TrafficPlan } from './traffic';
import type { AiProfile } from './types';

const GLIM = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

const track = buildTrack(neonBoardwalk);
const middle = racingLine(track, 2.3, 0);
const DT = 1 / 60;
/** On the stage straight. */
const START = 40;
const WIDTH = 2 * GLIM.spec.halfWidth;

type Spot = { gap: number; lateral: number; speed: number };

/** Plan for a second, everybody keeping their distance, for a driver in the middle of the straight at 40 m/s. */
function plan(others: Spot[], ai: Partial<AiProfile> = {}): TrafficPlan {
  const racers = createRacers(track, GLIM, RIVALS.slice(0, others.length));
  const place = (r: Racer, { gap, lateral, speed }: Spot) => {
    Object.assign(r.car, createCar(track, START + gap, lateral));
    Object.assign(r.car, { vx: Math.sin(r.car.heading) * speed, vz: Math.cos(r.car.heading) * speed, speed });
  };
  place(racers[0], { gap: 0, lateral: 0, speed: 40 });
  others.forEach((spot, i) => place(racers[i + 1], spot));
  const traffic = new Traffic({ ...GLIM.ai, defend: 0, ...ai }, GLIM.spec, track, middle);
  let last = traffic.plan(racers[0], racers, DT);
  for (let t = DT; t < 1; t += DT) last = traffic.plan(racers[0], racers, DT);
  return last;
}

describe('passing side', () => {
  const road = { lo: -6, hi: 6 };

  it('takes the side nearer to where the driver wants to be', () => {
    expect(passingSide(1, 2.5, road, 0)).toBe(-1);
    expect(passingSide(-1, 2.5, road, 0)).toBe(1);
  });

  it('takes the only side with room', () => {
    expect(passingSide(4, 2.5, road, 6)).toBe(-1);
    expect(passingSide(0, 2.5, { lo: -2, hi: 6 }, -2)).toBe(1);
  });

  it('gives up when there is room on neither', () => {
    expect(passingSide(0, 2.5, { lo: -2, hi: 2 }, 0)).toBeNull();
  });

  it('does not change its mind over a small difference', () => {
    expect(passingSide(0.5, 2.5, road, 0, 1)).toBe(1);
    expect(passingSide(3, 2.5, road, 0, 1)).toBe(-1);
  });
});

describe('traffic', () => {
  it('sticks to the line on an empty road', () => {
    expect(plan([])).toMatchObject({ offset: 0, speed: Infinity });
  });

  it('pulls out for a slower car, and for one that has stopped, with a car’s width to spare', () => {
    expect(Math.abs(plan([{ gap: 20, lateral: 0, speed: 30 }]).offset)).toBeGreaterThan(WIDTH);
    expect(Math.abs(plan([{ gap: 60, lateral: 0, speed: 0 }]).offset)).toBeGreaterThan(WIDTH);
  });

  it('takes no notice of a car that is getting away, or one well to the side', () => {
    expect(plan([{ gap: 25, lateral: 0, speed: 50 }]).offset).toBe(0);
    expect(plan([{ gap: 10, lateral: 5, speed: 30 }])).toMatchObject({ offset: 0, speed: Infinity });
  });

  it('slows behind a row of cars it cannot get through', () => {
    const wall = [-5, 0, 5].map((lateral) => ({ gap: 8, lateral, speed: 30 }));
    expect(plan(wall).speed).toBeLessThan(40);
  });

  it('gives a car alongside room, less of it the more aggressive the driver', () => {
    const beside = [{ gap: 0, lateral: 2, speed: 40 }];
    const [fair, pushy] = [plan(beside, { aggression: 0 }), plan(beside, { aggression: 1 })];
    expect(fair.offset).toBeLessThan(pushy.offset);
    expect(pushy.offset).toBeLessThan(0);
  });

  it('moves across in front of a faster car only if that is the driver’s way', () => {
    const chaser = [{ gap: -10, lateral: 3, speed: 45 }];
    expect(plan(chaser).offset).toBe(0);
    expect(plan(chaser, { defend: 1 }).offset).toBeGreaterThan(2);
  });
});
