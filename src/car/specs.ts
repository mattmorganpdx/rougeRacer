import type { CarSpec } from './types';

export const comet: CarSpec = {
  id: 'comet',
  name: 'The Comet',
  maxSpeed: 58,
  accel: 12,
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
  wallBounce: 0.3,
  wallScrub: 0.5,
  wallDrag: 0.12,
  wallAlign: 5,
};
