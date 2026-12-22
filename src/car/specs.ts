import type { CarSpec } from './types';

/** Glim's, and the reference: every other car is this one with some numbers moved. */
export const comet: CarSpec = {
  id: 'comet',
  name: 'The Comet',
  maxSpeed: 58,
  accel: 12,
  gears: [16, 29, 43, 57, 75],
  brake: 30,
  reverseRatio: 0.25,
  coastDrag: 1.5,
  airDrag: 0.0015,

  steerRate: 1.6,
  steerFalloffSpeed: 48,
  understeer: 0.2,
  grip: 6,
  gripKeep: 0.5,

  driftMinSpeed: 21,
  driftExitSpeed: 14,
  driftWindow: 0.5,
  driftSteerRate: 1.3,
  driftKick: 1.2,
  driftGrip: 1.7,
  driftKeep: 0.9,
  driftAlign: 6,
  driftMaxAngle: 0.85,
  driftEndAngle: 0.12,
  driftExitKick: 3,

  glamRate: 0.36,
  glamWallLoss: 0.05,
  showtimeDuration: 3,
  showtimeSpeed: 1.25,
  showtimeAccel: 1.8,

  mass: 1,
  halfWidth: 0.95,
  halfLength: 2.1,
  wallBounce: 0.3,
  wallScrub: 0.5,
  wallDrag: 0.12,
  wallAlign: 5,
};

/** Kit's. Answers the wheel at once and leaps out of corners, then runs out of engine on the straights. */
export const minuet: CarSpec = {
  ...comet,
  id: 'minuet',
  name: 'The Minuet',
  maxSpeed: 55,
  accel: 14.5,
  gears: [13, 23, 34, 45, 57, 72],
  steerRate: 1.95,
  understeer: 0.1,
  grip: 7,
  gripKeep: 0.7,
  driftKick: 1.6,
  driftAlign: 7,
  mass: 0.75,
  halfWidth: 0.84,
  halfLength: 1.7,
};

/** Azure's. Goes where it is pointed at any speed, and would rather not slide. */
export const bluenote: CarSpec = {
  ...comet,
  id: 'bluenote',
  name: 'The Bluenote',
  maxSpeed: 61,
  accel: 11,
  gears: [18, 33, 48, 63, 80],
  steerRate: 1.75,
  steerFalloffSpeed: 52,
  understeer: 0.1,
  grip: 7.5,
  gripKeep: 0.65,
  driftMinSpeed: 26,
  driftSteerRate: 1.1,
  driftKick: 0.8,
  driftGrip: 1.6,
  driftKeep: 0.86,
  driftMaxAngle: 0.75,
  glamRate: 0.32,
  mass: 1.1,
  halfWidth: 0.96,
  halfLength: 2.35,
};

/** Shay's. Steps out early, holds any angle and gives the speed back; slow of foot when it has to grip. */
export const sashay: CarSpec = {
  ...comet,
  id: 'sashay',
  name: 'The Sashay',
  maxSpeed: 56.5,
  accel: 11,
  gears: [17, 29, 40, 53, 73],
  steerRate: 1.5,
  grip: 5.5,
  driftMinSpeed: 18,
  driftSteerRate: 1.5,
  driftGrip: 1.8,
  driftKeep: 0.95,
  driftMaxAngle: 0.92,
  driftExitKick: 4,
  glamRate: 0.38,
  mass: 0.95,
  halfWidth: 1,
  halfLength: 2.15,
};

/** Rev's. Nothing leaves a corner harder, or takes more road getting round it. */
export const kickdrum: CarSpec = {
  ...comet,
  id: 'kickdrum',
  name: 'The Kickdrum',
  maxSpeed: 58.5,
  accel: 16.5,
  gears: [21, 38, 56, 77],
  steerRate: 1.5,
  understeer: 0.3,
  grip: 5.3,
  driftSteerRate: 1.2,
  driftGrip: 1.55,
  mass: 1.3,
  halfWidth: 1,
  halfLength: 2.2,
};

/** Razz's. The fastest thing in a straight line, and it has not heard of corners. */
export const tantrum: CarSpec = {
  ...comet,
  id: 'tantrum',
  name: 'The Tantrum',
  maxSpeed: 63,
  accel: 13,
  gears: [17, 30, 43, 56, 69, 84],
  steerRate: 1.45,
  steerFalloffSpeed: 44,
  understeer: 0.34,
  grip: 5.3,
  driftSteerRate: 1.2,
  driftGrip: 1.6,
  driftKeep: 0.87,
  mass: 1.05,
  halfWidth: 1.06,
  halfLength: 2.2,
};

/** Moxie's. Other cars bounce off it, and so do walls. */
export const knuckle: CarSpec = {
  ...comet,
  id: 'knuckle',
  name: 'The Knuckle',
  maxSpeed: 59.5,
  accel: 10.5,
  gears: [19, 34, 49, 63, 79],
  steerRate: 1.5,
  mass: 1.6,
  halfWidth: 1,
  halfLength: 2.2,
  wallScrub: 0.35,
  wallDrag: 0.08,
};

/** Squall's. No vices: it slides less far, straightens itself up and forgives a brush with the wall. */
export const drizzle: CarSpec = {
  ...comet,
  id: 'drizzle',
  name: 'The Drizzle',
  maxSpeed: 57,
  gears: [16, 29, 42, 56, 74],
  steerRate: 1.7,
  understeer: 0.12,
  grip: 7,
  driftSteerRate: 1.2,
  driftAlign: 8,
  glamWallLoss: 0.02,
  halfWidth: 0.88,
  halfLength: 2.15,
  wallScrub: 0.35,
};

/** Cortina's. All tail: it snaps out, swings past where it was meant to stop and takes its time coming back. */
export const duchess: CarSpec = {
  ...comet,
  id: 'duchess',
  name: 'The Duchess',
  maxSpeed: 59,
  accel: 11.5,
  gears: [24, 43, 60, 78],
  steerRate: 1.5,
  grip: 5.3,
  driftMinSpeed: 19,
  driftSteerRate: 1.45,
  driftKick: 1.8,
  driftGrip: 1.75,
  driftAlign: 4.5,
  driftMaxAngle: 0.95,
  mass: 1.15,
  halfWidth: 1,
  halfLength: 2.35,
};
