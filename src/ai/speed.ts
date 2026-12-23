import { gripYaw } from '../car/physics';
import type { CarSpec } from '../car/types';
import type { RacingLine } from './line';

/** A stretch of the line worth drifting. Indices are track samples; `to` may run past the end of the lap. */
export interface DriftZone {
  from: number;
  to: number;
  /** 1 right, -1 left. */
  side: number;
}

/** Bends gentler than this are not part of a drift, 1/m. */
const DRIFT_BEND = 1 / 115;
/** Radians a corner has to turn for a drift to pay for its entry. */
const DRIFT_TURN = 0.5;
/** Corners that grip alone takes at this fraction of top speed gain nothing from a drift. */
const FLAT_OUT = 0.92;
/** The gentlest bend and the least turn of a corner to slide for show. */
const SHOW_BEND = 1 / 150;
const SHOW_TURN = 0.4;
/** Slide angle the plan counts on, as a fraction of the car's limit. The rest is for corrections. */
const SLIDE_USE = 0.78;
/** Fraction of the brakes the plan counts on. */
const PLANNED_BRAKING = 0.65;
const CEILING = 100;

/** Radians per second a sliding car's path can turn at full throttle. */
export function slideYaw(spec: CarSpec): number {
  return spec.driftGrip * Math.sin(spec.driftMaxAngle * SLIDE_USE);
}

/** Fastest speed at which the car can hold a bend, gripping or sliding. */
export function cornerSpeed(spec: CarSpec, bend: number, sliding: boolean): number {
  const k = Math.abs(bend);
  let [lo, hi] = [0, CEILING];
  while (hi - lo > 0.05) {
    const v = (lo + hi) / 2;
    if (v * k < gripYaw(spec, v)) lo = v;
    else hi = v;
  }
  return sliding ? Math.max(lo, Math.min(CEILING, slideYaw(spec) / k)) : lo;
}

/** Every corner a player would slide, tightest first, whether or not it is any quicker. */
export const showZones = (line: RacingLine, spec: CarSpec): DriftZone[] => zonesOf(line, spec, SHOW_BEND, SHOW_TURN, Infinity);

/** The corners worth drifting in this car, tightest first. */
export const driftZones = (line: RacingLine, spec: CarSpec): DriftZone[] => zonesOf(line, spec, DRIFT_BEND, DRIFT_TURN, FLAT_OUT);

/** Corners with bends of at least `gentlest` all the way, that turn more than `least`, and are slower than `flat` of top speed on grip alone. */
function zonesOf(line: RacingLine, spec: CarSpec, gentlest: number, least: number, flat: number): DriftZone[] {
  const { curvature, step } = line;
  const n = curvature.length;
  const at = (i: number) => curvature[i % n];
  const found: (DriftZone & { bend: number })[] = [];
  // Start on a straight, so that no corner is cut in two by the start line.
  const start = curvature.findIndex((k) => Math.abs(k) < gentlest);
  for (let i = start; i < start + n; ) {
    const side = Math.sign(at(i));
    let [j, turn, bend] = [i, 0, 0];
    for (; j < start + n && at(j) * side > gentlest; j++) {
      turn += Math.abs(at(j)) * step[j % n];
      bend = Math.max(bend, Math.abs(at(j)));
    }
    if (turn > least && cornerSpeed(spec, bend, false) < spec.maxSpeed * flat) found.push({ from: i % n, to: (i % n) + j - i, side, bend });
    i = Math.max(j, i + 1);
  }
  return found.sort((a, b) => b.bend - a.bend).map(({ from, to, side }) => ({ from, to, side }));
}

/** Speed to be doing at each sample to make every bend ahead, taking the `zones` in a drift. */
export function speedLimits(line: RacingLine, spec: CarSpec, zones: readonly DriftZone[], cornering: number): number[] {
  const { curvature, step } = line;
  const n = curvature.length;
  const sliding = new Array<boolean>(n).fill(false);
  for (const { from, to } of zones) for (let i = from; i < to; i++) sliding[i % n] = true;
  const limits = curvature.map((k, i) => cornerSpeed(spec, k, sliding[i]) * cornering);
  // Twice round, so that braking for the first corner carries back over the start line.
  for (let i = 2 * n - 1; i >= 0; i--) {
    const next = limits[(i + 1) % n];
    limits[i % n] = Math.min(limits[i % n], Math.sqrt(next * next + 2 * PLANNED_BRAKING * spec.brake * step[i % n]));
  }
  return limits;
}

/** The speed the car gets to at each sample on a flying lap within the `limits`, without Showtime. */
export function flyingLap(line: RacingLine, spec: CarSpec, limits: readonly number[]): number[] {
  const n = limits.length;
  const speeds = limits.map((l) => Math.min(l, spec.maxSpeed));
  // Twice round, so that the run-up to the start line counts.
  for (let i = 0; i < 2 * n; i++) {
    const v = speeds[i % n];
    const gain = spec.accel * (1 - (v / spec.maxSpeed) ** 2) * line.step[i % n];
    speeds[(i + 1) % n] = Math.min(speeds[(i + 1) % n], Math.sqrt(v * v + 2 * Math.max(0, gain)));
  }
  return speeds;
}
