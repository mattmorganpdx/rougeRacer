import type { EventBus } from '../core/events';
import { insist } from '../core/insist';
import type { DriverDef } from '../race/roster';
import { STAGES } from './stages';
import type { BonusStage } from './types';

export { VideoBook, type VideoGrades } from './book';
export { STAGES } from './stages';
export { type BonusResult, type BonusStage, type Grade, type Judgement, LAYERS, RESYNC } from './types';

/** The stages themselves, with their songs, are a file of their own in the build: nobody gets to one before their fourth race. */
let play: typeof import('./play') | null = null;

export async function loadStages(): Promise<void> {
  play ??= await insist('Music Videos', () => import('./play'));
}

/** Whether `createBonus` can be called yet. */
export const stagesReady = (): boolean => play !== null;

/**
 * The stage with this id, for this driver in what they are wearing. Says how it is going on the `bus`. A `retake`, of one that has been
 * begun before on the same tour, gives no encore back.
 */
export function createBonus(id: string, driver: DriverDef, bus?: EventBus, retake = false): BonusStage {
  const def = STAGES[id];
  if (!def) throw new Error(`No bonus stage "${id}"`);
  if (!play) throw new Error('The Music Videos have not been loaded');
  return new play.VideoStage(def, driver, bus, retake);
}
