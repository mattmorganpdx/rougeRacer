import type { DriverDef } from '../../race/roster';
import { legOf, type TourOutcome, type TourView } from '../../race/tour';
import { CHAMPIONS, ENDINGS } from './endings';
import { legOne } from './leg-1';
import { legThree } from './leg-3';
import { legTwo } from './leg-2';
import { TAUNTS } from './taunts';
import type { ByDriver, Ending, EndingText, Exchange, LegStory } from './types';

export type { Ending, EndingText, Exchange, StoryLine, StoryVoice } from './types';

/** The story of the tour, leg by leg. Fetched with the screens of the tour (`ui/tour-now.ts`): nothing else should import it but for its types. */
export const LEGS: readonly LegStory[] = [legOne, legTwo, legThree];

/** What the tour screens know of somebody. The band is any at all, so that there is something to say for one without a line of its own. */
export interface Performer extends Pick<DriverDef, 'id' | 'name'> {
  band: string;
}

const find = (cast: readonly Performer[], id: string | null): Performer | undefined => cast.find((d) => d.id === id);

function forDriver<T>(texts: ByDriver<T>, driver: Performer | undefined): T {
  const own = [driver?.id, driver?.band].find((key) => key !== undefined && Object.hasOwn(texts, key));
  return own === undefined ? texts.any : texts[own];
}

/** What is said before the next stop of the tour: two or three exchanges, or none if a stop is not what comes next. */
export function storyFor({ def, state, next, rival }: Pick<TourView, 'def' | 'state' | 'next' | 'rival'>, cast: readonly Performer[]): Exchange[] {
  if (next?.kind !== 'stop') return [];
  const leg = legOf(def, next.index);
  const within = next.index - def.legs.slice(0, leg).reduce((sum, l) => sum + l.stops.length, 0);
  const story = LEGS[Math.min(leg, LEGS.length - 1)];
  const band = find(cast, state.driver)?.band ?? '';
  const there = (b: string) => cast.some((d) => d.band === b);
  const told = (story.stops[within]?.[band] ?? story.any).filter((e) => (!e.with || there(e.with)) && !(e.without && there(e.without)));
  if (rival === null || within % 2 === 0) return told;
  const answers = forDriver(story.rivals, find(cast, rival));
  return [...told, answers[((within - 1) / 2) % answers.length]];
}

/** What the rival calls across the hub. */
export function tauntFor({ state, standings, rival }: Pick<TourView, 'state' | 'standings' | 'rival'>, cast: readonly Performer[]): string {
  const at = (id: string | null) => standings.find((s) => s.id === id)?.position ?? Infinity;
  const { ahead, behind } = forDriver(TAUNTS, find(cast, rival));
  const lines = at(rival) < at(state.driver) ? ahead : behind;
  return lines[state.results.length % lines.length];
}

export function endingOf({ place, cut }: Pick<TourOutcome, 'place' | 'cut'>): Ending {
  if (cut) return 'cut';
  return place === 1 ? 'won' : place <= 3 ? 'podium' : 'alsoRan';
}

export const endingFor = (outcome: Pick<TourOutcome, 'place' | 'cut'>, driver: Performer): EndingText => forDriver(ENDINGS, driver)[endingOf(outcome)];

export const championLine = (driver: Performer): string => forDriver(CHAMPIONS, driver);
