import { shiftLight } from '../car/gears';
import { chance } from '../ai/chance';
import type { CarSpec, CarState } from '../car/types';
import { gapAlong } from '../race/tricks/road';
import type { Gadget, Hazard } from '../race/tricks/types';
import { curvatureAt } from '../track/inspect';
import type { Track } from '../track/types';

/** What the bot is holding down, as a player on a keyboard or d-pad would: everything is on or off. */
export interface BotKeys {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
  showtime: boolean;
  shiftUp: boolean;
  shiftDown: boolean;
  trick: boolean;
}

/** What there is to see of the dirty tricks, for a race that has them: `GameView` will do. */
export interface BotTricks {
  readonly hazards: readonly Readonly<Hazard>[];
  readonly gadget: Gadget | null;
}

export interface BotProfile {
  name: string;
  /** Seconds between changes of mind about the steering. */
  reaction: number;
  /** Seconds it steers ahead of the car, to allow for the car's delay in answering. The main thing practice teaches. */
  anticipation: number;
  /** Fraction of the car's real cornering ability it believes in. Above 1 brakes late and runs wide. */
  cornerSpeed: number;
  /** Fraction of the spare road used to cut apexes. 0 sticks to the middle. */
  line: number;
  /** Chance of drifting a corner that suits it. */
  driftChance: number;
  /** Seconds sat on a full meter before pressing Showtime; null never does. */
  showtimeDelay: number | null;
  /** Seconds from the shift light to changing gear in a manual; null never does. */
  shiftDelay: number | null;
  /** Amplitude in metres of the wander around the intended line. */
  wander: number;
  /** Chance of seeing a dirty trick coming, and the seconds from then to doing something about it. */
  alert: number;
  dodgeDelay: number;
  /** Seconds from being able to use their own to doing so. */
  gadgetDelay: number;
  seed: number;
}

export const PROFILES = {
  /** A player who knows the track and drifts every corner worth drifting. Good, not superhuman. */
  clean: { name: 'clean', reaction: 0.12, anticipation: 0.12, cornerSpeed: 0.92, line: 0.6, driftChance: 1, showtimeDelay: 0.5, shiftDelay: 0.15, wander: 0.6, alert: 0.9, dodgeDelay: 0.35, gadgetDelay: 0.5, seed: 1 },
  /** The same player in a car that will not slide, to check that drifting pays. */
  grip: { name: 'grip', reaction: 0.12, anticipation: 0.12, cornerSpeed: 0.92, line: 0.6, driftChance: 0, showtimeDelay: null, shiftDelay: 0.15, wander: 0.6, alert: 0.9, dodgeDelay: 0.35, gadgetDelay: 0.5, seed: 1 },
  /** First time on the track: reacts late, brakes late, taps walls, and drifts by accident more than design. */
  sloppy: { name: 'sloppy', reaction: 0.2, anticipation: 0, cornerSpeed: 1.25, line: 0.1, driftChance: 0.3, showtimeDelay: 2.5, shiftDelay: 0.6, wander: 2, alert: 0.4, dodgeDelay: 0.7, gadgetDelay: 2, seed: 1 },
} satisfies Record<string, BotProfile>;

/** Corners gentler than this (1/m) are never drifted. */
const DRIFT_CURVATURE = 1 / 75;
/** Seconds off the throttle to set a drift up. */
const LIFT_TIME = 0.1;

/** Seconds ahead that a trick on the road is steered round, and the metres left beside it. */
const DODGE_TIME = 1.8;
const DODGE_ROOM = 0.8;
/** Metres it keeps from a wall while it does. */
const DODGE_WALL = 1.1;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Drives from what a player could see: where the car is and the road ahead. It aims at a point up the road, slows for
 * corners it cannot take, and starts and holds drifts with the same lift-steer-throttle a player uses.
 * With `tricks` it
 * looks out for those, and does its own. Deterministic for a given profile.
 */
export class Bot {
  private keys: BotKeys = { left: false, right: false, throttle: false, brake: false, showtime: false, shiftUp: false, shiftDown: false, trick: false };
  /** Smoothed curvature per track sample. */
  private curvature: number[];
  private time = 0;
  private steerAt = 0;
  private liftUntil = -1;
  private fullSince: number | null = null;
  private lightSince: number | null = null;
  /** The corner the last drift-or-not decision was for, as a sample index bucket. */
  private decided: { s: number; drift: boolean } | null = null;
  /** By hazard: when it was first seen, or Infinity for one that never is, and the side it is being passed on. */
  private seen = new Map<string, { at: number; side: number }>();
  private readyAt: number | null = null;
  /** Metres right of the centreline to be on account of a trick, if there is one to mind. */
  private aside: number | null = null;
  private seed: number;
  private wanderPhase: number;

  constructor(
    private track: Track,
    private spec: CarSpec,
    private profile: BotProfile,
    /** Who it is, so that it does not dodge its own tricks. */
    private driver = '',
  ) {
    this.seed = profile.seed;
    this.wanderPhase = this.random() * Math.PI * 2;
    const n = track.samples.length;
    const raw = track.samples.map((_, i) => curvatureAt(track, i));
    this.curvature = raw.map((_, i) => (raw[(i - 1 + n) % n] + raw[i] + raw[(i + 1) % n]) / 3);
  }

  update(car: Readonly<CarState>, dt: number, tricks?: BotTricks): Readonly<BotKeys> {
    this.time += dt;
    if (tricks) this.mindTricks(car, tricks);
    const v = Math.hypot(car.vx, car.vz);
    this.keys.brake = false;
    this.keys.throttle = true;

    this.chooseSpeed(car, v);
    this.chooseDrift(car, v);
    this.chooseGear(car);
    if (this.time < this.liftUntil) this.keys.throttle = false;
    // Set up and turning in: back on the power is what makes it slide.
    else if (this.decided?.drift && car.driftReady > 0 && Math.abs(car.steer) > 0.5 && v < this.speedFor(this.sharpest(car.s, 12), true) + 3) this.keys.throttle = true;
    if (this.time >= this.steerAt) {
      this.steerAt = this.time + this.profile.reaction;
      this.steer(car, v);
    }

    if (car.glam < 1) this.fullSince = null;
    else this.fullSince ??= this.time;
    const { showtimeDelay } = this.profile;
    const straightAhead = Math.abs(this.sharpest(car.s, 70)) < DRIFT_CURVATURE;
    this.keys.showtime = this.fullSince !== null && showtimeDelay !== null && this.time - this.fullSince >= showtimeDelay && straightAhead;
    return this.keys;
  }

  private mindTricks(car: Readonly<CarState>, { hazards, gadget }: BotTricks): void {
    const { alert, dodgeDelay, gadgetDelay, seed } = this.profile;
    if (!gadget?.ready) this.readyAt = null;
    else this.readyAt ??= this.time;
    this.keys.trick = this.readyAt !== null && this.time - this.readyAt >= gadgetDelay;

    this.aside = null;
    for (const h of hazards) {
      const gap = gapAlong(car.s, h.s, this.track.length);
      if (h.advice === 'none' || h.by === this.driver && h.advice === 'avoid' || h.decoyed) continue;
      if (gap < -h.halfLength - this.spec.halfLength || gap - h.halfLength > car.speed * DODGE_TIME) continue;
      const number = [...h.id].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 7);
      const known = this.seen.get(h.id) ?? { at: chance(seed, number, 2) < alert ? this.time : Infinity, side: 0 };
      this.seen.set(h.id, known);
      if (this.time - known.at < dodgeDelay) continue;
      const edge = this.track.sampleAt(car.s).width / 2 - this.spec.halfWidth - DODGE_WALL;
      if (h.advice === 'take') {
        this.aside = clamp(h.lateral, -edge, edge);
        continue;
      }
      const berth = h.halfWidth + this.spec.halfWidth + DODGE_ROOM;
      if (known.side === 0) known.side = car.lateral >= h.lateral ? 1 : -1;
      if (Math.abs(h.lateral + known.side * berth) > edge + 1) known.side = -Math.sign(h.lateral) || known.side;
      // Well clear of it already.
      const wanted = h.lateral + known.side * berth;
      const usual = this.lineAt(car.s + 10);
      this.aside = clamp(known.side > 0 ? Math.max(usual, wanted) : Math.min(usual, wanted), -edge, edge);
    }
  }

  private random(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 2 ** 32;
  }

  private at(s: number): number {
    const n = this.curvature.length;
    return this.curvature[((Math.round(s / this.track.sampleSpacing) % n) + n) % n];
  }

  /** Signed curvature of the tightest point in the next `reach` metres. */
  private sharpest(s: number, reach: number): number {
    let k = 0;
    for (let d = 0; d < reach; d += this.track.sampleSpacing) if (Math.abs(this.at(s + d)) > Math.abs(k)) k = this.at(s + d);
    return k;
  }

  /** Radians the road turns in the direction of `side` over the next `reach` metres. */
  private turnAhead(s: number, reach: number, side: number): number {
    let sum = 0;
    for (let d = 0; d < reach; d += this.track.sampleSpacing) sum += Math.max(0, this.at(s + d) * side) * this.track.sampleSpacing;
    return sum;
  }

  /** Fastest speed at which the car can follow curvature `k`, gripping or drifting. */
  private speedFor(k: number, drifting: boolean): number {
    const { spec, profile } = this;
    // Cutting the corner opens the radius out a little.
    const radius = 1 / Math.max(1e-4, Math.abs(k)) + profile.line * 5;
    const grip = (v: number) => (spec.steerRate / (1 + v / spec.steerFalloffSpeed)) * (1 - spec.understeer * clamp((v / spec.maxSpeed - 2 / 3) * 3, 0, 1));
    const slide = spec.driftGrip * 0.62;
    let v = 8;
    while (v < 90 && v / radius < Math.max(grip(v), drifting ? slide : 0) * profile.cornerSpeed) v++;
    return v;
  }

  private willDrift(k: number): boolean {
    return Math.abs(k) > DRIFT_CURVATURE && this.profile.driftChance === 1;
  }

  private chooseSpeed(car: Readonly<CarState>, v: number): void {
    const decel = this.spec.brake * 0.7;
    let excess = 0;
    for (let d = 0; d < 110; d += this.track.sampleSpacing) {
      const k = this.at(car.s + d);
      const limit = this.speedFor(k, car.drifting || this.willDrift(k));
      const allowed = Math.sqrt(limit * limit + 2 * decel * Math.max(0, d - v * 0.1));
      excess = Math.max(excess, v - allowed);
    }
    if (excess > 0.5) this.keys.throttle = false;
    if (excess > 2.5) this.keys.brake = true;
  }

  private chooseGear(car: Readonly<CarState>): void {
    const { shiftDelay } = this.profile;
    let light = shiftLight(car, this.spec);
    // Turning on the power, a lower gear would throw the car into a slide: wait for the straight or the brakes.
    if (light < 0 && !car.drifting && this.keys.throttle && (this.keys.left || this.keys.right)) light = 0;
    if (light === 0) this.lightSince = null;
    else this.lightSince ??= this.time;
    const press = this.lightSince !== null && shiftDelay !== null && this.time - this.lightSince >= shiftDelay;
    this.keys.shiftUp = press && light > 0;
    this.keys.shiftDown = press && light < 0;
    if (press) this.lightSince = null;
  }

  private chooseDrift(car: Readonly<CarState>, v: number): void {
    if (car.drifting || this.time < this.liftUntil || v < this.spec.driftMinSpeed + 1) return;
    const k = this.sharpest(car.s, v * 0.45);
    if (Math.abs(k) < DRIFT_CURVATURE) return;
    const turn = this.turnAhead(car.s, 45, Math.sign(k));
    if (turn < 0.45) return;
    // One decision per corner: a stretch this long ago was a different one.
    if (!this.decided || Math.abs(car.progress - this.decided.s) > 60) {
      this.decided = { s: car.progress, drift: this.random() < this.profile.driftChance };
    }
    if (this.decided.drift && car.driftReady === 0) this.liftUntil = this.time + LIFT_TIME;
  }

  /** Lateral position to aim for at `s`: hug the inside of a bend there, otherwise the middle. */
  private lineAt(s: number): number {
    const c = this.track.sampleAt(s);
    const spare = c.width / 2 - this.spec.halfWidth - 1.6;
    let k = 0;
    let weight = 0;
    for (let d = -16; d <= 16; d += 4) {
      k += this.at(s + d);
      weight++;
    }
    const wander = this.profile.wander * Math.sin(s / 37 + this.time * 0.6 + this.wanderPhase);
    return clamp((k / weight) * 60, -1, 1) * spare * this.profile.line + wander;
  }

  private steer(car: Readonly<CarState>, v: number): void {
    const { anticipation } = this.profile;
    const reach = clamp(v * 0.42, 9, 26);
    const s = car.s + v * anticipation + reach;
    const target = this.track.sampleAt(s);
    const lateral = this.aside ?? this.lineAt(s);
    const dx = target.pos.x + target.right.x * lateral - car.x - car.vx * anticipation;
    const dz = target.pos.z + target.right.z * lateral - car.z - car.vz * anticipation;
    const turning = (car.drifting ? this.spec.driftGrip : this.spec.grip) * Math.sin(car.driftAngle);
    const course = (v > 3 ? Math.atan2(car.vx, car.vz) : car.heading) - turning * anticipation;
    // Positive = the target is to the right of where the car is travelling.
    const bearing = wrapAngle(course - Math.atan2(dx, dz));
    /** Radians per second the path has to bend to the right. */
    const need = (2 * Math.sin(bearing) * v) / Math.hypot(dx, dz);

    let wheel: number;
    if (car.drifting || this.time < this.liftUntil + 0.2) {
      // In a slide the path bends in proportion to the angle, so steer for the angle that gives the bend.
      const angle = clamp(need / this.spec.driftGrip, -this.spec.driftMaxAngle, this.spec.driftMaxAngle);
      wheel = need / this.spec.driftSteerRate + (angle - car.driftAngle) * 2.2;
    } else {
      const slowing = 1 + v / this.spec.steerFalloffSpeed;
      wheel = (need * slowing) / this.spec.steerRate + (need / this.spec.grip - car.driftAngle) * 1.2;
    }

    // Tap a key until the wheel is about where it is wanted.
    const holding = this.keys.right ? 1 : this.keys.left ? -1 : 0;
    const slack = holding === Math.sign(wheel) ? 0 : 0.18;
    this.keys.right = wheel > 0.1 && car.steer < wheel - slack;
    this.keys.left = wheel < -0.1 && car.steer > wheel + slack;
  }
}
