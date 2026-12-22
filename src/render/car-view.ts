import * as THREE from 'three';
import type { CarState } from '../car/types';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import { slipAngle } from './chase-camera';
import { Comet, type CometColors } from './comet';

/** Drawn size of a car, for keeping it out of the walls. */
const HALF_LENGTH = 2.1;
const HALF_WIDTH = 0.95;

/** One car on screen: puts the model where the sim says and leans it with what the car is doing. */
export class CarView {
  private comet: Comet;
  private lastSpeed = 0;
  private lean = 0;
  private dive = 0;

  constructor(colors: CometColors) {
    this.comet = new Comet(colors);
    this.root.matrixAutoUpdate = false;
  }

  get root(): THREE.Group {
    return this.comet.root;
  }

  /** The car is about to jump back to the grid. */
  reset(): void {
    this.lastSpeed = this.lean = this.dive = 0;
  }

  /** `showtime` is the strength of the Showtime glow, 0..1. */
  update(car: CarState, track: Track, look: { braking: boolean; showtime: number }, time: number, dt: number): void {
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
    this.root.matrix
      .makeBasis(left, up, forward)
      .setPosition(car.x + c.right.x * nudge, surfaceY(c, lateral), car.z + c.right.z * nudge);

    const accel = dt > 0 ? (car.speed - this.lastSpeed) / dt : 0;
    this.lastSpeed = car.speed;
    const ease = 1 - Math.exp(-9 * dt);
    const grip = Math.min(1, Math.abs(car.speed) / 25);
    this.lean += (-car.steer * 0.055 * grip - slip * 0.24 - this.lean) * ease;
    this.dive += (Math.max(-0.05, Math.min(0.06, -accel * 0.0028)) - this.dive) * ease;
    this.comet.update(
      {
        travel: car.speed * dt,
        steer: Math.max(-0.6, Math.min(0.6, -car.steer * 0.35 + slip * 0.8)),
        roll: this.lean,
        pitch: this.dive,
        yaw: -slip * 0.18,
        ...look,
      },
      time,
    );
  }
}
