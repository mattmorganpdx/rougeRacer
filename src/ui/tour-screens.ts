import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { Options } from '../core/options';
import { StoryScreen } from './story';
import { type Prize, TourEnd } from './tour-end';
import { TourHub } from './tour-hub';
import type { SoundControl } from './ui';
import { VideoScreen } from './video';

/** What there is between the races of a tour, the Music Videos included, and after them. With all its text this is a file of its own in the build: see `tour-now.ts`. */
export class TourScreens {
  private hub: TourHub;
  private story: StoryScreen;
  private end: TourEnd;
  private video: VideoScreen;

  constructor(bus: EventBus, root: HTMLElement, private game: Game, private sound: SoundControl, options: Options, confirm: () => void, won: readonly Prize[]) {
    const title = () => game.quit();
    this.hub = new TourHub(bus, root, { race: () => game.nextStop(), abandon: () => game.abandonTour(), title, changeStory: () => options.cycle('story') }, options);
    this.story = new StoryScreen(bus, root, game, options, () => sound.cue('bulletin'));
    this.video = new VideoScreen(bus, root, game, { onward: () => game.confirm(), again: () => game.retry(), title });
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
    this.video.update(this.game);
  }
}
