import { DRIFT_STEER, PEDAL_ON } from '../car/physics';
import type { CarInput, CarSpec, CarState } from '../car/types';
import { curvatureAt } from '../track/inspect';
import type { Track } from '../track/types';
import type { CreateDriver, Driver, DriverContext } from './types';

/** Fraction of the car's cornering ability used at pace 0 and at pace 1. */
const CORNERING = [0.75, 1.25] as const;
/** Fraction of the brakes it plans to use, so that it can catch up when late. */
const PLANNED_BRAKING = 0.6;
/** Too fast by more than this gets the brakes, m/s; by less, `TRIM`. */
const BRAKE_EXCESS = 2;
/** Slows gently without counting as a lift, which would arm a drift. */
const TRIM = { throttle: PEDAL_ON, brake: PEDAL_ON - 0.02 };
/** As much throttle as still counts as a lift. Roughly holds the car's speed through a tight corner. */
const FEATHER = PEDAL_ON - 0.01;
/** Seconds it steers ahead of the car, to allow for the delay before the car answers. */
const ANTICIPATION = 0.12;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A stub: follows the centreline, slows for corners, never drifts, and does not see other cars. */
export const createDriver: CreateDriver = (profile, spec, track) => {
  const cornering = CORNERING[0] + (CORNERING[1] - CORNERING[0]) * profile.pace;
  return new LineFollower(spec, track, speedLimits(spec, track, cornering));
};

class LineFollower implements Driver {
  constructor(
    private spec: CarSpec,
    private track: Track,
    private limits: readonly number[],
  ) {}

  update({ self: { car } }: DriverContext): CarInput {
    const limit = this.limits[Math.floor(car.s / this.track.sampleSpacing) % this.limits.length];
    const excess = car.speed - limit;
    const { throttle, brake } = excess > BRAKE_EXCESS ? { throttle: 0, brake: 1 } : excess > 0 ? TRIM : { throttle: 1, brake: 0 };
    const steer = clamp(this.steer(car), -1, 1);
    // Just after braking, power with the wheel turned this far would start a drift.
    const armed = car.driftReady > 0 && Math.abs(steer) > DRIFT_STEER;
    return { throttle: armed ? Math.min(throttle, FEATHER) : throttle, brake, steer, showtime: false };
  }

  reset(): void {}

  /** Aim at a point up the road and turn the wheel for the arc that passes through it. */
  private steer(car: Readonly<CarState>): number {
    const { spec } = this;
    const v = Math.hypot(car.vx, car.vz);
    const { pos } = this.track.sampleAt(car.s + v * ANTICIPATION + clamp(v * 0.42, 9, 26));
    const [dx, dz] = [pos.x - car.x - car.vx * ANTICIPATION, pos.z - car.z - car.vz * ANTICIPATION];
    /** Where the car will be heading once the slide it has now has pulled it round. */
    const course = (v > 3 ? Math.atan2(car.vx, car.vz) : car.heading) - spec.grip * Math.sin(car.driftAngle) * ANTICIPATION;
    const bearing = wrapAngle(course - Math.atan2(dx, dz));
    /** Radians per second the path has to bend to the right. */
    const need = (2 * Math.sin(bearing) * Math.max(v, 3)) / Math.hypot(dx, dz);
    return (need * (1 + v / spec.steerFalloffSpeed)) / spec.steerRate + (need / spec.grip - car.driftAngle) * 1.2;
  }
}

/** Speed to be doing at each track sample to make every corner ahead. */
function speedLimits(spec: CarSpec, track: Track, cornering: number): number[] {
  const n = track.samples.length;
  const limits = track.samples.map((_, i) => {
    const bend = Math.max(...[-1, 0, 1].map((d) => Math.abs(curvatureAt(track, (i + d + n) % n))));
    // Speed v on a bend of curvature k needs k·v rad/s of yaw, and full lock gives steerRate / (1 + v / falloff).
    const k = bend / (spec.steerRate * cornering * (1 - spec.understeer));
    const f = spec.steerFalloffSpeed;
    return k > 0 ? Math.min(spec.maxSpeed * 2, (Math.sqrt(1 + 4 / (k * f)) - 1) * (f / 2)) : spec.maxSpeed * 2;
  });
  // Twice round, so that braking for the first corner carries back over the start line.
  for (let i = 2 * n - 1; i >= 0; i--) {
    const next = limits[(i + 1) % n];
    limits[i % n] = Math.min(limits[i % n], Math.sqrt(next * next + 2 * PLANNED_BRAKING * spec.brake * track.sampleSpacing));
  }
  return limits;
}
