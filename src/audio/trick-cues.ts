import type { TrickId } from '../race/tricks';
import type { StingerName } from './stingers';

/**
 * What each trick sounds like as it is announced, to its target and to the player who does it, and how hard it lands: like
 * a wall at that speed, m/s, or not at all for one that is not a thing to be run into.
 */
export const TRICK_CUES: Readonly<Record<TrickId, { cue: StingerName; thump?: number }>> = {
  'cone-spill': { cue: 'trickCones', thump: 9 },
  spotlight: { cue: 'trickSpotlight' },
  loophole: { cue: 'trickLoophole' },
  slick: { cue: 'trickSlick', thump: 5 },
  feedback: { cue: 'trickFeedback' },
  inquiry: { cue: 'trickInquiry' },
  'synthia-encore': { cue: 'trickEncore' },
  bouquet: { cue: 'trickBouquet', thump: 3 },
};
