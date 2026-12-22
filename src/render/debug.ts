import type { CarState } from '../car/types';
import type { Racer } from '../race/racers';
import type { Track } from '../track/types';

/**
 * URL switches for looking at the renderer without driving there, e.g. for `pnpm shot`. Dev server only:
 *   ?view=0.35          park the drawn car at that fraction of the lap
 *   ?fx=drift|showtime|brake|hit  fake that state on the drawn car
 *   ?rivals=pack|train|bumper|beside  with `view`: put the rivals ahead in a bunch, ahead at every distance up to 140 m,
 *                       or do as `pack` with the last of them on the player's bumper or at their side
 *   ?rivalfx=drift|showtime|brake|hit  the same states on every other rival; `hit` has the last of
 *                       them bumping the player
 * They only change what is drawn; the simulation never sees them.
 */
export interface DebugView {
  at: number | null;
  fx: string | null;
  rivals: string | null;
  rivalFx: string | null;
}

/** Metres ahead of the player and right of the centreline. */
type Place = [ahead: number, lateral: number];

const PACK: Place[] = [[9, -3.4], [12, 2.6], [17, -0.6], [21, 4], [26, -3], [31, 1.4], [37, -1.4], [44, 3]];
const TRAIN: Place[] = [[10, -3.5], [18, 3], [28, -2], [40, 3.5], [55, -3.5], [75, 1], [100, -2], [140, 2]];

const FORMATIONS: Record<string, Place[]> = {
  pack: PACK,
  train: TRAIN,
  bumper: [...PACK.slice(0, 7), [-4.3, 0.3]],
  beside: [...PACK.slice(0, 7), [-1.5, 2.3]],
};

export function readDebugView(search: string): DebugView | null {
  const q = new URLSearchParams(search);
  const view = q.get('view');
  const debug = { at: view === null ? null : Number(view) || 0, fx: q.get('fx'), rivals: q.get('rivals'), rivalFx: q.get('rivalfx') };
  return Object.values(debug).every((v) => v === null) ? null : debug;
}

/** The racers to draw: copies of the real ones with the requested positions and effects applied. */
export function applyDebugView(debug: DebugView, racers: readonly Readonly<Racer>[], track: Track): Readonly<Racer>[] {
  const formation = debug.at !== null && debug.rivals !== null ? (FORMATIONS[debug.rivals] ?? PACK) : null;
  return racers.map((racer, i) => {
    const car = { ...racer.car };
    const input = { ...racer.input };
    if (debug.at !== null && i === 0) park(car, track, debug.at * track.length, 0);
    const place = i > 0 && formation?.[i - 1];
    if (place) park(car, track, debug.at! * track.length + place[0], place[1]);
    const fx = i === 0 ? debug.fx : i % 2 ? debug.rivalFx : null;
    if (fx === 'drift') slide(car, i % 4 === 3 ? -0.55 : 0.55);
    if (fx === 'showtime') car.showtime = 2;
    if (fx === 'brake') input.brake = 1;
    return { ...racer, car, input };
  });
}

function park(car: CarState, track: Track, s: number, lateral: number): void {
  const c = track.sampleAt(s);
  car.s = c.s;
  car.lateral = lateral;
  car.x = c.pos.x + c.right.x * lateral;
  car.y = c.pos.y;
  car.z = c.pos.z + c.right.z * lateral;
  car.heading = Math.atan2(c.tangent.x, c.tangent.z);
  car.speed = 45;
  car.vx = Math.sin(car.heading) * car.speed;
  car.vz = Math.cos(car.heading) * car.speed;
}

function slide(car: CarState, slip: number): void {
  car.drifting = true;
  car.driftAngle = slip;
  car.heading -= slip;
  car.steer = Math.sign(slip) * 0.6;
}
