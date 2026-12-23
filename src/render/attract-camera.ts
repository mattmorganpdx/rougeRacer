import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import type { CameraPose } from './chase-camera';
import type { Flight } from './themes/types';

/** Seconds each shot is held. */
const SHOT = 7;

/** The title screen's view: the field waiting on the grid, the player at `gridS`, then cuts to flights around the circuit. */
export function attractPose(track: Track, flights: readonly Flight[], time: number, gridS: number): CameraPose {
  const shot = Math.floor(time / SHOT) % (flights.length + 1);
  const t = time % SHOT;
  return shot === 0 ? gridShot(track, t, gridS) : flight(track, flights[shot - 1], t);
}

/** The view behind the venue screen: the flights alone. */
export function previewPose(track: Track, flights: readonly Flight[], time: number): CameraPose {
  return flight(track, flights[Math.floor(time / SHOT) % flights.length], time % SHOT);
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

function flight(track: Track, { at, speed, height, lateral }: Flight, t: number): CameraPose {
  const s = (track.def.reversed ? 1 - at : at) * track.length + speed * t;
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
