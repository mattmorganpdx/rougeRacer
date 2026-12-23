import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { standingsOf } from '../race/racers';
import { FieldBoard } from './board';
import { CAPS, el, prompt, type Readout } from './dom';
import type { RaceTiming } from './timing';
import { encoreLabel } from './tour-table';

export interface PauseActions {
  resume(): void;
  restart(): void;
  quit(): void;
  toggleSound(): void;
}

export class PauseScreen {
  private sound: Readout;
  private again: Readout;

  constructor(bus: EventBus, root: HTMLElement, game: GameView, timing: RaceTiming, { resume, restart, quit, toggleSound }: PauseActions) {
    const screen = el('rr-screen rr-pause', root);
    const menu = el('rr-pause-menu', screen);
    el('rr-headline', menu, 'PAUSED');
    el('rr-tagline', menu, "WE'LL BE RIGHT BACK");
    const prompts = el('rr-prompts', menu);
    prompt(prompts, CAPS.pause, 'RESUME', resume);
    this.again = prompt(prompts, CAPS.retry, '', restart);
    prompt(prompts, CAPS.back, 'QUIT', quit);
    this.sound = prompt(prompts, CAPS.mute, '', toggleSound);

    const field = new FieldBoard(screen, game.racers.length, 'GAP');
    bus.on('phase', ({ phase }) => {
      if (phase === 'paused') field.fill(game, standingsOf(game.racers, game.track), timing);
    });
  }

  update({ mode, tour, canRetry }: GameView, muted: boolean): void {
    this.again.el.parentElement!.hidden = !canRetry;
    this.again.set(mode === 'tour' ? encoreLabel(tour) : 'RESTART');
    this.sound.set(muted ? 'SOUND: OFF' : 'SOUND: ON');
  }
}
