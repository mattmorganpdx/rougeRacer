import { describe, expect, it } from 'vitest';
import type { CarState } from '../car/types';
import { type Body, cameraEars, dopplerRatio, driverEars, falloff, placeSound } from './placement';

const REACH = { near: 8, far: 70 };

/** Travelling along its heading at `speed` unless told otherwise. */
const car = (heading: number, speed = 50, over: Partial<CarState> = {}) =>
  ({ x: 0, z: 0, vx: Math.sin(heading) * speed, vz: Math.cos(heading) * speed, heading, speed, ...over }) as CarState;

/** `ahead` and `right` of a car at the origin pointing along `heading`, as the sim has it: right is heading - 90°. */
const beside = (heading: number, ahead: number, right: number): Body => ({
  x: Math.sin(heading) * ahead - Math.cos(heading) * right,
  z: Math.cos(heading) * ahead + Math.sin(heading) * right,
  vx: 0,
  vz: 0,
});

describe('pan', () => {
  it('puts a car on the side it is on, whichever way the player points', () => {
    for (const heading of [0, 1, 2.5, -2]) {
      const ear = driverEars(car(heading));
      expect(placeSound(ear, beside(heading, 0, 3), REACH).pan).toBeGreaterThan(0.6);
      expect(placeSound(ear, beside(heading, 0, -3), REACH).pan).toBeLessThan(-0.6);
      expect(placeSound(ear, beside(heading, 20, 0), REACH).pan).toBeCloseTo(0);
      expect(placeSound(ear, beside(heading, -20, 0), REACH).pan).toBeCloseTo(0);
    }
  });

  it('is never hard over, and swings through the middle rather than jumping', () => {
    const ear = driverEars(car(0));
    let last = placeSound(ear, beside(0, 0, -30), REACH).pan;
    for (let right = -30; right <= 30; right += 0.1) {
      const { pan } = placeSound(ear, beside(0, 0, right), REACH);
      expect(Math.abs(pan)).toBeLessThan(0.9);
      expect(Math.abs(pan - last)).toBeLessThan(0.1);
      last = pan;
    }
  });
});

describe('cameraEars', () => {
  it('sits behind the car', () => {
    const ear = cameraEars(car(0));
    expect(ear.z).toBeLessThan(-5);
    expect(ear.x).toBeCloseTo(0);
  });

  it('follows the slide in a drift, but not the car rolling backwards', () => {
    const nose = 0.6;
    const sliding = cameraEars(car(nose, 40, { vx: 0, vz: 40 }));
    const angle = Math.atan2(sliding.fx, sliding.fz);
    expect(angle).toBeGreaterThan(0);
    expect(angle).toBeLessThan(nose / 2);
    const reversing = cameraEars(car(nose, -8));
    expect(Math.atan2(reversing.fx, reversing.fz)).toBeCloseTo(nose);
  });

  it('takes the short way round when heading and travel straddle ±π', () => {
    const ear = cameraEars(car(Math.PI + 0.1, 40, { vx: Math.sin(-Math.PI - 0.1) * 40, vz: Math.cos(-Math.PI - 0.1) * 40 }));
    expect(ear.fz).toBeLessThan(-0.99);
  });
});

describe('falloff', () => {
  it('is full close up, only ever drops, and reaches zero without a step', () => {
    expect(falloff(0, REACH)).toBe(1);
    expect(falloff(REACH.near, REACH)).toBeGreaterThan(0.95);
    let last = 1;
    for (let d = 0; d <= 80; d += 0.5) {
      const g = falloff(d, REACH);
      expect(g).toBeLessThanOrEqual(last);
      last = g;
    }
    expect(falloff(REACH.far - 0.5, REACH)).toBeLessThan(0.001);
    expect(falloff(REACH.far, REACH)).toBe(0);
    expect(falloff(500, REACH)).toBe(0);
  });
});

describe('Doppler', () => {
  it('leaves the pitch alone at a constant distance, raises it closing and lowers it separating', () => {
    expect(dopplerRatio(0)).toBe(1);
    expect(dopplerRatio(-10)).toBeGreaterThan(1.05);
    expect(dopplerRatio(10)).toBeLessThan(0.95);
  });

  it('stays within limits however fast, including past the speed of sound', () => {
    for (const v of [60, 130, 400, 1e6]) {
      expect(dopplerRatio(-v)).toBeCloseTo(1.2);
      expect(dopplerRatio(v)).toBeCloseTo(1 / 1.2);
    }
  });

  it('drops smoothly by a semitone or more as a rival goes by', () => {
    const player = car(0, 50);
    const ear = driverEars(player);
    const at = (ahead: number) => placeSound(ear, { ...beside(0, ahead, 2.5), vx: 0, vz: 58 }, REACH).doppler;
    expect(12 * Math.log2(at(-30) / at(30))).toBeGreaterThan(1);
    let last = at(-30);
    for (let ahead = -30; ahead <= 30; ahead += 58 / 60 / 7) {
      expect(at(ahead)).toBeLessThanOrEqual(last + 1e-12);
      expect(last - at(ahead)).toBeLessThan(0.01);
      last = at(ahead);
    }
  });

  it('hears nothing special in a pack running at one speed', () => {
    const ear = cameraEars(car(0.7, 55));
    const rival = { ...beside(0.7, 12, 4), vx: ear.vx, vz: ear.vz };
    expect(placeSound(ear, rival, REACH).doppler).toBe(1);
  });
});
