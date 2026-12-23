import type { CarState } from '../../car/types';
import { surfaceY } from '../../track/query';
import type { Track } from '../../track/types';
import { Decoder, Encoder, type Coder, odds, SIGNED, signed } from './coder';

/** Steps between two points of a trail: four a second. */
export const TRAIL_STEPS = 15;
/** What one unit of each is, in metres, metres and radians. */
const FINE = { along: 0.1, across: 0.05, turn: 0.02 };

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const headingOf = ({ tangent }: { tangent: { x: number; z: number } }) => Math.atan2(tangent.x, tangent.z);

/** Where a car was at one moment, in whole units of `FINE`. */
export interface TrailPoint {
  /** Of `CarState.progress` and `lateral`. */
  along: number;
  across: number;
  /** How far the nose was off the way the road goes, positive to the left. */
  turn: number;
  drifting: boolean;
  showtime: boolean;
}

/** Where a car went, four times a second: enough to draw it by without knowing how it drove. The first point is the grid, and the last the end. */
export type Trail = readonly TrailPoint[];

export function trailPoint(car: Readonly<CarState>, track: Track): TrailPoint {
  return {
    along: Math.round(car.progress / FINE.along),
    across: Math.round(car.lateral / FINE.across),
    turn: Math.round(wrapAngle(car.heading - headingOf(track.sampleAt(car.s))) / FINE.turn),
    drifting: car.drifting,
    showtime: car.showtime > 0,
  };
}

/** Metres between a car and where the trail has it, as near as a trail can tell. */
export function offTrail(car: Readonly<CarState>, { along, across }: TrailPoint): number {
  return Math.hypot(car.progress - along * FINE.along, car.lateral - across * FINE.across);
}

/** Points in a race of so many steps. */
export const trailLength = (steps: number): number => Math.ceil(steps / TRAIL_STEPS) + 1;

const NOWHERE: TrailPoint = { along: 0, across: 0, turn: 0, drifting: false, showtime: false };

function run(c: Coder, count: number, trail: Trail): TrailPoint[] {
  const [along, across, turn, flags] = [odds(SIGNED), odds(SIGNED), odds(SIGNED), odds(4)];
  const read: TrailPoint[] = [];
  let [before, last] = [NOWHERE, NOWHERE];
  for (let i = 0; i < count; i++) {
    const p = trail[i];
    // A car goes on as it did, more or less.
    const guess = { along: 2 * last.along - before.along, across: last.across + Math.round((last.across - before.across) / 2), turn: last.turn };
    const now: TrailPoint = {
      along: guess.along + signed(c, along, p ? p.along - guess.along : 0),
      across: guess.across + signed(c, across, p ? p.across - guess.across : 0),
      turn: guess.turn + signed(c, turn, p ? p.turn - guess.turn : 0),
      drifting: c.bit(flags, last.drifting ? 1 : 0, p?.drifting ? 1 : 0) === 1,
      showtime: c.bit(flags, last.showtime ? 3 : 2, p?.showtime ? 1 : 0) === 1,
    };
    [before, last] = [last, now];
    if (!c.writing) read.push(now);
  }
  return read;
}

export function packTrail(trail: Trail): Uint8Array {
  const encoder = new Encoder();
  run(encoder, trail.length, trail);
  return encoder.finish();
}

export const unpackTrail = (bytes: Uint8Array, count: number): TrailPoint[] => run(new Decoder(bytes), count, []);

/** Between two points, passing through both with no kink. */
function smooth(a: number, b: number, c: number, d: number, f: number): number {
  const [from, to] = [(c - a) / 2, (d - b) / 2];
  const [f2, f3] = [f * f, f * f * f];
  return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * from + (3 * f2 - 2 * f3) * c + (f3 - f2) * to;
}

/** Puts `car` where the trail has it `step` steps after GO, looking as it did as far as there is any telling. `steps` is how long the race was. */
export function followTrail(car: CarState, trail: Trail, step: number, steps: number, track: Track): void {
  const at = (t: number) => {
    const last = trail.length - 1;
    const i = Math.min(last - 1, Math.floor(Math.max(0, t) / TRAIL_STEPS));
    // The last stretch is a short one.
    const long = i === last - 1 ? steps - i * TRAIL_STEPS || TRAIL_STEPS : TRAIL_STEPS;
    const f = Math.min(1, Math.max(0, t - i * TRAIL_STEPS) / long);
    const pick = (k: number) => trail[Math.min(last, Math.max(0, k))];
    const between = (name: 'along' | 'across' | 'turn') => smooth(pick(i - 1)[name], pick(i)[name], pick(i + 1)[name], pick(i + 2)[name], f) * FINE[name];
    const progress = between('along');
    const lateral = between('across');
    const road = track.sampleAt(progress);
    return { road, progress, lateral, turn: between('turn'), x: road.pos.x + road.right.x * lateral, z: road.pos.z + road.right.z * lateral, now: pick(i) };
  };
  const here = at(step);
  const [was, next] = [at(step - 1), at(step + 1)];
  const seconds = (Math.min(steps, step + 1) - Math.max(0, step - 1)) / 60;
  const heading = headingOf(here.road) + here.turn;
  const [vx, vz] = seconds > 0 ? [(next.x - was.x) / seconds, (next.z - was.z) / seconds] : [0, 0];
  const [fx, fz] = [Math.sin(heading), Math.cos(heading)];
  const speed = vx * fx + vz * fz;
  const { drifting, showtime } = here.now;
  Object.assign(car, {
    x: here.x,
    y: surfaceY(here.road, here.lateral),
    z: here.z,
    heading,
    vx,
    vz,
    speed,
    s: here.road.s,
    lateral: here.lateral,
    progress: here.progress,
    drifting,
    driftAngle: speed > 1 ? Math.atan2(vx * fz - vz * fx, speed) : 0,
    driftSide: drifting ? Math.sign(vx * fz - vz * fx) : 0,
    showtime: showtime ? 1 : 0,
  } satisfies Partial<CarState>);
}
