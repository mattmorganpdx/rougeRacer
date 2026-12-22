import type { GameEvents } from '../core/events';
import type { Racer } from '../race/racers';
import { cameraEars, driverEars, placeSound } from './placement';

const REACH = { near: 8, far: 60 };
/** Rivals trading paint is scenery; the player's own knocks are news. */
const OTHERS = 0.6;
const FAINTEST = 0.06;

export interface Hit {
  /** 0..1 */
  strength: number;
  /** -1 left .. 1 right. */
  pan: number;
}

/** How a `contact` sounds from the player's seat, or null if it is too far off to hear. `racers` has the player first. */
export function contactHit(
  { a, b, speed }: Pick<GameEvents['contact'], 'a' | 'b' | 'speed'>,
  racers: readonly Readonly<Pick<Racer, 'id' | 'car'>>[],
): Hit | null {
  const [player] = racers;
  const one = racers.find((r) => r.id === a)?.car;
  const other = racers.find((r) => r.id === b)?.car;
  if (!one || !other) return null;
  const strength = Math.min(1, 0.25 + speed / 16);
  // From the driver's seat: the camera is far enough back to put a car alongside almost straight ahead.
  if (a === player.id) return { strength, pan: placeSound(driverEars(player.car), other, REACH).pan };

  const between = { x: (one.x + other.x) / 2, z: (one.z + other.z) / 2, vx: 0, vz: 0 };
  const { pan, gain } = placeSound(cameraEars(player.car), between, REACH);
  const heard = OTHERS * strength * gain;
  return heard < FAINTEST ? null : { strength: heard, pan };
}
