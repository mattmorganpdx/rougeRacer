import { DRIFT_STEER, gripYaw, PEDAL_ON } from '../car/physics';
import type { CarInput, CarSpec, CarState } from '../car/types';
import type { Track } from '../track/types';
import { chance } from './chance';
import { type RacingLine, racingLine } from './line';
import { bandScale, PUSH } from './pace';
import { type DriftZone, driftZones, flyingLap, showZones, speedLimits } from './speed';
import { Traffic, type TrafficPlan } from './traffic';
import type { AiProfile, CreateDriver, Driver, DriverContext } from './types';

/** Metres from the middle of the car to the wall that the racing line keeps. */
const CLEARANCE = 2.3;
/** Fraction of the car's cornering ability used at pace 0 and at pace 1. */
const CORNERING = [0.7, 1] as const;
/** The most of it anyone uses, however hard they are pushing. */
const NERVE = 0.98;
/** Change of corner speed at full `erratic`, either way. */
const ERRATIC = 0.08;
/** Metres between changes of it. */
const STRETCH = 180;
/** Change of corner speed from lap to lap, either way, for everyone. */
const FORM = 0.025;
/** Metres a good or a bad lap moves their station, either way, and how fast it gets there, m/s: too slowly to be seen. */
const STATION_FORM = 60;
const STATION_DRIFT = 4;

/** Too fast by more than this gets the brakes, m/s, and they stay on until it is down to `BRAKE_RELEASE`. */
const BRAKE_EXCESS = 1.5;
const BRAKE_RELEASE = 0.2;
/** m/s too fast that running wide counts as, per multiple of the bend the tyres have. */
const WIDE_BRAKING = 12;
/** Too fast by less than this can still be thrown into a drift, m/s. */
const THROW_EXCESS = 3;

/** As much throttle as still counts as a lift. */
const FEATHER = PEDAL_ON - 0.01;
/** The least throttle that does not. */
const HOLD = PEDAL_ON + 0.02;

/** Seconds of steering ahead, to allow for the delay before the car answers: gripping, and sliding. */
const GRIP_LAG = 0.2;
const SLIDE_LAG = 0.12;
/** How hard it steers back to its line, 1/s, and the seconds it takes to get there. */
const COURSE_GAIN = 3.2;
const RETURN_TIME = 0.75;
/** Least time to a wall it steers for, seconds. */
const WALL_TIME = 0.5;
/** Metres from the side of the car to the wall that it means to keep whatever happens. */
const WALL_MARGIN = 0.15;

/** Seconds before a corner to throw the car in. */
const TURN_IN = 0.3;
/** Seconds off the throttle to set a drift up. */
const LIFT_TIME = 0.07;
/** Fraction of a drift zone after which it is too late to start one. */
const LATE = 0.55;

/** Below this for `STALLED` seconds is stuck, m/s. */
const STUCK_SPEED = 2;
const STALLED = 0.8;
/** Seconds of backing out. */
const BACK_OUT = 0.9;
/** Pointing further than this from the way the road goes needs turning round, radians. */
const WRONG_WAY = 1.7;
/** Speed for turning round in the width of the road, m/s. */
const TURN_ROUND_SPEED = 8;

/** Showtime is for when nothing in the next this many metres needs slowing for. */
const SHOWTIME_REACH = 110;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Throttle for being too fast by `excess` m/s. */
const ease = (excess: number) => clamp(1 - Math.max(0, excess) * 0.45, HOLD, 1);

/** Throttle that keeps a gripping car at `v` on the flat. */
function steady({ accel, maxSpeed, coastDrag, airDrag }: CarSpec, v: number): number {
  const drag = coastDrag + airDrag * v * v;
  return drag / (drag + accel * Math.max(0, 1 - (v / maxSpeed) ** 2));
}

/** Works out ahead what every driver on this track will ask for first. */
export const studyTrack = (track: Track): void => void racingLine(track, CLEARANCE);

export const createDriver: CreateDriver = (profile, spec, track) => new RacingDriver(profile, spec, track);

class RacingDriver implements Driver {
  private line: RacingLine;
  private limits: number[];
  /** Speed at each sample when nobody is in the way. */
  private usual: number[];
  /** How far beyond `limits` there is anything left, as a multiplier. */
  private reserve: number;
  private zones: DriftZone[];
  /** Those to slide when far enough behind, and the band's multiplier from which that is. */
  private show: { zones: DriftZone[]; from: number };
  /** Per sample, whether Showtime would be put to use from here. */
  private open: boolean[];
  private traffic: Traffic;
  private lift = 0;
  /** Where on the lap, and which lap, `luck` and `form` were last drawn for. */
  private stretch: number | null = null;
  private lap: number | null = null;
  private luck = 1;
  private form = 0;
  private stationShift = 0;
  private slow = 0;
  private backing = 0;
  private braking = false;

  constructor(
    private profile: AiProfile,
    private spec: CarSpec,
    private track: Track,
  ) {
    this.line = racingLine(track, CLEARANCE, profile.line);
    const suited = driftZones(this.line, spec);
    this.zones = suited.slice(0, Math.round(suited.length * profile.drift));
    const { slideFrom } = track.def.rivals ?? {};
    this.show = slideFrom === undefined ? { zones: this.zones, from: Infinity } : { zones: showZones(this.line, spec), from: 1 + PUSH * slideFrom };
    const cornering = CORNERING[0] + (CORNERING[1] - CORNERING[0]) * profile.pace;
    this.limits = speedLimits(this.line, spec, this.zones, cornering);
    this.reserve = NERVE / cornering;
    this.usual = flyingLap(this.line, spec, this.limits);
    const reach = Math.ceil(SHOWTIME_REACH / track.sampleSpacing);
    const flat = this.limits.map((l) => l > spec.maxSpeed);
    this.open = new Array<boolean>(flat.length).fill(false);
    // Backwards and twice round, counting how far it stays flat from here.
    for (let i = 2 * flat.length - 1, run = 0; i >= 0; i--) {
      run = flat[i % flat.length] ? run + 1 : 0;
      this.open[i % flat.length] = run >= reach;
    }
    this.traffic = new Traffic(profile, spec, track, this.line);
  }

  reset(): void {
    this.lift = this.slow = this.backing = this.stationShift = this.form = 0;
    this.stretch = this.lap = null;
    this.braking = false;
    this.traffic.reset();
  }

  update({ self, racers, hazards, dt }: DriverContext): CarInput {
    const { car } = self;
    const v = Math.hypot(car.vx, car.vz);
    const road = this.track.samples[this.index(car.s)];
    const off = wrapAngle(car.heading - Math.atan2(road.tangent.x, road.tangent.z));

    const plan = this.traffic.plan(self, racers, dt, hazards);
    const recovery = this.recover(car, v, off, plan.lateral, dt);
    if (recovery) return recovery;

    this.stationShift += clamp(this.form * STATION_FORM - this.stationShift, -STATION_DRIFT * dt, STATION_DRIFT * dt);
    const scale = bandScale(self, racers, this.profile.station + this.stationShift, this.track.def.rivals);
    const i = this.index(car.s);
    const need = this.bendNeeded(car, v, plan);
    const limit = Math.min(this.limits[i] * Math.min(scale * this.mood(car, racers), this.reserve), plan.speed);
    // More bend than the tyres have means running wide, whatever the plan said.
    const bend = Math.abs(this.line.curvature[this.index(car.s + v * GRIP_LAG)]) * v;
    const wide = car.drifting ? 0 : Math.max(0, bend / gripYaw(this.spec, v) - 1.1);
    let { throttle, brake } = this.pedals(v - limit, v - limit + wide * WIDE_BRAKING);
    // Easing off for the band only stops them gaining speed; losing any on a straight would show.
    if (scale < 1) throttle = Math.min(throttle, Math.max(ease(v - this.usual[i] * scale), steady(this.spec, v)));
    let steer = clamp(this.wheel(car, v, need, throttle), -1, 1);

    this.lift = Math.max(0, this.lift - dt);
    const zone = car.drifting ? undefined : this.zoneFor(car, v, scale > this.show.from ? this.show.zones : this.zones);
    if (zone && v > this.spec.driftMinSpeed + 1 && v < limit + THROW_EXCESS) {
      brake = 0;
      if (car.driftReady === 0 && this.lift === 0) this.lift = LIFT_TIME;
      if (this.lift > 0) throttle = 0;
      else throttle = Math.max(throttle, HOLD);
      steer = zone.side * Math.max(DRIFT_STEER + 0.1, steer * zone.side);
    } else if (!car.drifting && car.driftReady > 0 && Math.abs(steer) > DRIFT_STEER) {
      // Just after braking, power with the wheel turned this far would start a drift. A lift would only keep that
      // threat alive, so once the corner is done it is the wheel that gives way.
      if (v < limit - 1 && bend < gripYaw(this.spec, v) * DRIFT_STEER) steer = Math.sign(steer) * (DRIFT_STEER - 0.01);
      else throttle = Math.min(throttle, FEATHER);
    }
    const showtime = car.glam >= 1 && this.open[i] && scale > 0.97;
    return { throttle, brake, steer, showtime };
  }

  private index(s: number): number {
    const n = this.limits.length;
    return ((Math.floor(s / this.track.sampleSpacing) % n) + n) % n;
  }

  /** What this stretch of the lap has in store: a multiplier on corner speed, redrawn as the car enters each one. */
  private mood(car: Readonly<CarState>, racers: DriverContext['racers']): number {
    const { erratic, seed } = this.profile;
    const stretch = Math.floor(car.progress / STRETCH);
    if (stretch === this.stretch) return this.luck;
    // How far round the player is stands in for the dice, so that no two races go alike but a replay does.
    const roll = Math.round((racers.find((r) => r.isPlayer)?.car.progress ?? 0) * 1000);
    const lap = Math.floor(car.progress / this.track.length);
    if (lap !== this.lap) this.form = chance(seed, lap, roll) * 2 - 1;
    this.lap = lap;
    this.stretch = stretch;
    this.luck = 1 + this.form * FORM + (chance(seed, stretch, roll) * 2 - 1) * ERRATIC * erratic;
    return this.luck;
  }

  /** The one of these zones to be starting a drift for, if any. */
  private zoneFor(car: Readonly<CarState>, v: number, zones: readonly DriftZone[]): DriftZone | undefined {
    const n = this.limits.length;
    const at = this.index(car.s);
    const ahead = at + (v * TURN_IN) / this.track.sampleSpacing;
    return zones.find(({ from, to }) => [0, n].some((lap) => ahead + lap >= from && at + lap < from + (to - from) * LATE));
  }

  private pedals(excess: number, over: number): { throttle: number; brake: number } {
    this.braking = over > (this.braking ? BRAKE_RELEASE : BRAKE_EXCESS);
    if (this.braking) return { throttle: 0, brake: clamp((over - BRAKE_EXCESS) / 2, PEDAL_ON, 1) };
    return { throttle: ease(excess), brake: 0 };
  }

  /** Radians per second the car's path has to turn, to the right, to follow the plan. */
  private bendNeeded(car: Readonly<CarState>, v: number, { offset, shift }: TrafficPlan): number {
    const { line } = this;
    const { right, width } = this.track.samples[this.index(car.s)];
    const ahead = this.index(car.s + v * (car.drifting ? SLIDE_LAG : GRIP_LAG));
    const here = this.index(car.s);
    const drift = car.vx * right.x + car.vz * right.z;
    const error = car.lateral - (line.lateral[here] + offset);
    const back = clamp(-error / RETURN_TIME, -v * 0.2 - 0.5, v * 0.2 + 0.5);
    // However far off the plan it is, it never runs at a wall faster than it can turn away.
    const room = width / 2 - this.spec.halfWidth - WALL_MARGIN;
    const across = clamp(line.slope[here] * v + shift + back, -(room + car.lateral) / WALL_TIME, (room - car.lateral) / WALL_TIME);
    const swing = (across - drift) / Math.max(v, 4);
    return v * line.curvature[ahead] + swing * COURSE_GAIN;
  }

  private wheel(car: Readonly<CarState>, v: number, need: number, throttle: number): number {
    const { spec } = this;
    if (car.drifting) {
      // In a slide the path bends in proportion to the angle, so steer for the angle that gives the bend.
      const angle = Math.asin(clamp(need / (spec.driftGrip * (2 - throttle)), -0.75, 0.75));
      return need / spec.driftSteerRate + (angle - car.driftAngle) * 3;
    }
    return (need + (need / spec.grip - car.driftAngle) * 1.5) / gripYaw(spec, v);
  }

  /** The controls for getting out of trouble, or null when there is none. */
  private recover(car: Readonly<CarState>, v: number, off: number, lateral: number, dt: number): CarInput | null {
    this.slow = v < STUCK_SPEED ? this.slow + dt : 0;
    if (this.slow > STALLED && this.backing === 0) this.backing = BACK_OUT;
    if (this.backing > 0) {
      this.backing = Math.max(0, this.backing - dt);
      this.slow = 0;
      // Backing up swings the nose the opposite way to the wheel.
      const nose = clamp(off - (car.lateral - lateral) * 0.15, -1, 1);
      return { throttle: 0, brake: 1, steer: -nose || 0, showtime: false };
    }
    if (Math.abs(off) < WRONG_WAY) return null;
    return { throttle: v < TURN_ROUND_SPEED ? 1 : 0, brake: v > TURN_ROUND_SPEED + 3 ? 1 : 0, steer: Math.sign(off), showtime: false };
  }
}
