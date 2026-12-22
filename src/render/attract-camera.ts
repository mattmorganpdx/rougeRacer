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

/** The title screen's view: the car waiting on the grid at `gridS`, then cuts to flights around the circuit. */
export function attractPose(track: Track, time: number, gridS: number): CameraPose {
  const shot = Math.floor(time / SHOT) % (FLIGHTS.length + 1);
  const t = time % SHOT;
  return shot === 0 ? beautyShot(track, t, gridS) : flight(track, FLIGHTS[shot - 1], t);
}

/** Creeping round the tail of the car, which is last on the grid and kept low and right, clear of the logo and menu. */
function beautyShot(track: Track, t: number, gridS: number): CameraPose {
  const c = track.sampleAt(gridS);
  const angle = Math.atan2(c.tangent.x, c.tangent.z) + Math.PI + 0.55 - t * 0.04;
  const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
  const [back, aside] = [10.5, 4.6];
  return {
    x: c.pos.x + dx * back,
    y: c.pos.y + 1.3 + t * 0.05,
    z: c.pos.z + dz * back,
    tx: c.pos.x - dz * aside,
    ty: c.pos.y + 3.1,
    tz: c.pos.z + dx * aside,
    fov: 46,
  };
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
