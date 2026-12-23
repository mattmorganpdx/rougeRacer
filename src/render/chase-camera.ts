import type { CarState } from '../car/types';
import { surfaceY } from '../track/query';
import type { CameraView } from '../core/options';
import type { Track } from '../track/types';
import { HEADROOM } from './road';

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

/** Metres behind the car and above the road. */
const VIEWS: Readonly<Record<CameraView, { back: number; up: number }>> = {
  standard: { back: 6.2, up: 2.5 },
  close: { back: 5, up: 1.95 },
  far: { back: 8.6, up: 3.5 },
};
/** Degrees that the view opens up by at top speed and in Showtime, and what is left of it for somebody who would rather it did not. */
const OPENING = 14;
const GENTLE = 0.3;
const WALL_MARGIN = 0.7;
const TELEPORT = 25;
/** How far the camera swings from the car's heading towards its direction of travel. */
const SLIP_FOLLOW = 0.8;

/** With a car on the player's bumper the camera moves up and in and tips down, to look over its roof instead of sitting inside it. */
const CROWDED = { up: 1.3, in: 0.5, down: 0.7 };
/** On the grid it stands back for a view of the field. */
const GRID = { up: 1, back: 2, fov: 7 };

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Radians from heading to velocity, positive when sliding to the car's left. 0 when nearly stopped or reversing. */
export function slipAngle(car: Pick<CarState, 'heading' | 'vx' | 'vz'>): number {
  const v = Math.hypot(car.vx, car.vz);
  if (v < 3) return 0;
  const slip = wrapAngle(Math.atan2(car.vx, car.vz) - car.heading);
  if (Math.abs(slip) > Math.PI / 2) return 0;
  return slip * Math.min(1, (v - 3) / 6);
}

const ramp = (from: number, to: number, v: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** 0..1: how far a car `behind` metres back and `aside` metres across from the player is into the camera's own space. */
export function crowding(behind: number, aside: number): number {
  return ramp(2.5, 4, behind) * (1 - ramp(8, 11, behind)) * (1 - ramp(1.7, 2.9, Math.abs(aside)));
}

/** Chase camera maths, free of Three.js. It hangs off the car by angle, so distance never jitters. */
export class ChaseCamera {
  private angle = 0;
  private fov = 62;
  private back = VIEWS.standard.back;
  private crowd = 0;
  private wide = 0;
  private last: { x: number; z: number } | null = null;
  readonly pose: CameraPose = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1, fov: 62 };

  /** Take effect at once after a `snap`, and otherwise as the car goes along. */
  view: CameraView = 'standard';
  /** Hardly changes the angle of view with the speed. */
  gentle = false;

  constructor(private track: Track) {}

  /** Start the next frame settled behind the car instead of easing there from wherever it was. */
  snap(): void {
    this.last = null;
  }

  /** The view is widest at `topSpeed`, m/s. `others` are the cars to keep out of. `onGrid` stands back for the start. */
  update(car: CarState, topSpeed: number, showtime: number, dt: number, others: readonly Pick<CarState, 'x' | 'z'>[] = [], onGrid = false): CameraPose {
    const target = car.heading + slipAngle(car) * SLIP_FOLLOW;
    const jumped = !this.last || Math.hypot(car.x - this.last.x, car.z - this.last.z) > TELEPORT;
    this.last = { x: car.x, z: car.z };
    const pace = Math.min(1, Math.max(0, car.speed) / topSpeed);
    const opening = this.gentle ? OPENING * GENTLE : OPENING;
    const { back: distance, up: height } = VIEWS[this.view];
    const fov = 60 + pace * opening + showtime * opening;
    const back = distance - pace * 0.5 + showtime * 0.5;
    if (jumped) {
      this.angle = target;
      this.fov = fov;
      this.back = back;
      this.wide = onGrid ? 1 : 0;
    } else {
      this.angle += wrapAngle(target - this.angle) * (1 - Math.exp(-7 * dt));
      this.fov += (fov - this.fov) * (1 - Math.exp(-5 * dt));
      this.back += (back - this.back) * (1 - Math.exp(-4 * dt));
      this.wide += ((onGrid ? 1 : 0) - this.wide) * (1 - Math.exp(-1.6 * dt));
    }

    const fx = Math.sin(this.angle);
    const fz = Math.cos(this.angle);
    const crowd = others.reduce((most, o) => {
      const [dx, dz] = [car.x - o.x, car.z - o.z];
      return Math.max(most, crowding(dx * fx + dz * fz, dx * fz - dz * fx));
    }, 0);
    this.crowd = jumped ? crowd : this.crowd + (crowd - this.crowd) * (1 - Math.exp(-7 * dt));
    const up = height + this.crowd * CROWDED.up + this.wide * GRID.up;
    const reach = this.back - this.crowd * CROWDED.in + this.wide * GRID.back;
    const p = this.pose;
    p.x = car.x - fx * reach;
    p.z = car.z - fz * reach;

    // Stay between the walls, and under the tunnel roof, whatever angle the car is at.
    const at = this.track.project(p.x, p.z, car.s);
    const limit = at.sample.width / 2 - WALL_MARGIN;
    const lateral = Math.max(-limit, Math.min(limit, at.lateral));
    p.x += at.sample.right.x * (lateral - at.lateral);
    p.z += at.sample.right.z * (lateral - at.lateral);
    const road = surfaceY(at.sample, lateral);
    p.y = Math.max(road + 1.2, Math.min(road + HEADROOM - 1.5, surfaceY(this.track.sampleAt(car.s), car.lateral) * 0.5 + road * 0.5 + up));

    const ahead = this.track.sampleAt(car.s + 9);
    p.tx = car.x + fx * 7;
    p.tz = car.z + fz * 7;
    p.ty = ahead.pos.y * 0.6 + car.y * 0.4 + 1 - this.crowd * CROWDED.down;
    p.fov = this.fov + this.wide * GRID.fov;
    return p;
  }
}
