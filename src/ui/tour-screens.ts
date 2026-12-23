import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import { StoryScreen } from './story';
import { type Prize, TourEnd } from './tour-end';
import { TourHub } from './tour-hub';
import type { SoundControl } from './ui';

/** What there is between the races of a tour and after them. With all its text this is a file of its own in the build: see `tour-now.ts`. */
export class TourScreens {
  private hub: TourHub;
  private story: StoryScreen;
  private end: TourEnd;

  constructor(bus: EventBus, root: HTMLElement, private game: Game, private sound: SoundControl, confirm: () => void, won: readonly Prize[]) {
    const title = () => game.quit();
    this.hub = new TourHub(bus, root, { race: () => game.nextStop(), abandon: () => game.abandonTour(), title });
    this.story = new StoryScreen(bus, root, game, () => sound.cue('bulletin'));
    this.end = new TourEnd(bus, root, game, { title, onward: confirm, rolling: (on) => sound.setCredits(on) }, won);
  }

  /** Whether a story is being told, over the hub. */
  get telling(): boolean {
    return this.story.telling;
  }

  /** Turns the page. Returns whether there was one to turn. */
  confirm(): boolean {
    const { game, story } = this;
    if (story.telling) story.next();
    else if (game.phase !== 'tour' || game.tour?.next || !this.end.next()) return false;
    this.sound.cue('move');
    return true;
  }

  skipStory(): void {
    this.story.skip();
    this.sound.cue('move');
  }

  /** Asks first. */
  abandon(): void {
    this.hub.abandon();
  }

  scroll(step: number): void {
    this.end.scroll(step);
  }

  /** Call once per rendered frame. */
  update(): void {
    this.story.update();
    this.hub.update(this.game, this.telling);
    this.end.update(this.game);
  }
}
