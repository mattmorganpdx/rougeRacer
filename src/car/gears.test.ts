import { describe, expect, it } from 'vitest';
import { EventBus } from '../core/events';
import { ROSTER } from '../race/roster';
import { buildTrack } from '../track/build';
import { gearPull, shiftLight, topSpeed } from './gears';
import { createCar, stepCar } from './physics';
import { comet } from './specs';
import type { CarInput, CarSpec, CarState } from './types';

const DT = 1 / 60;
/** 1.6 km wide: no walls to meet. */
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

/** On the straight at `speed`, in `gear` of a manual or, for 0, in an automatic. */
function rolling(speed: number, gear: number): CarState {
  const car = createCar(open, 20, 0, gear > 0);
  return Object.assign(car, { vx: Math.sin(car.heading) * speed, vz: Math.cos(car.heading) * speed, speed, gear });
}

function drive(car: CarState, seconds: number, input: CarInput, spec: CarSpec = comet, bus?: EventBus): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepCar(car, input, spec, open, DT, bus);
}

/** Speed gained by a second of full throttle. */
function gain(speed: number, gear: number): number {
  const car = rolling(speed, gear);
  drive(car, 1, press({ throttle: 1 }));
  return car.speed - speed;
}

describe('an automatic', () => {
  it('ignores the gear table and any gear change', () => {
    const plain = rolling(30, 0);
    const meddled = rolling(30, 0);
    const spec = { ...comet, gears: [1] };
    for (let i = 0; i < 600; i++) {
      const input = press({ throttle: i % 90 < 80 ? 1 : 0, steer: Math.sin(i / 40), showtime: true });
      stepCar(plain, input, comet, open, DT);
      stepCar(meddled, { ...input, shift: i % 2 ? 1 : -1 }, spec, open, DT);
    }
    expect(plain.gear).toBe(0);
    expect(meddled).toEqual(plain);
  });
});

describe('a gear', () => {
  it('pulls harder than an automatic at the speeds it is for, a little less well in too high a gear and far less well in too low a one', () => {
    expect(gain(31, 3)).toBeGreaterThan(gain(31, 0));
    expect(gain(31, 5)).toBeLessThan(gain(31, 0) * 0.9);
    expect(gain(31, 1)).toBeLessThan(gain(31, 0) * 0.4);
  });

  it('bogs by degrees below its band and runs out by degrees above it', () => {
    const pull = (revs: number) => gearPull({ gear: 3, shifting: 0 }, comet, comet.gears[2] * revs);
    const falling = (revs: number[]) => {
      for (let i = 1; i < revs.length; i++) expect(pull(revs[i]), `${revs[i]}`).toBeLessThan(pull(revs[i - 1]));
    };
    falling([0.68, 0.6, 0.5, 0.4]);
    falling([1, 1.05, 1.15, 1.25]);
    expect(pull(0.7)).toBe(pull(1));
    // Never so little that a driver who has lost track of the gears is stranded.
    expect(Math.min(pull(0), pull(2))).toBeGreaterThan(0.2);
  });

  it('first pulls from a standstill', () => {
    expect(gain(0, 1)).toBeGreaterThan(gain(0, 0));
    expect(gain(0, 3)).toBeLessThan(gain(0, 0) * 0.65);
  });

  it('gives no way of keeping the extra speed after Showtime', () => {
    const over = topSpeed({ gear: 1 }, comet) * 1.2;
    for (let gear = 1; gear < comet.gears.length; gear++) expect(gain(over, gear)).toBeCloseTo(gain(over, comet.gears.length));
  });
});

describe('changing gear', () => {
  it('moves one gear per press, stops at the ends of the box and leaves a gap in the drive', () => {
    const car = rolling(20, 1);
    stepCar(car, press({ throttle: 1, shift: -1 }), comet, open, DT);
    expect(car).toMatchObject({ gear: 1, shifting: 0 });
    const before = car.speed;
    stepCar(car, press({ throttle: 1, shift: 1 }), comet, open, DT);
    expect(car.gear).toBe(2);
    expect(car.speed).toBeCloseTo(before);
    drive(car, 0.2, press({ throttle: 1 }));
    expect(car.gear).toBe(2);
    expect(car.shifting).toBe(0);
    expect(car.speed).toBeGreaterThan(before);
    for (let i = 0; i < 9; i++) stepCar(car, press({ shift: 1 }), comet, open, DT);
    expect(car.gear).toBe(comet.gears.length);
  });

  it('at quite the wrong moment costs time but never control', () => {
    const right = rolling(50, 4);
    const wrong = rolling(50, 4);
    for (const shift of [-1, -1, -1] as const) stepCar(wrong, press({ throttle: 1, shift }), comet, open, DT);
    drive(right, 1, press({ throttle: 1 }));
    drive(wrong, 1, press({ throttle: 1 }));
    expect(wrong.speed).toBeLessThan(right.speed);
    expect(wrong.speed).toBeGreaterThan(49);
    expect(wrong.drifting).toBe(false);
    expect(Math.abs(wrong.lateral)).toBeLessThan(0.01);
  });
});

describe('a change down', () => {
  const corner = (shift: -1 | 0 | 1, steer = 1) => {
    const bus = new EventBus();
    let drifts = 0;
    bus.on('driftStart', () => drifts++);
    const car = rolling(45, 4);
    drive(car, 0.2, press({ throttle: 1, steer }), comet, bus);
    stepCar(car, press({ throttle: 1, steer, shift }), comet, open, DT, bus);
    drive(car, 0.5, press({ throttle: 1, steer }), comet, bus);
    return { car, drifts };
  };

  it('while turning with the throttle down starts a drift, as a lift would', () => {
    const { car, drifts } = corner(-1);
    expect(drifts).toBe(1);
    expect(car.drifting).toBe(true);
    expect(car.driftAngle).toBeGreaterThan(0.2);
  });

  it('can come just before the steering', () => {
    const car = rolling(45, 4);
    stepCar(car, press({ throttle: 1, shift: -1 }), comet, open, DT);
    drive(car, 0.2, press({ throttle: 1 }));
    expect(car.drifting).toBe(false);
    drive(car, 0.2, press({ throttle: 1, steer: 1 }));
    expect(car.drifting).toBe(true);
  });

  it('is the only change that does, and only with the wheel turned', () => {
    expect(corner(1).drifts).toBe(0);
    expect(corner(0).drifts).toBe(0);
    expect(corner(-1, 0).drifts).toBe(0);
  });
});

describe.each(ROSTER.map((d) => d.spec))('the gears of $name', (spec) => {
  it('climb, with room for Showtime in the last', () => {
    for (let i = 1; i < spec.gears.length; i++) expect(spec.gears[i]).toBeGreaterThan(spec.gears[i - 1]);
    expect(spec.gears.at(-1)).toBeGreaterThan(topSpeed({ gear: 1 }, spec) * spec.showtimeSpeed);
  });

  it('take whoever follows the light to the top faster than an automatic, one gear at a time and none of them twice', () => {
    const manual = rolling(0, 1);
    const automatic = rolling(0, 0);
    const used = [1];
    for (let t = 0; t < 12; t += DT) {
      const shift = shiftLight(manual, spec);
      stepCar(manual, press({ throttle: 1, shift }), spec, open, DT);
      stepCar(automatic, press({ throttle: 1 }), spec, open, DT);
      if (manual.gear !== used.at(-1)) used.push(manual.gear);
    }
    expect(used).toEqual(spec.gears.map((_, i) => i + 1));
    expect(manual.progress).toBeGreaterThan(automatic.progress);
    expect(manual.speed).toBeGreaterThan(automatic.speed);
    expect(shiftLight(manual, spec)).toBe(0);
  });

  it('are asked for in order on the way down, and none is asked for in an automatic', () => {
    const car = { gear: spec.gears.length, speed: spec.maxSpeed };
    for (; car.speed > 0; car.speed -= 0.1) {
      const light = shiftLight(car, spec);
      expect(light).toBeLessThanOrEqual(0);
      car.gear += light;
    }
    expect(car.gear).toBe(1);
    expect(shiftLight({ gear: 0, speed: 50 }, spec)).toBe(0);
  });
});
