import { describe, expect, it } from 'vitest';
import { buildTrack } from '../track/build';
import { resolveContacts } from './contact';
import { createCar, stepCar } from './physics';
import { comet, duchess, minuet } from './specs';
import type { CarState } from './types';

/** Straight along +z from the start line. */
const track = buildTrack({
  id: 'test',
  name: 'Test', theme: '', song: '',
  laps: 1,
  defaultWidth: 16,
  startTime: 60,
  checkpointBonus: 0,
  checkpoints: [],
  nodes: [0, 500, 1000, 1500, 2000]
    .map((z) => ({ x: 0, y: 0, z }))
    .concat([{ x: 1000, y: 0, z: 2500 }, { x: 1000, y: 0, z: -500 }, { x: 0, y: 0, z: -500 }]),
});
const S = 1000;

function body(ahead: number, right: number, speed: number, mass = 1, yaw = 0) {
  const car = createCar(track, S + ahead, right);
  car.heading += yaw;
  car.vx = Math.sin(car.heading) * speed;
  car.vz = Math.cos(car.heading) * speed;
  car.speed = speed;
  return { car, spec: { ...comet, mass } };
}
const pick = ({ halfWidth, halfLength }: typeof comet) => ({ halfWidth, halfLength });
const momentum = (bodies: { car: CarState; spec: { mass: number } }[]) => bodies.reduce((sum, b) => sum + b.spec.mass * b.car.vz, 0);
const energy = (bodies: { car: CarState; spec: { mass: number } }[]) =>
  bodies.reduce((sum, b) => sum + b.spec.mass * (b.car.vx ** 2 + b.car.vz ** 2), 0);
const settle = (bodies: ReturnType<typeof body>[], steps = 60) => {
  for (let i = 0; i < steps; i++) resolveContacts(bodies, track);
};

describe('car contact', () => {
  it('leaves cars alone that do not touch', () => {
    const bodies = [body(0, 0, 50), body(2 * comet.halfLength + 0.01, 0, 20), body(0, 2 * comet.halfWidth + 0.01, 40)];
    const before = structuredClone(bodies);
    expect(resolveContacts(bodies, track)).toEqual([]);
    expect(bodies).toEqual(before);
  });

  it('passes speed forward when one car runs into the back of another', () => {
    const [behind, front] = [body(0, 0, 50), body(4, 0, 40)];
    const [p, e] = [momentum([behind, front]), energy([behind, front])];
    const [contact] = resolveContacts([behind, front], track);
    expect(contact).toMatchObject({ a: 0, b: 1 });
    expect(contact.speed).toBeCloseTo(10, 1);
    expect(behind.car.vz).toBeLessThan(front.car.vz);
    expect(behind.car.vz).toBeGreaterThan(40);
    expect(momentum([behind, front])).toBeCloseTo(p);
    expect(energy([behind, front])).toBeLessThanOrEqual(e);
    expect(front.car.progress - behind.car.progress + 4).toBeCloseTo(2 * comet.halfLength, 1);
    expect(front.car.speed).toBeCloseTo(front.car.vz, 1);
  });

  it('happens where the bodies meet, whatever the two of them measure', () => {
    const [short, long] = [body(0, 0, 40), body(4, 0, 40)];
    short.spec = { ...short.spec, ...pick(minuet) };
    long.spec = { ...long.spec, ...pick(duchess) };
    const reach = minuet.halfLength + duchess.halfLength;
    expect(reach).toBeCloseTo(4.05);
    settle([short, long]);
    expect(long.car.progress - short.car.progress + 4).toBeCloseTo(reach, 2);
    const beside = [body(0, 0, 40), body(0, 1.8, 40)];
    beside[0].spec = { ...beside[0].spec, ...pick(minuet) };
    beside[1].spec = { ...beside[1].spec, ...pick(minuet) };
    expect(resolveContacts(beside, track)).toEqual([]);
  });

  it('pushes cars apart sideways without turning them', () => {
    const [a, b] = [body(0, 0, 40), body(1, 1.5, 40)];
    const headings = [a.car.heading, b.car.heading];
    resolveContacts([a, b], track);
    expect(b.car.lateral - a.car.lateral).toBeCloseTo(2 * comet.halfWidth, 2);
    expect(a.car.lateral).toBeCloseTo(-0.2, 2);
    expect([a.car.heading, b.car.heading]).toEqual(headings);
    expect(a.car.vz).toBeCloseTo(40, 3);
  });

  it('blames the car that ran into the other', () => {
    const by = (...bodies: ReturnType<typeof body>[]) => resolveContacts(bodies, track)[0].by;
    /** A car going sideways as well as forwards; positive is to the right. */
    const veering = (ahead: number, right: number, across: number) => {
      const made = body(ahead, right, 40);
      // Right of +z is -x.
      made.car.vx = -across;
      return made;
    };
    expect(by(body(0, 0, 50), body(4, 0, 40))).toBe(0);
    expect(by(body(4, 0, 40), body(0, 0, 50))).toBe(1);
    expect(by(body(0, 0, 50), body(4, 0, 0))).toBe(0);
    expect(by(veering(0, 0, 0), veering(0.5, 1.8, -4))).toBe(1);
    expect(by(veering(0, 0, 4), veering(0.5, 1.8, 0))).toBe(0);
    expect(by(veering(0, 0, 2), veering(0, 1.8, -2))).toBeNull();
    expect(by(body(0, 0, 40), body(1, 1.5, 40))).toBeNull();
  });

  it('moves the heavier car less', () => {
    const [light, heavy] = [body(0, 0, 50, 1), body(4, 0, 40, 1.5)];
    resolveContacts([light, heavy], track);
    expect(50 - light.car.vz).toBeCloseTo(1.5 * (heavy.car.vz - 40));
    expect(-light.car.progress).toBeCloseTo(1.5 * heavy.car.progress);
  });

  it('gives the same answer whichever way round the cars are listed', () => {
    const make = () => [body(0, 0, 50, 1, 0.2), body(3, 1, 40, 1.4, -0.3), body(2, -1.2, 45, 0.85)];
    const [forwards, backwards] = [make(), make()];
    resolveContacts(forwards, track);
    resolveContacts([...backwards].reverse(), track);
    forwards.forEach(({ car }, i) => {
      for (const key of ['x', 'z', 'vx', 'vz', 'progress'] as const) expect(backwards[i].car[key]).toBeCloseTo(car[key], 9);
    });
  });

  it('cannot pin a car against a wall, however hard the other one leans', () => {
    const [car, bully] = [body(0, 7.05, 40), body(0, 5.1, 40, 1.4)];
    const drive = ({ car: c, spec }: typeof car, steer: number) => stepCar(c, { throttle: 1, brake: 0, steer, showtime: false }, spec, track, 1 / 60);
    let time = 0;
    for (; time < 5 && car.car.lateral > 5; time += 1 / 60) {
      drive(car, -1);
      drive(bully, 1);
      resolveContacts([car, bully], track);
    }
    expect(time).toBeLessThan(2);
  });

  it.each([
    ['in exactly the same place', () => [body(0, 0, 30), body(0, 0, 30)]],
    ['one straight behind the other, overlapping deeply', () => [body(0, 0, 30), body(1, 0, 20)]],
    ['crossed', () => [body(0, 0, 30), body(0.3, 0, 30, 1, Math.PI / 2)]],
    ['piled up against a wall', () => [body(0, 7, 30), body(0.5, 6.5, 30), body(1, 6, 30), body(-1, 6.8, 30)]],
  ])('separates cars %s', (_, make) => {
    const bodies = make();
    settle(bodies);
    for (const { car, spec } of bodies) {
      expect(Object.values(car).filter((v) => typeof v === 'number' && !Number.isFinite(v))).toEqual([]);
      expect(Math.abs(car.lateral)).toBeLessThanOrEqual(8 - spec.halfWidth + 1e-6);
    }
    const left = structuredClone(bodies);
    resolveContacts(bodies, track);
    bodies.forEach(({ car }, i) => expect(Math.hypot(car.x - left[i].car.x, car.z - left[i].car.z)).toBeLessThan(0.05));
  });
});
