import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { FieldBoard } from './board';
import { CAPS, el, prompt, Readout } from './dom';
import { formatTime } from './format';
import type { RaceTiming } from './timing';
import { resultsView } from './view';

export interface ResultsActions {
  retry(): void;
  drivers(): void;
  title(): void;
}

/**
 * How the race stood when the player's ended, and it stays that way: rivals still out there keep driving behind it, but
 * rows that shuffled while being read would contradict the place just announced. Their gaps are those on the road.
 */
export class ResultsScreen {
  private screen: HTMLElement;
  private headline: Readout;
  private tagline: Readout;
  private field: FieldBoard;
  private totalLabel: Readout;
  private total: Readout;
  private best: Readout;
  private record: Readout;
  private callout: Readout;
  private laps: { row: HTMLElement; time: Readout }[];

  constructor(bus: EventBus, root: HTMLElement, game: GameView, private timing: RaceTiming, { retry, drivers, title }: ResultsActions) {
    this.screen = el('rr-screen rr-results', root);
    this.headline = new Readout('rr-headline', this.screen);
    this.tagline = new Readout('rr-tagline', this.screen);

    const boards = el('rr-boards', this.screen);
    this.field = new FieldBoard(boards, game.racers.length, 'TIME');
    const board = el('rr-plate rr-board', boards);
    const list = el('rr-laps', board);
    this.laps = Array.from({ length: game.race.laps }, (_, i) => {
      const row = el('rr-row rr-lap-row', list);
      el('rr-label', row, `LAP ${i + 1}`);
      return { row, time: new Readout('rr-time', row) };
    });

    const totals = el('rr-totals', board);
    this.totalLabel = new Readout('rr-label', totals);
    this.total = new Readout('rr-time rr-total', totals);
    const bestRow = el('rr-row', totals);
    el('rr-label', bestRow, 'BEST LAP');
    this.best = new Readout('rr-time', bestRow);
    const recordRow = el('rr-row rr-row-best', totals);
    el('rr-label', recordRow, 'ALL-TIME');
    this.record = new Readout('rr-time', recordRow);

    this.callout = new Readout('rr-callout', board);

    const prompts = el('rr-prompts', this.screen);
    prompt(prompts, CAPS.retry, 'RETRY', retry);
    prompt(prompts, CAPS.confirm, 'DRIVERS', drivers);
    prompt(prompts, CAPS.back, 'TITLE', title);

    bus.on('phase', ({ phase }) => {
      if (phase === 'results') this.fill(game);
    });
  }

  private fill(game: GameView): void {
    const { lastResult, race, records } = game;
    if (!lastResult) return;
    this.field.fill(game, lastResult.standings, this.timing);
    const view = resultsView(lastResult, race.laps);
    this.screen.dataset.outcome = lastResult.outcome;
    this.headline.set(view.headline);
    this.tagline.set(view.tagline ?? '');
    this.tagline.el.hidden = view.tagline === null;
    this.totalLabel.set(view.totalLabel);
    this.total.set(formatTime(lastResult.totalTime));
    this.best.set(formatTime(lastResult.bestLap));
    this.record.set(formatTime(records.bestLap));
    this.callout.set(view.callout ?? '');
    this.callout.el.hidden = view.callout === null;
    this.laps.forEach(({ row, time }, i) => {
      time.set(formatTime(view.laps[i].time));
      row.classList.toggle('rr-fastest', view.laps[i].best);
    });
  }
}
