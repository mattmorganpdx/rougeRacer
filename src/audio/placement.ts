import type { CarState } from '../car/types';

/** Metres the chase camera hangs behind the car. */
const CAMERA_BACK = 6.2;
/** How far the camera swings from the car's heading towards its direction of travel. */
const SLIP_FOLLOW = 0.8;
/** Below this the direction of travel means nothing, m/s. */
const MIN_TRAVEL = 3;

const SOUND_SPEED = 343;
/** True Doppler at racing closing speeds is under half a semitone; this makes a pass audible as one. */
const DOPPLER_EXAGGERATION = 2.5;
/** Most the pitch may move either way. A shade over three semitones. */
const DOPPLER_LIMIT = 1.2;
/** Never quite hard left or right: one deaf ear is unpleasant on headphones. */
const MAX_PAN = 0.85;
/** Metres over which pan and Doppler swing through the middle as a car goes by, instead of flipping. */
const PASS_WIDTH = 1.5;

export type Body = Pick<CarState, 'x' | 'z' | 'vx' | 'vz'>;

export interface Listener extends Body {
  /** Unit vector towards what is straight ahead. */
  fx: number;
  fz: number;
}

/** How far a kind of sound carries, in metres. */
export interface Reach {
  /** Full level up to here. */
  near: number;
  /** Silent from here on. */
  far: number;
}

export interface Placement {
  distance: number;
  /** -1 left .. 1 right. */
  pan: number;
  /** 0..1 */
  gain: number;
  /** Multiplier on pitch: above 1 when closing. */
  doppler: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The player's own ears, facing where the car points. */
export function driverEars({ x, z, vx, vz, heading }: Readonly<CarState>): Listener {
  return { x, z, vx, vz, fx: Math.sin(heading), fz: Math.cos(heading) };
}

/** Where the chase camera is, near enough: rivals are heard from the same side of the screen they are seen on. */
export function cameraEars(car: Readonly<CarState>): Listener {
  const { x, z, vx, vz, heading } = car;
  const slip = Math.atan2(vx, vz) - heading;
  const forwards = Math.hypot(vx, vz) > MIN_TRAVEL && Math.cos(slip) > 0;
  const angle = heading + (forwards ? SLIP_FOLLOW * Math.atan2(Math.sin(slip), Math.cos(slip)) : 0);
  const [fx, fz] = [Math.sin(angle), Math.cos(angle)];
  return { x: x - fx * CAMERA_BACK, z: z - fz * CAMERA_BACK, vx, vz, fx, fz };
}

/** Inverse distance past `near`, eased so that it reaches zero at `far` rather than being cut off there. */
export function falloff(distance: number, { near, far }: Reach): number {
  if (distance >= far) return 0;
  return (near / Math.max(near, distance)) * (1 - (distance / far) ** 2) ** 2;
}

/** `separating` is how fast the distance is growing, m/s. */
export function dopplerRatio(separating: number): number {
  const ratio = 1 / Math.max(0.1, 1 + (DOPPLER_EXAGGERATION * separating) / SOUND_SPEED);
  return clamp(ratio, 1 / DOPPLER_LIMIT, DOPPLER_LIMIT);
}

export function placeSound(ear: Listener, source: Body, reach: Reach): Placement {
  const [dx, dz] = [source.x - ear.x, source.z - ear.z];
  const distance = Math.hypot(dx, dz);
  const soft = Math.hypot(distance, PASS_WIDTH);
  // Right of (fx, fz) is (-fz, fx): positive steer lowers the heading.
  const right = dz * ear.fx - dx * ear.fz;
  return {
    distance,
    pan: (MAX_PAN * right) / soft,
    gain: falloff(distance, reach),
    doppler: dopplerRatio(((source.vx - ear.vx) * dx + (source.vz - ear.vz) * dz) / soft),
  };
}
