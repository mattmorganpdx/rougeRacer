import type { EventBus } from '../core/events';
import type { Track } from '../track/types';
import type { CarInput, CarSpec, CarState } from './types';

export function createCar(track: Track, startS = 0): CarState {
  const c = track.sampleAt(startS);
  return {
    x: c.pos.x,
    y: c.pos.y,
    z: c.pos.z,
    heading: Math.atan2(c.tangent.x, c.tangent.z),
    vx: 0,
    vz: 0,
    speed: 0,
    steer: 0,
    s: c.s,
    lateral: 0,
    progress: 0,
    drifting: false,
    driftAngle: 0,
    glam: 0,
    showtime: 0,
  };
}

/**
 * Advance the car one fixed step. Skeleton model: grip driving and walls only.
 * Drift, Glam and Showtime are specified in docs/GDD.md §3 and not yet implemented.
 */
export function stepCar(car: CarState, input: CarInput, spec: CarSpec, track: Track, dt: number, bus?: EventBus): void {
  car.steer += (input.steer - car.steer) * Math.min(1, dt * 10);

  const speed0 = car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading);
  const steerFalloff = 1 / (1 + Math.abs(speed0) / 40);
  car.heading -= car.steer * spec.steerRate * steerFalloff * Math.min(1, Math.abs(speed0) / 5) * Math.sign(speed0 || 1) * dt;

  // Split velocity into along-heading and sideways parts: engine and brakes act on the first, grip kills the second.
  const nfx = Math.sin(car.heading);
  const nfz = Math.cos(car.heading);
  let speed = car.vx * nfx + car.vz * nfz;
  let slide = car.vx * nfz - car.vz * nfx;

  speed += input.throttle * spec.accel * Math.max(0, 1 - speed / spec.maxSpeed) * dt;
  speed -= input.brake * spec.brake * dt;
  speed -= (0.4 + 0.004 * speed * speed) * Math.sign(speed) * dt;
  if (!input.throttle && !input.brake && Math.abs(speed) < 0.2) speed = 0;
  speed = Math.max(-spec.maxSpeed * 0.25, speed);
  slide *= Math.max(0, 1 - spec.grip * dt);

  car.vx = nfx * speed + nfz * slide;
  car.vz = nfz * speed - nfx * slide;
  car.speed = speed;

  car.x += car.vx * dt;
  car.z += car.vz * dt;

  let p = track.project(car.x, car.z, car.s);
  const limit = p.sample.width / 2 - spec.halfWidth;
  if (Math.abs(p.lateral) > limit) {
    const side = Math.sign(p.lateral);
    const over = Math.abs(p.lateral) - limit;
    const r = p.sample.right;
    car.x -= r.x * over * side;
    car.z -= r.z * over * side;
    const vOut = (car.vx * r.x + car.vz * r.z) * side;
    if (vOut > 0) {
      car.vx -= r.x * vOut * side * 1.3;
      car.vz -= r.z * vOut * side * 1.3;
      car.vx *= 0.97;
      car.vz *= 0.97;
      if (vOut > 3) bus?.emit('wallHit', { speed: vOut });
    }
    p = track.project(car.x, car.z, p.s);
  }

  let ds = p.s - car.s;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  car.progress += ds;
  car.s = p.s;
  car.lateral = p.lateral;
  car.y = p.sample.pos.y;
  car.driftAngle = Math.atan2(car.vx * nfz - car.vz * nfx, car.vx * nfx + car.vz * nfz);
}
