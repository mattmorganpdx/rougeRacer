import { describe, expect, it } from 'vitest';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { createCar, stepCar } from './physics';
import { comet } from './specs';

const track = buildTrack(neonBoardwalk);
const idle = { throttle: 0, brake: 0, steer: 0, showtime: false };

describe('stepCar', () => {
  it('accelerates forward along the track', () => {
    const car = createCar(track);
    for (let i = 0; i < 180; i++) stepCar(car, { ...idle, throttle: 1 }, comet, track, 1 / 60);
    expect(car.speed).toBeGreaterThan(20);
    expect(car.progress).toBeGreaterThan(30);
  });

  it('stays inside the walls with the steering held over', () => {
    const car = createCar(track);
    for (let i = 0; i < 600; i++) {
      stepCar(car, { ...idle, throttle: 1, steer: 1 }, comet, track, 1 / 60);
      const half = track.sampleAt(car.s).width / 2;
      expect(Math.abs(car.lateral)).toBeLessThanOrEqual(half - comet.halfWidth + 0.25);
    }
  });

  it('steering right turns right', () => {
    const car = createCar(track);
    const h0 = car.heading;
    for (let i = 0; i < 60; i++) stepCar(car, { ...idle, throttle: 1, steer: 1 }, comet, track, 1 / 60);
    expect(car.heading).toBeLessThan(h0);
    expect(car.lateral).toBeGreaterThan(0);
  });
});
