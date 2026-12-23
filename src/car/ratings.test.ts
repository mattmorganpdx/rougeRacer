import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { buildTrack } from '../track/build';
import type { CarInput, CarSpec, CarState } from './types';
import { createCar, stepCar } from './physics';
import type { CarRatings } from './ratings';
import { comet } from './specs';

const DT = 1 / 60;
/** 1.6 km wide: room to measure a car without meeting a wall. */
const open = buildTrack({
  id: 'test',
  name: 'Test', theme: '', song: '',
  laps: 1,
  defaultWidth: 1600,
  startTime: 60,
  checkpointBonus: 0,
  checkpoints: [],
  nodes: [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 1000 },
    { x: 0, y: 0, z: 2000 },
    { x: 1000, y: 0, z: 2500 },
    { x: 1000, y: 0, z: -500 },
    { x: 0, y: 0, z: -500 },
  ],
});
const press = (keys: Partial<CarInput> = {}): CarInput => ({ throttle: 0, brake: 0, steer: 0, showtime: false, ...keys });
const course = (car: CarState) => Math.atan2(car.vx, car.vz);

function rolling(speed: number): CarState {
  const car = createCar(open, 20);
  return Object.assign(car, { vx: Math.sin(car.heading) * speed, vz: Math.cos(car.heading) * speed, speed });
}

const turn = (car: CarState, spec: CarSpec, seconds: number) => {
  const from = course(car);
  for (let t = 0; t < seconds; t += DT) stepCar(car, press({ throttle: 1, steer: 1 }), spec, open, DT);
  return from - course(car);
};

/** Each rating against what the car does on the road, not against the numbers it is worked out from. */
const PROVING: Record<keyof CarRatings, (spec: CarSpec) => number> = {
  speed: (spec) => {
    const car = rolling(50);
    for (let t = 0; t < 12; t += DT) stepCar(car, press({ throttle: 1 }), spec, open, DT);
    return car.speed;
  },
  acceleration: (spec) => {
    const car = createCar(open, 20);
    for (let t = 0; t < 1.5; t += DT) stepCar(car, press({ throttle: 1 }), spec, open, DT);
    return car.speed;
  },
  /** Radians its path turns in a flick of the wheel. */
  handling: (spec) => turn(rolling(45), spec, 0.8),
  /** Radians a settled slide turns, and the share of its speed it comes out with. */
  drift: (spec) => {
    const car = rolling(45);
    stepCar(car, press(), spec, open, DT);
    turn(car, spec, 0.8);
    const before = Math.hypot(car.vx, car.vz);
    const turned = turn(car, spec, 1);
    expect(car.drifting).toBe(true);
    return turned * (Math.hypot(car.vx, car.vz) / before);
  },
};

describe('ratings', () => {
  it.each(Object.keys(PROVING) as (keyof CarRatings)[])('for %s put the cars in the order the road does', (axis) => {
    const cars = ROSTER.map(({ id, spec, car }) => ({ id, rating: car.ratings[axis], measured: PROVING[axis](spec) }));
    for (const a of cars) {
      for (const b of cars) if (a.rating > b.rating) expect(a.measured, `${a.id} over ${b.id}`).toBeGreaterThan(b.measured);
    }
    expect(cars.some((c) => c.rating === 5)).toBe(true);
    expect(cars.some((c) => c.rating <= 2)).toBe(true);
  });

  it('are whole numbers from 1 to 5, and the Comet is good at everything', () => {
    for (const { car, spec } of ROSTER) {
      for (const r of Object.values(car.ratings)) expect([1, 2, 3, 4, 5]).toContain(r);
      if (spec === comet) expect(Object.values(car.ratings)).toEqual([3, 3, 3, 3]);
      else expect(Math.min(...Object.values(car.ratings)), car.name).toBeLessThan(3);
    }
  });
});
