import type { CarState } from '../car/types';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import type { CameraPose } from './chase-camera';
import { HEADROOM } from './road';

/**
 * A stretch of the lap as television has it. `spot` stands by the road and turns after the car; the others go with it: `nose` ahead of it, looking back,
 * `kerb` low behind it, and `crane` from up high, for where there is no roof.
 */
export interface Shot {
  kind: 'spot' | 'nose' | 'kerb' | 'crane';
  /** Metres round the lap. The last ends where the first begins. */
  from: number;
  to: number;
  /** Where a spot stands, and on which side: 1 is the right. */
  at: number;
  side: 1 | -1;
}

/** Metres above the road that a spot is, and how far in from the edge of it. */
const SPOT = { up: 3.4, in: 0.3 };
/** Metres of road a spot has to see to be worth it, and at most gets, and the length of the shots between two of them. */
const SEEN = { least: 75, most: 170 };
const MOVING = 120;
/** Of the way ahead that a spot is tried at. */
const TRIES = [55, 70, 45, 90, 110, 35];
const LOOK = 6;
/** The rest take turns. */
const TURNS = ['nose', 'crane', 'kerb'] as const;
/** Metres round a camera that goes along in which another car is in its way, how much it goes up for one, and how fast, a frame. */
const CLEAR = { near: 5, up: 1.7, ease: 0.08 };
/** Metres clear above a road without a roof before a crane goes up. */
const CRANE = { up: 9, back: 15 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function spotAt(track: Track, { at, side }: Pick<Shot, 'at' | 'side'>): { x: number; y: number; z: number } {
  const c = track.sampleAt(at);
  const lateral = side * (c.width / 2 - SPOT.in);
  return { x: c.pos.x + c.right.x * lateral, y: surfaceY(c, lateral) + SPOT.up, z: c.pos.z + c.right.z * lateral };
}

/** Whether a spot sees a car in the middle of the road at `s`: the way there is over the road all along, not through a hill, and under the roof. */
export function sees(track: Track, eye: { x: number; y: number; z: number }, near: number, s: number): boolean {
  const { pos } = track.sampleAt(s);
  const steps = Math.ceil(Math.hypot(pos.x - eye.x, pos.z - eye.z) / LOOK);
  let hint = near;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const [x, y, z] = [eye.x + (pos.x - eye.x) * f, eye.y + (pos.y + 0.8 - eye.y) * f, eye.z + (pos.z - eye.z) * f];
    const p = track.project(x, z, hint);
    hint = p.s;
    const over = y - surfaceY(p.sample, p.lateral);
    if (Math.abs(p.lateral) > p.sample.width / 2 || over < 0.3 || over > HEADROOM - 0.5) return false;
  }
  return true;
}

/** Cuts a lap into shots: from beside the road wherever there is enough to see from there, and otherwise along with the car. */
export function planShots(track: Track, isIndoors: (s: number) => boolean): Shot[] {
  const shots: Shot[] = [];
  const { length } = track;
  let turn = 0;
  let side: 1 | -1 = 1;
  const covered = (s: number) => Array.from({ length: Math.ceil((MOVING + 80) / 20) }, (_, i) => isIndoors(s - 40 + i * 20)).some(Boolean);
  /** How far it sees a car that comes from there. */
  const seenFrom = (from: number, most: number, { at }: Pick<Shot, 'at'>, eye: ReturnType<typeof spotAt>): number => {
    let to = from;
    while (to < most && sees(track, eye, at, to + 1) && sees(track, eye, at, to + 3)) to += 3;
    return to;
  };
  const spot = (from: number): Shot | null => {
    for (const ahead of TRIES) {
      for (const at of [{ at: from + ahead, side }, { at: from + ahead, side: -side as 1 | -1 }]) {
        const eye = spotAt(track, at);
        const to = seenFrom(from, from + SEEN.most, at, eye);
        if (to - from >= SEEN.least + ahead / 3) return { kind: 'spot', from, to: Math.min(length, to), ...at };
      }
    }
    return null;
  };
  for (let from = 0; from < length; ) {
    const last = shots.at(-1);
    const still = last?.kind === 'spot' ? null : spot(from);
    let kind: Shot['kind'] = TURNS[turn % TURNS.length];
    if (kind === 'crane' && covered(from)) kind = 'kerb';
    if (!still) turn++;
    const shot = still ?? { kind, from, to: Math.min(length, from + MOVING), at: from, side };
    // Nobody wants to see half a second of anything.
    if (length - shot.to < 40) {
      if (still && seenFrom(shot.to - 3, length, still, spotAt(track, still)) < length - 1) shot.kind = 'kerb';
      shot.to = length;
    }
    shots.push(shot);
    side = -side as 1 | -1;
    from = shot.to;
  }
  return shots;
}

/** Follows one car round the track the way television would, with a cut every few seconds. No Three.js in here, like the other cameras. */
export class TvCamera {
  private shots: readonly Shot[];
  private shot: Shot | null = null;
  private lift = 0;
  readonly pose: CameraPose = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1, fov: 50 };

  constructor(readonly track: Track, isIndoors: (s: number) => boolean) {
    this.shots = planShots(track, isIndoors);
  }

  update(car: Readonly<CarState>, others: readonly Pick<CarState, 'progress' | 'x' | 'z'>[] = []): CameraPose {
    const planned = this.shots.find((s) => car.s >= s.from && car.s < s.to) ?? this.shots[0];
    const cut = this.shot?.from !== planned.from;
    if (cut) {
      // Somebody just ahead would fill the picture.
      const crowded = planned.kind === 'nose' && others.some((o) => o.progress > car.progress && o.progress < car.progress + 16);
      this.shot = crowded ? { ...planned, kind: 'kerb' } : planned;
    }
    const { track, pose } = this;
    const shot = this.shot!;
    const look = (x: number, y: number, z: number, fov: number) => Object.assign(pose, { tx: x, ty: y, tz: z, fov });
    if (shot.kind === 'spot') {
      Object.assign(pose, spotAt(track, shot));
      const far = Math.hypot(car.x - pose.x, car.y - pose.y, car.z - pose.z);
      // The same size in the picture, more or less, wherever it is, with some of whoever is around.
      return look(car.x, car.y + 0.7, car.z, clamp((Math.atan(5 / Math.max(far, 1)) * 360) / Math.PI, 13, 62));
    }
    const along = { nose: 8, kerb: -5.6, crane: -CRANE.back }[shot.kind];
    const up = { nose: 1.5, kerb: 1.25, crane: CRANE.up }[shot.kind];
    const c = track.sampleAt(car.s + along);
    const limit = c.width / 2 - 0.8;
    const lateral = clamp(car.lateral * 0.8 + (shot.kind === 'crane' ? 0 : shot.side * 1.1), -limit, limit);
    const [x, z] = [c.pos.x + c.right.x * lateral, c.pos.z + c.right.z * lateral];
    const lift = shot.kind !== 'crane' && others.some((o) => Math.hypot(o.x - x, o.z - z) < CLEAR.near) ? CLEAR.up : 0;
    this.lift = cut ? lift : this.lift + (lift - this.lift) * CLEAR.ease;
    Object.assign(pose, { x, y: surfaceY(c, lateral) + up + this.lift, z });
    return look(car.x, car.y + (shot.kind === 'crane' ? 0.5 : 0.9), car.z, shot.kind === 'crane' ? 46 : 58);
  }
}
