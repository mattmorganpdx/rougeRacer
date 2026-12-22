import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { CAPS, el, prompt, Readout } from './dom';
import { formatTime } from './format';
import { resultsView } from './view';

export class ResultsScreen {
  private screen: HTMLElement;
  private headline: Readout;
  private placeRow: HTMLElement;
  private place: Readout;
  private totalLabel: Readout;
  private total: Readout;
  private best: Readout;
  private record: Readout;
  private callout: Readout;
  private laps: { row: HTMLElement; time: Readout }[];

  constructor(bus: EventBus, root: HTMLElement, game: GameView, onRetry: () => void, onTitle: () => void) {
    this.screen = el('rr-screen rr-results', root);
    this.headline = new Readout('rr-headline', this.screen);

    const board = el('rr-plate rr-board', this.screen);
    const list = el('rr-laps', board);
    this.laps = Array.from({ length: game.race.laps }, (_, i) => {
      const row = el('rr-row rr-lap-row', list);
      el('rr-label', row, `LAP ${i + 1}`);
      return { row, time: new Readout('rr-time', row) };
    });

    const totals = el('rr-totals', board);
    this.totalLabel = new Readout('rr-label', totals);
    this.total = new Readout('rr-time rr-total', totals);
    this.placeRow = el('rr-row', totals);
    el('rr-label', this.placeRow, 'POSITION');
    this.place = new Readout('rr-time', this.placeRow);
    const bestRow = el('rr-row', totals);
    el('rr-label', bestRow, 'BEST LAP');
    this.best = new Readout('rr-time', bestRow);
    const recordRow = el('rr-row rr-row-best', totals);
    el('rr-label', recordRow, 'ALL-TIME');
    this.record = new Readout('rr-time', recordRow);

    this.callout = new Readout('rr-callout', board);

    const prompts = el('rr-prompts', this.screen);
    prompt(prompts, CAPS.retry, 'RETRY', onRetry);
    prompt(prompts, CAPS.confirm, 'TITLE', onTitle);

    bus.on('phase', ({ phase }) => {
      if (phase === 'results') this.fill(game);
    });
  }

  private fill({ lastResult, race, records }: GameView): void {
    if (!lastResult) return;
    const view = resultsView(lastResult, race.laps);
    this.screen.dataset.outcome = lastResult.outcome;
    this.headline.set(view.headline);
    this.place.set(view.place ?? '');
    this.placeRow.hidden = view.place === null;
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
