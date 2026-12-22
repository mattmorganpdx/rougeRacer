import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { FieldBoard } from './board';
import { CAPS, el, prompt, Readout } from './dom';
import { holder } from './field';
import { formatTime } from './format';
import { portrait } from './portraits';
import type { RaceTiming } from './timing';
import { resultsView } from './view';

export interface ResultsActions {
  retry(): void;
  drivers(): void;
  title(): void;
}

interface RecordRow {
  driver: Readout;
  time: Readout;
}

function recordRow(parent: HTMLElement, label: string): RecordRow {
  const row = el('rr-row rr-row-best rr-row-record', parent);
  el('rr-label', row, label);
  return { driver: new Readout('rr-label rr-record-driver', row), time: new Readout('rr-time', row) };
}

/**
 * How the race stood when the player's ended, and it stays that way: rivals still out there keep driving behind it, but
 * rows that shuffled while being read would contradict the place just announced. Their gaps are those on the road.
 */
export class ResultsScreen {
  private screen: HTMLElement;
  private face: HTMLElement;
  private headline: Readout;
  private tagline: Readout;
  private field: FieldBoard;
  private totalLabel: Readout;
  private total: Readout;
  private best: Readout;
  private records: { lap: RecordRow; total: RecordRow };
  private callout: Readout;
  private laps: { row: HTMLElement; time: Readout }[];

  constructor(bus: EventBus, root: HTMLElement, game: GameView, private timing: RaceTiming, { retry, drivers, title }: ResultsActions) {
    this.screen = el('rr-screen rr-results', root);
    const head = el('rr-results-head', this.screen);
    this.face = el('rr-results-face', head);
    const words = el('rr-results-words', head);
    this.headline = new Readout('rr-headline', words);
    this.tagline = new Readout('rr-tagline', words);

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
    this.records = { lap: recordRow(totals, 'LAP RECORD'), total: recordRow(totals, 'RACE RECORD') };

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
    const { lastResult, race, records, roster, driver } = game;
    if (!lastResult) return;
    this.field.fill(game, lastResult.standings, this.timing);
    const view = resultsView(lastResult, race.laps, driver);
    this.face.innerHTML = portrait(driver.id);
    this.screen.dataset.outcome = lastResult.outcome;
    this.headline.set(view.headline);
    this.tagline.set(view.tagline ?? '');
    this.tagline.el.hidden = view.tagline === null;
    this.totalLabel.set(view.totalLabel);
    this.total.set(formatTime(lastResult.totalTime));
    this.best.set(formatTime(lastResult.bestLap));
    this.records.lap.time.set(formatTime(records.bestLap));
    this.records.lap.driver.set(holder(roster, records.bestLapDriver));
    this.records.total.time.set(formatTime(records.bestTotal));
    this.records.total.driver.set(holder(roster, records.bestTotalDriver));
    this.callout.set(view.callout ?? '');
    this.callout.el.hidden = view.callout === null;
    this.laps.forEach(({ row, time }, i) => {
      time.set(formatTime(view.laps[i].time));
      row.classList.toggle('rr-fastest', view.laps[i].best);
    });
  }
}
