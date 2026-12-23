import type { McSpeaker } from '../types';

/** Rex, SYNTHIA, or whoever is the one to beat at the next stop. */
export type StoryVoice = McSpeaker | 'rival';

export interface StoryLine {
  who: StoryVoice;
  text: string;
}

/** A few lines shown together, in this order. */
export interface Exchange {
  lines: readonly StoryLine[];
  /** Only with somebody of this band in the cast. */
  with?: string;
  /** Only without. */
  without?: string;
}

/** By driver id, or failing that by band, or failing that `any`. */
export type ByDriver<T> = Readonly<Record<string, T>> & { readonly any: T };

/** What is said before one stop, by the band of the player. A band with nothing of its own gets the `any` of the leg. */
export type StopStory = Readonly<Record<string, readonly Exchange[]>>;

export interface LegStory {
  stops: readonly StopStory[];
  /** Holds before every stop of the leg, for whoever the player is. */
  any: readonly Exchange[];
  /**
   * What the rival has to say, and what comes back: the first before the second stop of the leg, the other before the fourth.
   * They do not know who they are talking to, or which of the two is ahead.
   */
  rivals: ByDriver<readonly Exchange[]>;
}

/** What the rival calls across in the hub: ahead of the player in the standings, or behind. */
export interface Taunts {
  ahead: readonly string[];
  behind: readonly string[];
}

/** How a tour ends: `podium` is second or third, `alsoRan` anything below, `cut` out of time with no encores left. */
export type Ending = 'won' | 'podium' | 'alsoRan' | 'cut';

export interface EndingText {
  headline: string;
  tale: string;
}
