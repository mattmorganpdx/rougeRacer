import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import type { CameraPose } from './chase-camera';

/** Seconds, less than the countdown's three so that the player has settled in by GO. */
export const PAN_TIME = 2.4;
/** Where the pan starts: metres ahead of the player, metres in from the right-hand wall, metres up. */
const START = { ahead: 30, inset: 1.3, height: 1.5 };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** `t` seconds into the countdown: pulling back down the grid from beside the front rows until it lands on `end`, the chase view. */
export function gridPan(track: Track, t: number, gridS: number, end: CameraPose): CameraPose {
  const u = Math.min(1, Math.max(0, t / PAN_TIME));
  const k = u * u * (3 - 2 * u);
  if (k === 1) return end;
  const last = track.project(end.x, end.z, gridS);
  let behind = last.s - gridS;
  behind -= Math.round(behind / track.length) * track.length;

  const c = track.sampleAt(gridS + mix(START.ahead, behind, k));
  const lateral = mix(c.width / 2 - START.inset, last.lateral, k);
  const height = mix(START.height, end.y - surfaceY(last.sample, last.lateral), k);
  const look = track.sampleAt(gridS + START.ahead + 13);
  return {
    x: c.pos.x + c.right.x * lateral,
    y: surfaceY(c, lateral) + height,
    z: c.pos.z + c.right.z * lateral,
    tx: mix(look.pos.x, end.tx, k),
    ty: mix(look.pos.y + 0.9, end.ty, k),
    tz: mix(look.pos.z, end.tz, k),
    fov: mix(58, end.fov, k),
  };
}
