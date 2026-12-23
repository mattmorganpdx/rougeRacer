import type { DriverDef } from '../race/roster';
import type { BonusStage } from './types';

export type { BonusResult, BonusStage } from './types';

/** The stage with this id, for this driver in what they are wearing. There are none yet, so it is over before it starts and worth nothing. */
export function createBonus(id: string, _driver: DriverDef): BonusStage {
  return { id, result: { stage: id, points: 0, encores: 0, grade: null }, update: () => {} };
}
