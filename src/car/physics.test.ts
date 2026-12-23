import { describe, expect, it } from 'vitest';
import { EventBus, type GameEvents } from '../core/events';
import { buildTrack } from '../track/build';
import type { Track, TrackNode } from '../track/types';
import { createCar, stepCar } from './physics';
import { comet } from './specs';
import type { CarInput, CarState } from './types';

const DT = 1 / 60;

function makeTrack(defaultWidth: number, nodes: TrackNode[]): Track {
  return buildTrack({
    id: 'test',
    name: 'Test', theme: '', song: '',
    laps: 1,
    defaultWidth,
    startTime: 60,
    checkpointBonus: 0,
    checkpoints: [],
    nodes,
  });
}

/** Dead straight along +z from the start line, with walls 8 m either side. */
const straight = makeTrack(
  16,
  [0, 500, 1000, 1500, 2000].map((z) => ({ x: 0, y: 0, z })).concat([{ x: 1000, y: 0, z: 2500 }, { x: 1000, y: 0, z: -500 }, { x: 0, y: 0, z: -500 }]),
);

/** Same shape, with walls too far away to matter. */
const open = makeTrack(1600, straight.def.nodes);

/** Bends both ways, a hairpin, a width change and a hill. */
const twisty = makeTrack(14, [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 200 },
  { x: 60, y: 5, z: 300 },
  { x: 160, y: 10, z: 300, width: 10 },
  { x: 200, y: 10, z: 250, width: 10 },
  { x: 160, y: 8, z: 200 },
  { x: 110, y: 6, z: 150 },
  { x: 160, y: 2, z: 80 },
  { x: 160, y: 0, z: -60 },
  { x: 60, y: 0, z: -100 },
]);

const press = (keys: Partial<CarInput> = {}): CarInput => ({ throttle: 0, brake: 0, steer: 0, showtime: false, ...keys });
const ground = (car: CarState) => Math.hypot(car.vx, car.vz);

function carAt(track: Track, speed: number, s = 20): CarState {
  const car = createCar(track, s);
  car.vx = Math.sin(car.heading) * speed;
  car.vz = Math.cos(car.heading) * speed;
  car.speed = speed;
  return car;
}

function drive(car: CarState, seconds: number, input: CarInput, track: Track, bus?: EventBus, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    stepCar(car, input, comet, track, DT, bus);
    each?.();
  }
}

/** Lift and turn, then back on the throttle. */
function enterDrift(car: CarState, steer: number, track: Track, bus?: EventBus): void {
  drive(car, 0.15, press({ steer }), track, bus);
  drive(car, 0.5, press({ steer, throttle: 1 }), track, bus);
}

function record(bus: EventBus): (keyof GameEvents)[] {
  const log: (keyof GameEvents)[] = [];
  for (const type of ['driftStart', 'driftEnd', 'wallHit', 'glamFull', 'showtimeStart', 'showtimeEnd'] as const) {
    bus.on(type, () => log.push(type));
  }
  return log;
}

describe('grip driving', () => {
  it('reaches its rated top speed and stays straight hands-off', () => {
    const car = createCar(straight, 20);
    drive(car, 20, press({ throttle: 1 }), straight);
    expect(car.speed).toBeGreaterThan(comet.maxSpeed * 0.97);
    expect(car.speed).toBeLessThanOrEqual(comet.maxSpeed);
    expect(Math.abs(car.lateral)).toBeLessThan(0.01);
    expect(car.drifting).toBe(false);
  });

  it('steering right turns right', () => {
    const car = carAt(straight, 20);
    const before = car.heading;
    drive(car, 0.3, press({ throttle: 1, steer: 1 }), straight);
    expect(car.heading).toBeLessThan(before);
    expect(car.lateral).toBeGreaterThan(0);
  });

  it('full lock on a held throttle grips rather than drifts', () => {
    const car = carAt(open, 50);
    drive(car, 2, press({ throttle: 1, steer: 1 }), open);
    expect(car.drifting).toBe(false);
  });

  it('brakes to a stop, then reverses slowly', () => {
    const car = carAt(straight, 30);
    drive(car, 5, press({ brake: 1 }), straight);
    expect(car.speed).toBeCloseTo(-comet.maxSpeed * comet.reverseRatio, 1);
    expect(car.driftAngle).toBe(0);
  });
});

describe('drift', () => {
  it.each([1, -1])('lift, steer, throttle starts a drift (steer %i)', (steer) => {
    const bus = new EventBus();
    const log = record(bus);
    const car = carAt(open, 50);
    enterDrift(car, steer, open, bus);
    expect(car.drifting).toBe(true);
    expect(car.driftAngle * steer).toBeGreaterThan(0.3);
    expect(log).toEqual(['driftStart']);
  });

  it('a brake tap with the throttle held also starts one', () => {
    const car = carAt(open, 50);
    drive(car, 0.1, press({ throttle: 1, brake: 1, steer: 1 }), open);
    drive(car, 0.3, press({ throttle: 1, steer: 1 }), open);
    expect(car.drifting).toBe(true);
  });

  it('does not start below the minimum speed', () => {
    const car = carAt(open, comet.driftMinSpeed - 8);
    enterDrift(car, 1, open);
    expect(car.drifting).toBe(false);
  });

  it('turns the car tighter than grip and keeps most of its speed', () => {
    const turned = (car: CarState) => {
      const course = Math.atan2(car.vx, car.vz);
      drive(car, 1, press({ throttle: 1, steer: 1 }), open);
      return Math.abs(Math.atan2(car.vx, car.vz) - course);
    };
    const gripping = carAt(open, 50);
    drive(gripping, 0.65, press({ throttle: 1, steer: 1 }), open);
    const drifting = carAt(open, 50);
    enterDrift(drifting, 1, open);
    expect(turned(drifting)).toBeGreaterThan(turned(gripping) * 1.3);
    expect(drifting.drifting).toBe(true);
    expect(ground(drifting)).toBeGreaterThan(50 * 0.9);
  });

  it('never slides past the angle limit, however long it is held', () => {
    const car = carAt(open, 60);
    enterDrift(car, 1, open);
    drive(car, 6, press({ throttle: 1, steer: 1 }), open, undefined, () => {
      expect(Math.abs(car.driftAngle)).toBeLessThanOrEqual(comet.driftMaxAngle + 0.01);
    });
    expect(car.drifting).toBe(true);
  });

  it('ends soon after straightening up, with an exit kick', () => {
    const bus = new EventBus();
    let duration = 0;
    bus.on('driftEnd', (e) => (duration = e.duration));
    const car = carAt(open, 50);
    enterDrift(car, 1, open, bus);
    drive(car, 1, press({ throttle: 1, steer: 1 }), open, bus);
    let before = ground(car);
    for (let i = 0; i < 60 && car.drifting; i++) {
      before = ground(car);
      stepCar(car, press({ throttle: 1 }), comet, open, DT, bus);
    }
    expect(car.drifting).toBe(false);
    expect(duration).toBeGreaterThan(1.4);
    expect(ground(car) - before).toBeGreaterThan(comet.driftExitKick * 0.8);
    drive(car, 0.5, press({ throttle: 1 }), open, bus);
    expect(Math.abs(car.driftAngle)).toBeLessThan(0.02);
  });

  it('comes out where the car was going, not where it was pointing', () => {
    const car = carAt(open, 50);
    enterDrift(car, 1, open);
    drive(car, 1, press({ throttle: 1, steer: 1 }), open);
    const angle = car.driftAngle;
    const course = () => Math.atan2(car.vx, car.vz);
    const before = course();
    drive(car, 1.5, press({ throttle: 1 }), open);
    const swing = Math.abs(Math.atan2(Math.sin(course() - before), Math.cos(course() - before)));
    expect(angle).toBeGreaterThan(0.5);
    // Includes what the path keeps turning while the wheel unwinds.
    expect(swing).toBeLessThan(angle * 0.75);
  });

  it('counter-steering reduces the angle', () => {
    const car = carAt(open, 50);
    enterDrift(car, 1, open);
    const held = { ...car };
    drive(held, 0.25, press({ throttle: 1, steer: 1 }), open);
    drive(car, 0.25, press({ throttle: 1, steer: -1 }), open);
    expect(car.driftAngle).toBeLessThan(held.driftAngle - 0.1);
  });
});

describe('Glam and Showtime', () => {
  it('drifting fills the meter and announces it full once', () => {
    const bus = new EventBus();
    const log = record(bus);
    const car = carAt(open, 55);
    enterDrift(car, 1, open, bus);
    expect(car.glam).toBeGreaterThan(0);
    drive(car, 15, press({ throttle: 1, steer: 1 }), open, bus);
    expect(car.glam).toBe(1);
    expect(log.filter((e) => e === 'glamFull')).toHaveLength(1);
  });

  it('banks a full meter: a wall hit no longer takes any', () => {
    const bus = new EventBus();
    const log = record(bus);
    const car = carAt(straight, 50);
    car.glam = 1;
    car.heading -= 0.5;
    drive(car, 1, press({ throttle: 1 }), straight, bus);
    expect(log).toContain('wallHit');
    expect(car.glam).toBe(1);
  });

  it('does not fire on a part-full meter', () => {
    const car = carAt(straight, 50);
    car.glam = 0.9;
    drive(car, 0.5, press({ throttle: 1, showtime: true }), straight);
    expect(car.showtime).toBe(0);
    expect(car.glam).toBe(0.9);
  });

  it('raises top speed, drains the meter, then settles back', () => {
    const bus = new EventBus();
    const log = record(bus);
    const car = carAt(straight, comet.maxSpeed);
    car.glam = 1;
    drive(car, comet.showtimeDuration / 2, press({ throttle: 1, showtime: true }), straight, bus);
    expect(car.speed).toBeGreaterThan(comet.maxSpeed * 1.1);
    expect(car.glam).toBeCloseTo(0.5, 1);
    drive(car, comet.showtimeDuration / 2 + 0.1, press({ throttle: 1 }), straight, bus);
    expect(car.glam).toBe(0);
    expect(log).toEqual(['showtimeStart', 'showtimeEnd']);
    drive(car, 8, press({ throttle: 1 }), straight, bus);
    expect(car.speed).toBeLessThan(comet.maxSpeed * 1.03);
  });
});

describe('walls', () => {
  it('a harder hit costs more speed, bounces back and drains glam', () => {
    const hit = (angle: number) => {
      const bus = new EventBus();
      const log = record(bus);
      const car = carAt(straight, 50);
      car.glam = 0.5;
      car.heading -= angle;
      car.vx = Math.sin(car.heading) * 50;
      car.vz = Math.cos(car.heading) * 50;
      for (let i = 0; i < 300 && !log.includes('wallHit'); i++) stepCar(car, press(), comet, straight, DT, bus);
      expect(log).toEqual(['wallHit']);
      expect(car.vx).toBeGreaterThan(0); // Right of travel is -x here, so +x is back toward the road.
      expect(car.glam).toBeCloseTo(0.5 - comet.glamWallLoss);
      return ground(car);
    };
    const glancing = hit(0.15);
    const heavy = hit(0.6);
    expect(glancing).toBeGreaterThan(40);
    expect(heavy).toBeLessThan(glancing - 5);
  });

  it.each([0, 1, -1])('drives free from nose-first against the wall (steer %i)', (steer) => {
    const car = createCar(straight, 100);
    car.heading -= Math.PI / 2;
    car.x = -(8 - comet.halfWidth);
    drive(car, 1.5, press({ throttle: 1, steer }), straight);
    expect(ground(car)).toBeGreaterThan(8);
  });

  it('leaning on a wall at full lock costs speed without grinding to a crawl', () => {
    const car = carAt(straight, 50);
    drive(car, 5, press({ throttle: 1, steer: 1 }), straight);
    expect(ground(car)).toBeGreaterThan(comet.maxSpeed * 0.5);
    expect(ground(car)).toBeLessThan(comet.maxSpeed * 0.8);
  });

  it('recovers quickly from a fast, steep hit', () => {
    const car = carAt(straight, 45);
    car.heading -= 1.2;
    car.vx = Math.sin(car.heading) * 45;
    car.vz = Math.cos(car.heading) * 45;
    drive(car, 2.5, press({ throttle: 1 }), straight);
    expect(car.progress).toBeGreaterThan(15);
    expect(car.speed).toBeGreaterThan(16);
  });

  it('never escapes or overspeeds over ten minutes of random input', () => {
    let seed = 1986;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const bus = new EventBus();
    const log = record(bus);
    const car = createCar(twisty);
    let worstEscape = -Infinity;
    let fastest = 0;
    for (let i = 0; i < 2400; i++) {
      const input = press({
        throttle: random() < 0.85 ? 1 : 0,
        brake: random() < 0.1 ? 1 : 0,
        steer: Math.floor(random() * 3) - 1,
        showtime: random() < 0.5,
      });
      drive(car, 0.25, input, twisty, bus, () => {
        const p = twisty.project(car.x, car.z, car.s);
        worstEscape = Math.max(worstEscape, Math.abs(p.lateral) - (p.sample.width / 2 - comet.halfWidth));
        fastest = Math.max(fastest, ground(car));
      });
    }
    expect(worstEscape).toBeLessThan(0.1);
    expect(fastest).toBeLessThan(comet.maxSpeed * comet.showtimeSpeed + comet.driftExitKick);
    const count = (type: keyof GameEvents) => log.filter((e) => e === type).length;
    expect(count('wallHit')).toBeGreaterThan(20);
    expect(count('driftStart')).toBeGreaterThan(5);
    expect(count('driftStart') - count('driftEnd')).toBe(car.drifting ? 1 : 0);
  });
});
