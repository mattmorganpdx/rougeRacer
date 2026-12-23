import type { KeyValueStore } from '../race/records';

const KEY = 'rouge-racer:options';
/** Milliseconds, either way. */
export const MOST_TIMING = 300;

/** Which scenes are played backstage before a stop of the tour: all, those that have not been told on an earlier tour, or none. */
export const STORY_OPTIONS = ['new', 'all', 'off'] as const;
export type StoryOption = (typeof STORY_OPTIONS)[number];

/** What the player has set to suit their eyes, ears and machine, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class Options {
  /** No sudden changes of brightness, and nothing that blinks. */
  reducedFlashing: boolean;
  /** Milliseconds later than the machine says that music is heard, by headphones with a delay for example. Negative if it is earlier. */
  timing = 0;
  story: StoryOption = 'new';

  /** `calm` is what the browser says the player would like, until they say so here. */
  constructor(
    private store: KeyValueStore | null = null,
    calm = false,
  ) {
    this.reducedFlashing = calm;
    try {
      const { reducedFlashing, timing, story } = Object(JSON.parse(store?.getItem(KEY) ?? '{}'));
      if (typeof reducedFlashing === 'boolean') this.reducedFlashing = reducedFlashing;
      if (typeof timing === 'number' && Math.abs(timing) <= MOST_TIMING) this.timing = Math.round(timing);
      if (STORY_OPTIONS.includes(story)) this.story = story;
    } catch {
      // Unreadable or blocked: as if for the first time.
    }
  }

  toggleFlashing(): void {
    this.reducedFlashing = !this.reducedFlashing;
    this.save();
  }

  adjustTiming(by: number): void {
    this.timing = Math.max(-MOST_TIMING, Math.min(MOST_TIMING, this.timing + by));
    this.save();
  }

  /** The next of them, round the end. */
  cycleStory(): void {
    this.story = STORY_OPTIONS[(STORY_OPTIONS.indexOf(this.story) + 1) % STORY_OPTIONS.length];
    this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ reducedFlashing: this.reducedFlashing, timing: this.timing, story: this.story }));
    } catch {
      // Quota or privacy mode: the choice still stands for this session.
    }
  }
}
