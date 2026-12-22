import { describe, expect, it } from 'vitest';
import { createCar } from '../car/physics';
import type { CarState } from '../car/types';
import { buildTrack } from '../track/build';
import { surfaceY } from '../track/query';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { ChaseCamera, slipAngle } from './chase-camera';
import { TUNNEL_CEILING } from './road';

const track = buildTrack(neonBoardwalk);
const DT = 1 / 60;

function moving(s: number, slip = 0, speed = 40): CarState {
  const car = createCar(track, s);
  const travel = car.heading;
  car.vx = Math.sin(travel) * speed;
  car.vz = Math.cos(travel) * speed;
  car.heading = travel - slip;
  car.speed = speed * Math.cos(slip);
  return car;
}

describe('slipAngle', () => {
  it('is positive when the nose points right of travel, like CarState.driftAngle', () => {
    expect(slipAngle(moving(50, 0.5))).toBeCloseTo(0.5);
    expect(slipAngle(moving(50, -0.5))).toBeCloseTo(-0.5);
  });

  it('is zero at rest and in reverse', () => {
    expect(slipAngle(createCar(track))).toBe(0);
    expect(slipAngle(moving(50, Math.PI))).toBe(0);
  });
});

describe('ChaseCamera', () => {
  it('stays between the walls and under the tunnel roof all round the lap, even sideways', () => {
    for (const slip of [-0.8, 0, 0.8]) {
      const cam = new ChaseCamera(track);
      for (let s = 0; s < track.length; s += 1) {
        const car = moving(s, slip);
        const p = cam.update(car, 0, DT);
        const at = track.project(p.x, p.z, car.s);
        expect(Math.abs(at.lateral)).toBeLessThan(at.sample.width / 2 - 0.4);
        const height = p.y - surfaceY(at.sample, at.lateral);
        expect(height).toBeGreaterThan(1);
        expect(height).toBeLessThan(TUNNEL_CEILING - 1);
      }
    }
  });

  it('settles between heading and direction of travel in a drift, so the flank shows', () => {
    const cam = new ChaseCamera(track);
    const slip = 0.6;
    const car = moving(60, slip);
    let p = cam.update(moving(60), 0, DT);
    for (let i = 0; i < 120; i++) p = cam.update(car, 0, DT);
    const view = Math.atan2(car.x - p.x, car.z - p.z);
    expect(view - car.heading).toBeGreaterThan(slip * 0.5);
    expect(view - car.heading).toBeLessThan(slip);
  });

  it('cuts instead of sweeping across the map when the car is reset', () => {
    const cam = new ChaseCamera(track);
    cam.update(moving(track.length / 2), 0, DT);
    const car = createCar(track);
    const p = cam.update(car, 0, DT);
    expect((car.x - p.x) * Math.sin(car.heading) + (car.z - p.z) * Math.cos(car.heading)).toBeGreaterThan(5);
  });

  it('widens with speed and again for Showtime', () => {
    const fov = (speed: number, show: number) => new ChaseCamera(track).update(moving(50, 0, speed), show, DT).fov;
    expect(fov(60, 0)).toBeGreaterThan(fov(5, 0) + 8);
    expect(fov(60, 1)).toBeGreaterThan(fov(60, 0) + 8);
  });
});
