import * as THREE from 'three';
import type { CarState } from '../car/types';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import { slipAngle } from './chase-camera';
import { WHEEL_RADIUS } from './comet';
import type { CarPose } from './fleet';

/** Drawn size of a car, for keeping it out of the walls. */
const HALF_LENGTH = 2.1;
const HALF_WIDTH = 0.95;

/** How one car sits on screen: puts it where the sim says and leans it with what the car is doing. */
export class CarView {
  readonly pose: CarPose = {
    root: new THREE.Matrix4(),
    steer: 0,
    roll: 0,
    pitch: 0,
    yaw: 0,
    spin: 0,
    braking: false,
    showtime: 0,
    distance: 0,
  };
  private lastSpeed = 0;

  /** The car is about to jump back to the grid. */
  reset(): void {
    this.lastSpeed = this.pose.roll = this.pose.pitch = this.pose.showtime = 0;
  }

  /** World position of a point given in the car's frame (x left, y up, z forward). */
  at(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.pose.root);
  }

  update(car: CarState, track: Track, braking: boolean, eye: THREE.Vector3, dt: number): void {
    const { pose } = this;
    const slip = slipAngle(car);
    const c = track.sampleAt(car.s);
    // Sit the car on the drawn road surface, banking and gradient included.
    const up = new THREE.Vector3(c.up.x, c.up.y, c.up.z);
    const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
    forward.addScaledVector(up, -forward.dot(up)).normalize();
    const left = new THREE.Vector3().crossVectors(up, forward);
    // The sim's wall contact ignores the car's length, so a yawed car is drawn nudged in until its corners clear.
    const across = Math.abs(forward.x * c.right.x + forward.z * c.right.z);
    const room = Math.max(0, c.width / 2 - HALF_LENGTH * across - HALF_WIDTH * Math.sqrt(Math.max(0, 1 - across * across)));
    const lateral = Math.max(-room, Math.min(room, car.lateral));
    const nudge = lateral - car.lateral;
    const y = surfaceY(c, lateral);
    pose.root.makeBasis(left, up, forward).setPosition(car.x + c.right.x * nudge, y, car.z + c.right.z * nudge);

    const accel = dt > 0 ? (car.speed - this.lastSpeed) / dt : 0;
    this.lastSpeed = car.speed;
    const ease = 1 - Math.exp(-9 * dt);
    const grip = Math.min(1, Math.abs(car.speed) / 25);
    pose.roll += (-car.steer * 0.055 * grip - slip * 0.24 - pose.roll) * ease;
    pose.pitch += (Math.max(-0.05, Math.min(0.06, -accel * 0.0028)) - pose.pitch) * ease;
    pose.steer = Math.max(-0.6, Math.min(0.6, -car.steer * 0.35 + slip * 0.8));
    pose.yaw = -slip * 0.18;
    pose.spin = (pose.spin + (car.speed * dt) / WHEEL_RADIUS) % (Math.PI * 2);
    pose.braking = braking;
    pose.distance = Math.hypot(car.x - eye.x, y - eye.y, car.z - eye.z);

    const boosting = car.showtime > 0;
    pose.showtime += ((boosting ? 1 : 0) - pose.showtime) * (1 - Math.exp(-(boosting ? 12 : 5) * dt));
    if (pose.showtime < 0.002) pose.showtime = 0;
  }
}
