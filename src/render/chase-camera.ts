import type { CarState } from '../car/types';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import { TUNNEL_CEILING } from './road';

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  /** Vertical, degrees. */
  fov: number;
}

/** m/s at which the view is widest. */
export const TOP_SPEED = 58;
const DISTANCE = 6.2;
const HEIGHT = 2.5;
const WALL_MARGIN = 0.7;
const TELEPORT = 25;
/** How far the camera swings from the car's heading towards its direction of travel. */
const SLIP_FOLLOW = 0.8;

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Radians from heading to velocity, positive when sliding to the car's left. 0 when nearly stopped or reversing. */
export function slipAngle(car: Pick<CarState, 'heading' | 'vx' | 'vz'>): number {
  const v = Math.hypot(car.vx, car.vz);
  if (v < 3) return 0;
  const slip = wrapAngle(Math.atan2(car.vx, car.vz) - car.heading);
  if (Math.abs(slip) > Math.PI / 2) return 0;
  return slip * Math.min(1, (v - 3) / 6);
}

/** Chase camera maths, free of Three.js. It hangs off the car by angle, so distance never jitters. */
export class ChaseCamera {
  private angle = 0;
  private fov = 62;
  private back = DISTANCE;
  private last: { x: number; z: number } | null = null;
  readonly pose: CameraPose = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1, fov: 62 };

  constructor(private track: Track) {}

  /** Start the next frame settled behind the car instead of easing there from wherever it was. */
  snap(): void {
    this.last = null;
  }

  update(car: CarState, showtime: number, dt: number): CameraPose {
    const target = car.heading + slipAngle(car) * SLIP_FOLLOW;
    const jumped = !this.last || Math.hypot(car.x - this.last.x, car.z - this.last.z) > TELEPORT;
    this.last = { x: car.x, z: car.z };
    const speed = Math.max(0, car.speed);
    const fov = 60 + Math.min(1, speed / TOP_SPEED) * 14 + showtime * 14;
    const back = DISTANCE - Math.min(1, speed / TOP_SPEED) * 0.5 + showtime * 0.5;
    if (jumped) {
      this.angle = target;
      this.fov = fov;
      this.back = back;
    } else {
      this.angle += wrapAngle(target - this.angle) * (1 - Math.exp(-7 * dt));
      this.fov += (fov - this.fov) * (1 - Math.exp(-5 * dt));
      this.back += (back - this.back) * (1 - Math.exp(-4 * dt));
    }

    const fx = Math.sin(this.angle);
    const fz = Math.cos(this.angle);
    const p = this.pose;
    p.x = car.x - fx * this.back;
    p.z = car.z - fz * this.back;

    // Stay between the walls, and under the tunnel roof, whatever angle the car is at.
    const at = this.track.project(p.x, p.z, car.s);
    const limit = at.sample.width / 2 - WALL_MARGIN;
    const lateral = Math.max(-limit, Math.min(limit, at.lateral));
    p.x += at.sample.right.x * (lateral - at.lateral);
    p.z += at.sample.right.z * (lateral - at.lateral);
    const road = surfaceY(at.sample, lateral);
    p.y = Math.max(road + 1.2, Math.min(road + TUNNEL_CEILING - 1.5, surfaceY(this.track.sampleAt(car.s), car.lateral) * 0.5 + road * 0.5 + HEIGHT));

    const ahead = this.track.sampleAt(car.s + 9);
    p.tx = car.x + fx * 7;
    p.tz = car.z + fz * 7;
    p.ty = ahead.pos.y * 0.6 + car.y * 0.4 + 1.0;
    p.fov = this.fov;
    return p;
  }
}
