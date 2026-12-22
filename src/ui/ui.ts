import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import { el } from './dom';
import { Hud } from './hud';
import { PauseScreen } from './pause';
import { ResultsScreen } from './results';
import { TitleScreen } from './title';
import './ui.css';

/** Every screen, built once. Which of them shows is decided in CSS from `data-phase` on the root. */
export class GameUi {
  private title: TitleScreen;
  private hud: Hud;

  constructor(
    bus: EventBus,
    root: HTMLElement,
    private game: Game,
  ) {
    const ui = el('rr-ui', root);
    const { def } = game.track;
    const start = () => game.start();
    const quit = () => game.quit();
    this.hud = new Hud(bus, ui, def.checkpoints.length);
    this.title = new TitleScreen(ui, def.name, start);
    new ResultsScreen(bus, ui, game, start, quit);
    new PauseScreen(ui, { resume: () => game.togglePause(), restart: start, quit });
  }

  /** Call once per rendered frame, in every phase. */
  update(): void {
    this.title.update(this.game);
    this.hud.update(this.game);
  }
}
