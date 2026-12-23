import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options } from '../core/options';
import { standingsOf } from '../race/racers';
import { FieldBoard } from './board';
import { type Caps, CAPS, el, mark, Menu, prompt, type Readout } from './dom';
import type { RaceTiming } from './timing';
import { encoreLabel } from './tour-table';

export interface PauseActions {
  resume(): void;
  restart(): void;
  quit(): void;
  toggleSound(): void;
  /** Past a bonus stage. */
  skip(): void;
  options(): void;
  adjustTiming(ms: number): void;
}

/** Milliseconds to a press. */
export const TIMING_STEP = 10;

/** +20 MS */
export const timingText = (ms: number): string => `${ms > 0 ? '+' : ms < 0 ? '−' : ''}${Math.abs(ms)} MS`;

export class PauseScreen {
  private sound: Readout;
  private again: Readout;
  private leave: Readout;
  private skip: Readout;
  /** Only for a bonus stage. */
  private timing: Readout;
  private menu: Menu;

  constructor(bus: EventBus, root: HTMLElement, game: GameView, timing: RaceTiming, { resume, restart, quit, toggleSound, skip, options, adjustTiming }: PauseActions) {
    const screen = mark(el('rr-screen rr-pause', root), 'region', 'Paused');
    const menu = el('rr-pause-menu', screen);
    el('rr-headline', menu, 'PAUSED');
    el('rr-tagline', menu, "WE'LL BE RIGHT BACK");
    const prompts = el('rr-prompts', menu);
    const items: HTMLElement[] = [];
    const item = (caps: Caps, label: string, onClick: () => void) => {
      const readout = prompt(prompts, caps, label, onClick);
      items.push(readout.el.parentElement!);
      return readout;
    };
    item(CAPS.pause, 'RESUME', resume);
    this.again = item(CAPS.retry, '', restart);
    this.leave = item(CAPS.back, '', quit);
    this.sound = item(CAPS.mute, '', toggleSound);
    this.skip = item(CAPS.next, 'SKIP', skip);
    item(CAPS.options, 'OPTIONS', options);
    this.timing = item(CAPS.steer, '', () => adjustTiming(TIMING_STEP));
    this.menu = new Menu(items);

    const field = new FieldBoard(screen, game.racers.length, 'GAP');
    bus.on('phase', ({ phase }) => {
      if (phase !== 'paused') return;
      this.menu.highlight(0);
      field.fill(game, standingsOf(game.racers, game.track), timing);
    });
  }

  move(step: number): void {
    this.menu.move(step);
  }

  confirm(): void {
    this.menu.confirm();
  }

  get picked(): string {
    return this.menu.picked?.querySelector('.rr-prompt-label')?.textContent ?? '';
  }

  update({ tour, canRetry, retryCosts, canSkip, bonus }: GameView, options: Options): void {
    this.again.el.parentElement!.hidden = !canRetry;
    // Going on with the tour later is starting over by another name.
    const forfeits = canSkip && tour?.state.underway && !bonus?.retake;
    this.again.set(retryCosts ? encoreLabel(tour) : forfeits ? 'RESTART · NO ENCORE' : 'RESTART');
    this.leave.set(retryCosts && canRetry ? 'QUIT · −1 ENCORE' : 'QUIT');
    this.skip.el.parentElement!.hidden = !canSkip;
    this.timing.el.parentElement!.hidden = bonus === null;
    this.timing.set(`TIMING: ${timingText(options.timing)}`);
    this.sound.set(options.muted ? 'SOUND: OFF' : 'SOUND: ON');
  }
}
