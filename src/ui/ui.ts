import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { InputDevice } from '../core/input';
import { el } from './dom';
import { Hud } from './hud';
import { PauseScreen } from './pause';
import { ResultsScreen } from './results';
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
    const { def } = game.track;
    const start = () => game.start();
    const quit = () => game.quit();
    this.hud = new Hud(bus, ui, def.checkpoints.length);
    this.title = new TitleScreen(ui, def.name, start);
    new ResultsScreen(bus, ui, game, start, quit);
    this.pause = new PauseScreen(ui, {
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
    this.pause.update(this.sound.muted);
    this.title.update(this.game);
    this.hud.update(this.game);
  }
}
