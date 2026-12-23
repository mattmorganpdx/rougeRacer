import { DRIFT_STEER, gripYaw, PEDAL_ON } from '../car/physics';
import type { CarInput, CarSpec, CarState } from '../car/types';
import type { Track } from '../track/types';
import type { AssistLevel } from './options';

export interface Help {
  steering: AssistLevel;
  /** The throttle is down whenever the brake is not. */
  accelerate: boolean;
}

/** How much of the wheel is taken: with nobody holding it, and at most from somebody who is steering for a wall. Never all of it. */
export const AUTHORITY: Readonly<Record<AssistLevel, { idle: number; danger: number }>> = {
  off: { idle: 0, danger: 0 },
  light: { idle: 0.45, danger: 0.35 },
  strong: { idle: 1, danger: 0.75 },
};

/** Seconds and metres up the road it steers for. */
const AIM = { time: 0.5, least: 9 };
/** Seconds ahead that a wall is in the way. */
const WALL_AHEAD = 0.55;
/** Metres to a wall from which it starts to matter, and at which nothing else does. */
const ROOM = { easy: 3.2, tight: 0.8 };
/** Of the half of the road there is, how much it takes for its own. In here it goes along with wherever the player is. */
const LANE = 0.45;
/** How fast it goes after the angle it wants in a slide, 1/s. */
const COUNTER = 3;
/** Seconds up the road it looks for corners to be ready for. */
const CORNER_AHEAD = 1.1;
/** The least throttle that does not count as a lift: this is not the one to start a drift. */
const FEATHER = PEDAL_ON + 0.02;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * What the player meant, on its way from the controls to the car: with some of the wheel taken to stay on the road and to hold a slide,
 * and the throttle down for whoever wants that. It is all in the input, so the car, and a recording of what it was given, know nothing of it.
 */
export function assist(input: CarInput, car: Readonly<CarState>, spec: CarSpec, track: Track, { steering, accelerate }: Help): CarInput {
  if (steering === 'off' && !accelerate) return input;
  const throttle = accelerate && input.brake < PEDAL_ON ? 1 : input.throttle;
  if (steering === 'off') return { ...input, throttle };

  const v = Math.hypot(car.vx, car.vz);
  if (v < 3 || car.speed < 0) return { ...input, throttle };
  const { idle, danger } = AUTHORITY[steering];
  const here = track.sampleAt(car.s);
  const half = here.width / 2 - spec.halfWidth;

  // Where the road goes from here, as seen by the car: at a point up it, as far across as the car is, but for the sides.
  const reach = Math.max(AIM.least, v * AIM.time);
  const aim = track.sampleAt(car.s + reach);
  const across = clamp(car.lateral, -half * LANE, half * LANE);
  const [dx, dz] = [aim.pos.x + aim.right.x * across - car.x, aim.pos.z + aim.right.z * across - car.z];
  // To the right is positive here, where headings fall.
  const off = -wrapAngle(Math.atan2(dx, dz) - Math.atan2(car.vx, car.vz));
  const need = (2 * v * Math.sin(off)) / Math.hypot(dx, dz);
  const wanted = clamp(car.drifting ? slide(need, input.throttle, car, spec) : (need + (need / spec.grip - car.driftAngle) * 1.2) / gripYaw(spec, v), -1, 1);

  // How soon there is a wall, and whether the player is steering for it.
  const drift = car.vx * here.right.x + car.vz * here.right.z;
  const bend = -wrapAngle(Math.atan2(aim.tangent.x, aim.tangent.z) - Math.atan2(here.tangent.x, here.tangent.z)) / reach;
  const later = car.lateral + drift * WALL_AHEAD - 0.5 * bend * (v * WALL_AHEAD) ** 2;
  const room = half - Math.abs(later);
  const tight = clamp((ROOM.easy - room) / (ROOM.easy - ROOM.tight), 0, 1);
  const against = (input.steer - wanted) * later > 0;
  const share = Math.max(idle * (1 - Math.min(1, Math.abs(input.steer))), against ? danger * tight : 0);
  let steer = clamp(input.steer + (wanted - input.steer) * share, -1, 1);
  // Only the player starts a drift.
  if (!car.drifting && Math.abs(input.steer) <= DRIFT_STEER && car.driftReady > 0) steer = clamp(steer, -DRIFT_STEER, DRIFT_STEER);

  return { ...input, steer, throttle: accelerate && steering === 'strong' && !car.drifting ? throttle * easeFor(car, v, spec, track) : throttle };
}

/** The wheel for a slide that goes round at `need` rad/s: its path bends with its angle, so it is the angle that is steered for. */
function slide(need: number, throttle: number, car: Readonly<CarState>, spec: CarSpec): number {
  const angle = Math.asin(clamp(need / (spec.driftGrip * (2 - throttle)), -0.75, 0.75));
  return need / spec.driftSteerRate + (angle - car.driftAngle) * COUNTER;
}

/** 1, or less if a corner is coming that the tyres will not take at this speed. */
function easeFor(car: Readonly<CarState>, v: number, spec: CarSpec, track: Track): number {
  const reach = v * CORNER_AHEAD;
  const step = 8;
  let sharpest = 0;
  let last = track.sampleAt(car.s).tangent;
  for (let d = step; d <= reach; d += step) {
    const { tangent } = track.sampleAt(car.s + d);
    sharpest = Math.max(sharpest, Math.abs(wrapAngle(Math.atan2(tangent.x, tangent.z) - Math.atan2(last.x, last.z))) / step);
    last = tangent;
  }
  const over = (v * sharpest) / gripYaw(spec, v) - 1;
  return clamp(1 - over * 3, FEATHER, 1);
}
