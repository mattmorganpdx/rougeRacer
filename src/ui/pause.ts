import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options } from '../core/options';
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
  /** Past a bonus stage. */
  skip(): void;
  toggleFlashing(): void;
  adjustTiming(ms: number): void;
}

/** Milliseconds to a press. */
export const TIMING_STEP = 10;

/** TIMING: +20 MS */
export const timingLabel = (ms: number): string => `TIMING: ${ms > 0 ? '+' : ms < 0 ? '−' : ''}${Math.abs(ms)} MS`;

export class PauseScreen {
  private sound: Readout;
  private again: Readout;
  private leave: Readout;
  private skip: Readout;
  /** Only for a bonus stage. */
  private timing: Readout;
  private flashing: Readout;

  constructor(bus: EventBus, root: HTMLElement, game: GameView, timing: RaceTiming, { resume, restart, quit, toggleSound, skip, toggleFlashing, adjustTiming }: PauseActions) {
    const screen = el('rr-screen rr-pause', root);
    const menu = el('rr-pause-menu', screen);
    el('rr-headline', menu, 'PAUSED');
    el('rr-tagline', menu, "WE'LL BE RIGHT BACK");
    const prompts = el('rr-prompts', menu);
    prompt(prompts, CAPS.pause, 'RESUME', resume);
    this.again = prompt(prompts, CAPS.retry, '', restart);
    this.leave = prompt(prompts, CAPS.back, '', quit);
    this.sound = prompt(prompts, CAPS.mute, '', toggleSound);
    this.skip = prompt(prompts, CAPS.next, 'SKIP', skip);
    this.flashing = prompt(prompts, CAPS.flashing, '', toggleFlashing);
    this.timing = prompt(prompts, CAPS.steer, '', () => adjustTiming(TIMING_STEP));

    const field = new FieldBoard(screen, game.racers.length, 'GAP');
    bus.on('phase', ({ phase }) => {
      if (phase === 'paused') field.fill(game, standingsOf(game.racers, game.track), timing);
    });
  }

  update({ tour, canRetry, retryCosts, canSkip, bonus }: GameView, muted: boolean, options: Options): void {
    this.again.el.parentElement!.hidden = !canRetry;
    // Going on with the tour later is starting over by another name.
    const forfeits = canSkip && tour?.state.underway && !bonus?.retake;
    this.again.set(retryCosts ? encoreLabel(tour) : forfeits ? 'RESTART · NO MORE ENCORE' : 'RESTART');
    this.leave.set(retryCosts && canRetry ? 'QUIT · TAKES AN ENCORE' : 'QUIT');
    this.skip.el.parentElement!.hidden = !canSkip;
    this.timing.el.parentElement!.hidden = bonus === null;
    this.timing.set(timingLabel(options.timing));
    this.flashing.set(options.reducedFlashing ? 'FLASHING: REDUCED' : 'FLASHING: FULL');
    this.sound.set(muted ? 'SOUND: OFF' : 'SOUND: ON');
  }
}
