import type { EventBus } from '../core/events';
import type { DriverDef } from '../race/roster';
import { VideoStage } from './stage';
import { STAGES } from './stages';
import type { BonusStage } from './types';

export { VideoBook, type VideoGrades } from './book';
export { STAGES } from './stages';
export { type BonusResult, type BonusStage, type Grade, type Judgement, LAYERS, RESYNC } from './types';

/** The stage with this id, for this driver in what they are wearing. Says how it is going on the `bus`. */
export function createBonus(id: string, driver: DriverDef, bus?: EventBus): BonusStage {
  const def = STAGES[id];
  if (!def) throw new Error(`No bonus stage "${id}"`);
  return new VideoStage(def, driver, bus);
}
