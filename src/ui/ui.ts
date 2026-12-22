import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { InputDevice } from '../core/input';
import { el } from './dom';
import { Hud } from './hud';
import { PauseScreen } from './pause';
import { ResultsScreen } from './results';
import { RaceTiming } from './timing';
import { TitleScreen } from './title';
import './ui.css';

/** The sound switch, as the pause screen needs it. */
export interface SoundControl {
  readonly muted: boolean;
  /** False until the browser lets the page make noise, which takes a key or a click. */
  readonly unlocked: boolean;
  setMuted(muted: boolean): void;
}

/** Every screen, built once. Which of them shows is decided in CSS from `data-phase` on the root. */
export class GameUi {
  private timing = new RaceTiming();
  private title: TitleScreen;
  private hud: Hud;
  private pause: PauseScreen;

  constructor(
    bus: EventBus,
    private root: HTMLElement,
    private game: Game,
    private sound: SoundControl,
  ) {
    const ui = el('rr-ui', root);
    const start = () => game.start();
    const quit = () => game.quit();
    this.hud = new Hud(bus, ui, game, this.timing);
    this.title = new TitleScreen(ui, game, start);
    new ResultsScreen(bus, ui, game, this.timing, start, quit);
    this.pause = new PauseScreen(bus, ui, game, this.timing, {
      resume: () => game.togglePause(),
      restart: start,
      quit,
      toggleSound: () => sound.setMuted(!sound.muted),
    });
  }

  /** Call once per rendered frame, in every phase. */
  update(device: InputDevice): void {
    const { dataset } = this.root;
    if (dataset.device !== device) dataset.device = device;
    const sound = this.sound.unlocked ? 'on' : 'locked';
    if (dataset.sound !== sound) dataset.sound = sound;
    const { phase, racers, race } = this.game;
    // Only these: behind the results the rivals drive on, but `elapsed` has stopped.
    if (phase === 'countdown' || phase === 'racing') this.timing.record(racers, race.elapsed);
    this.pause.update(this.sound.muted);
    this.title.update(this.game);
    this.hud.update(this.game);
  }
}
