import type { CarState } from '../car/types';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import type { CameraPose } from './chase-camera';

/** Seconds each shot is held. */
const SHOT = 7;

/** Camera flights along the road: where they start (lap fraction), how fast, how high and how far off-centre. */
const FLIGHTS = [
  { at: 0.12, speed: 16, height: 6, lateral: -3 },
  { at: 0.335, speed: 14, height: 3.2, lateral: 2 },
  { at: 0.42, speed: 12, height: 5, lateral: -4 },
  { at: 0.55, speed: 13, height: 6.5, lateral: 3 },
  { at: 0.78, speed: 15, height: 8, lateral: 0 },
];

/** The title screen's view: the field waiting on the grid, the player at `gridS`, then cuts to flights around the circuit. */
export function attractPose(track: Track, time: number, gridS: number): CameraPose {
  const shot = Math.floor(time / SHOT) % (FLIGHTS.length + 1);
  const t = time % SHOT;
  return shot === 0 ? gridShot(track, t, gridS) : flight(track, FLIGHTS[shot - 1], t);
}

/**
 * Low by the right-hand wall and drawing back from the grid, with the field strung out across the foot of the screen: the
 * player's car, last on the grid, in the near corner and the rest beyond it. The horizon sits below the logo and menu.
 */
function gridShot(track: Track, t: number, gridS: number): CameraPose {
  const c = track.sampleAt(gridS - 6.8 - t * 0.2);
  const lateral = c.width / 2 - 1;
  const angle = Math.atan2(c.tangent.x, c.tangent.z) + 0.42 - t * 0.008;
  const y = surfaceY(c, lateral) + 2;
  return {
    x: c.pos.x + c.right.x * lateral,
    y,
    z: c.pos.z + c.right.z * lateral,
    tx: c.pos.x + c.right.x * lateral + Math.sin(angle) * 20,
    ty: y + 3.7,
    tz: c.pos.z + c.right.z * lateral + Math.cos(angle) * 20,
    fov: 48,
  };
}

/** Seconds for the select screen's camera to swing across the front of the car and back, and how far, in radians. */
const SWING_TIME = 16;
const SWING = 0.45;

/** The select screen's view: the player's car where it is parked, three-quarters on and a little above the middle of the picture. */
export function selectPose(track: Track, time: number, car: Pick<CarState, 's' | 'x' | 'y' | 'z' | 'heading'>): CameraPose {
  const angle = car.heading - 0.6 + Math.sin((time / SWING_TIME) * Math.PI * 2) * SWING;
  const [x, z] = [car.x + Math.sin(angle) * 6, car.z + Math.cos(angle) * 6];
  const { sample, lateral } = track.project(x, z, car.s);
  return { x, y: surfaceY(sample, lateral) + 1.5, z, tx: car.x, ty: car.y + 0.05, tz: car.z, fov: 50 };
}

function flight(track: Track, { at, speed, height, lateral }: (typeof FLIGHTS)[number], t: number): CameraPose {
  const s = at * track.length + speed * t;
  const from = track.sampleAt(s);
  const to = track.sampleAt(s + 34);
  return {
    x: from.pos.x + from.right.x * lateral,
    y: surfaceY(from, lateral) + height,
    z: from.pos.z + from.right.z * lateral,
    tx: to.pos.x,
    ty: to.pos.y + 2,
    tz: to.pos.z,
    fov: 62,
  };
}
