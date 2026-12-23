import type { CarSpec } from '../car/types';
import type { Racer } from '../race/racers';
import { gapAlong } from '../race/tricks/road';
import type { Hazard } from '../race/tricks/types';
import type { Track } from '../track/types';
import { chance } from './chance';
import type { RacingLine } from './line';
import type { AiProfile } from './types';

export interface TrafficPlan {
  /** Metres to the right of the racing line to drive. */
  offset: number;
  /** How fast that is changing, m/s. */
  shift: number;
  /** The same as a distance from the centreline, at the car. */
  lateral: number;
  /** Speed not to exceed, for a car in front that there is no way past; Infinity when clear. */
  speed: number;
}

/** Another car as seen from this one. */
interface Neighbour {
  id: string;
  /** How much harder than anybody else they are defended against and leaned on, 0..1. */
  spite: number;
  /** Metres along the road from this car's middle to theirs. */
  gap: number;
  /** Metres right of the centreline. */
  lateral: number;
  /** m/s along the road. */
  speed: number;
  halfWidth: number;
  /** Metres between the middles of the two cars when they are bumper to bumper. */
  length: number;
}

/** Metres ahead that other cars matter, at least; faster cars look `CLOSING_TIME` seconds of closing speed further. */
const SIGHT = 14;
const CLOSING_TIME = 2.2;
/** Metres left between the sides of two cars at aggression 0 and at 1. */
const ROOM = [1.1, 0.35] as const;
/** Metres from the wall to the side of a car squeezing past. */
const WALL_ROOM = 0.9;
/** Seconds ahead at which it lines up with the gap it wants. */
const FORESIGHT = 0.5;
/** Seconds of the line ahead that have to leave room for the offset. */
const SWING = 1.2;
/** Metres per second the car moves across the road for traffic, and how fast it gets to that, m/s². */
const SHIFT = 5.5;
const SHIFT_RATE = 16;
/** Most it moves across per metre forward, so that nobody swerves off the grid. */
const SLANT = 0.2;
/** Metres a side has to be better by to change to it. */
const LOYALTY = 2.5;
/** Metres behind a car it follows at, and m/s of closing speed it allows itself per metre more than that. */
const FOLLOW_GAP = 1.5;
const FOLLOW_CLOSING = 0.9;
/** Seconds ahead that a hazard on the road is steered round, by a driver who has seen it coming and by one who has not, and the metres left beside it. */
const HAZARD_TIME = { seen: 2.2, late: 0.55 };
const HAZARD_ROOM = 1.4;
/** Chance of seeing one coming, for the steadiest of drivers and for the most erratic. */
const HEED = [0.95, 0.45] as const;
/** Drivers more aggressive than this follow somebody else into a way through that is not theirs, from this many seconds off. */
const CHEEK = 0.75;
const LANE_TIME = 1.6;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Side = -1 | 1;

/**
 * Which side to pass a car on: 1 right, -1 left, or null when it fits on neither. `lo..hi` is the road available,
 * `want` where the driver would rather be, and `committed` the side already chosen for this car, if any.
 */
export function passingSide(
  lateral: number,
  berth: number,
  road: { lo: number; hi: number },
  want: number,
  committed?: Side,
): Side | null {
  const cost = (side: Side) => {
    const spot = lateral + side * berth;
    if (spot < road.lo || spot > road.hi) return Infinity;
    return Math.max(0, (spot - want) * side) - (side === committed ? LOYALTY : 0);
  };
  const [left, right] = [cost(-1), cost(1)];
  if (left === Infinity && right === Infinity) return null;
  return right < left ? 1 : -1;
}

/** Looks out for the other cars: where on the road to be on their account, and how fast. */
export class Traffic {
  /** Null until the first step of a race, when the car is wherever the grid put it. */
  private offset: number | null = null;
  private shift = 0;
  /** The side each car near by is being passed on. */
  private sides = new Map<string, Side>();

  constructor(
    private profile: AiProfile,
    private spec: CarSpec,
    private track: Track,
    private line: RacingLine,
  ) {}

  reset(): void {
    this.offset = null;
    this.shift = 0;
    this.sides.clear();
  }

  plan(self: Readonly<Racer>, racers: readonly Readonly<Racer>[], dt: number, hazards: readonly Readonly<Hazard>[] = []): TrafficPlan {
    const { car } = self;
    const { samples, sampleSpacing } = this.track;
    const at = (s: number) => Math.floor(s / sampleSpacing) % samples.length;
    const here = samples[at(car.s)];
    const v = car.vx * here.tangent.x + car.vz * here.tangent.z;
    const ahead = at(car.s + Math.max(0, v) * FORESIGHT);
    const line = this.line.lateral[ahead];
    const edge = samples[ahead].width / 2 - this.spec.halfWidth - WALL_ROOM;
    const road = { lo: -edge, hi: edge };
    let speed = Infinity;
    let want = line;

    for (const { id, by, target, s, lateral, halfLength, halfWidth, advice, decoyed } of hazards) {
      const gap = gapAlong(car.s, s, this.track.length);
      const mine = by === self.id;
      if (advice === 'none' || gap < -halfLength - this.spec.halfLength) continue;
      if (advice === 'take') {
        if ((mine || this.profile.aggression > CHEEK) && gap - halfLength < v * LANE_TIME) want = clamp(lateral, road.lo, road.hi);
        continue;
      }
      if (mine || (decoyed && target === self.id)) continue;
      if (gap - halfLength > SIGHT + v * (this.heeds(id) ? HAZARD_TIME.seen : HAZARD_TIME.late)) continue;
      const berth = this.spec.halfWidth + halfWidth + HAZARD_ROOM;
      const side = passingSide(lateral, berth, road, want, this.sides.get(id));
      if (side === null) continue;
      this.sides.set(id, side);
      if (side === 1) road.lo = Math.max(road.lo, lateral + berth);
      else road.hi = Math.min(road.hi, lateral - berth);
    }

    for (const other of this.near(self, racers, v)) {
      const { gap, id, length } = other;
      const berth = this.spec.halfWidth + other.halfWidth + this.room(other);
      const beside = Math.abs(gap) < length + 0.8;
      const apart = other.lateral - car.lateral;
      if (gap < -length - 0.8) {
        this.sides.delete(id);
        want = this.blocked(other, v, want);
        continue;
      }
      const side = beside && Math.abs(apart) > 1 ? (apart > 0 ? -1 : 1) : passingSide(other.lateral, berth, road, want, this.sides.get(id));
      if (side === null) this.sides.delete(id);
      else {
        this.sides.set(id, side);
        if (side === 1) road.lo = Math.max(road.lo, other.lateral + berth);
        else road.hi = Math.min(road.hi, other.lateral - berth);
      }
      const overlapping = Math.abs(apart) < this.spec.halfWidth + other.halfWidth + 0.15;
      if (gap > 0 && overlapping) {
        const spare = gap - length - FOLLOW_GAP;
        // With a way past, close up as long as there is time to move over.
        const closing = side === null || road.lo > road.hi ? FOLLOW_CLOSING : FOLLOW_CLOSING * 2;
        speed = Math.min(speed, Math.max(other.speed + spare * closing, 0));
      }
    }

    const target = road.lo > road.hi ? clamp((road.lo + road.hi) / 2, -edge, edge) : clamp(want, road.lo, road.hi);
    this.offset ??= car.lateral - this.line.lateral[at(car.s)];
    // The line itself is about to swing across the road, and must not carry the offset into a wall.
    let [least, most] = [line, line];
    for (let t = 0; t <= SWING; t += SWING / 5) {
      const l = this.line.lateral[at(car.s + Math.max(0, v) * t)];
      least = Math.min(least, l);
      most = Math.max(most, l);
    }
    const left = clamp(target - line, Math.min(0, -edge - least), Math.max(0, edge - most)) - this.offset;
    // Fast while there is far to go, easing off so as to arrive without swinging past.
    const pace = Math.sign(left) * Math.min(SHIFT, Math.max(0, v) * SLANT, Math.sqrt(SHIFT_RATE * Math.abs(left)), Math.abs(left) * 4);
    this.shift += clamp(pace - this.shift, -SHIFT_RATE * dt, SHIFT_RATE * dt);
    this.offset += this.shift * dt;
    return { offset: this.offset, shift: this.shift, lateral: this.line.lateral[at(car.s)] + this.offset, speed };
  }

  /** Whether they see this one coming: the same answer every time for the same hazard. */
  private heeds(id: string): boolean {
    const { erratic, seed } = this.profile;
    const number = [...id].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 7);
    return chance(seed, number, 1) < HEED[0] + (HEED[1] - HEED[0]) * erratic;
  }

  /** Those close enough to matter, nearest first. */
  private near(self: Readonly<Racer>, racers: readonly Readonly<Racer>[], v: number): Neighbour[] {
    const { length, samples, sampleSpacing } = this.track;
    const found: Neighbour[] = [];
    for (const r of racers) {
      if (r === self) continue;
      let gap = r.car.s - self.car.s;
      if (gap > length / 2) gap -= length;
      if (gap < -length / 2) gap += length;
      if (gap > 90 || gap < -20) continue;
      const { tangent } = samples[Math.floor(r.car.s / sampleSpacing) % samples.length];
      const speed = r.car.vx * tangent.x + r.car.vz * tangent.z;
      if (gap > SIGHT + Math.max(0, v - speed) * CLOSING_TIME) continue;
      found.push({ id: r.id, spite: this.spite(self, r), gap, lateral: r.car.lateral, speed, halfWidth: r.spec.halfWidth, length: self.spec.halfLength + r.spec.halfLength });
    }
    return found.sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap));
  }

  /** Metres to leave beside them. */
  private room({ spite }: Neighbour): number {
    return ROOM[0] + (ROOM[1] - ROOM[0]) * Math.min(1, this.profile.aggression + spite);
  }

  private spite(self: Readonly<Racer>, other: Readonly<Racer>): number {
    const { grudge = 0, contrary = 0 } = this.profile;
    const leads = other.position === (self.position === 1 ? 2 : 1);
    return (other.isPlayer ? grudge : 0) + (leads ? contrary : 0);
  }

  /** Where to be with `behind` about to come past. */
  private blocked(behind: Neighbour, v: number, want: number): number {
    const defend = Math.min(1, this.profile.defend + behind.spite);
    if (defend === 0 || behind.speed < v + 0.5) return want;
    return want + clamp(behind.lateral - want, -4, 4) * defend;
  }
}
