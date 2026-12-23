import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options } from '../core/options';
import { unlockMoment } from '../core/unlock-timing';
import type { Livery } from '../race/roster';
import { FieldBoard } from './board';
import { CAPS, el, mark, prompt, Readout } from './dom';
import { holder } from './field';
import { formatTime, placeName } from './format';
import { ghostVerdict } from './ghost-text';
import { paintSwatch } from './livery';
import { portrait } from './portraits';
import type { RaceTiming } from './timing';
import { TourGain } from './tour-gain';
import { TourTally } from './tour-tally';
import { encoreLabel } from './tour-table';
import { resultsView } from './view';

export interface ResultsActions {
  retry(): void;
  venue(): void;
  drivers(): void;
  title(): void;
  /** Confirm on tour, by mouse. */
  onward(): void;
  /** The race once more. */
  watch(): void;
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
  private boards: HTMLElement;
  private tour: TourGain;
  /** On tour there is a second page: what the race did to the standings. */
  private tally: TourTally;
  private prompts: { again: Readout; free: Readout[]; tour: Readout };
  private watch: Readout;
  private unlocks: HTMLElement;
  /** What it was last filled in for. */
  private filled: GameView['lastResult'] = null;
  private place: Readout;
  private lapList: HTMLElement;
  private laps: { row: HTMLElement; time: Readout }[] = [];

  constructor(bus: EventBus, root: HTMLElement, private game: GameView, private timing: RaceTiming, private options: Pick<Options, 'reducedMotion'>, { retry, venue, drivers, title, onward, watch }: ResultsActions) {
    this.screen = mark(el('rr-screen rr-results', root), 'region', 'Results');
    const head = el('rr-results-head', this.screen);
    this.face = el('rr-results-face', head);
    const words = el('rr-results-words', head);
    this.headline = new Readout('rr-headline', words);
    mark(this.headline.el, 'heading');
    this.tagline = new Readout('rr-tagline', words);

    const boards = (this.boards = el('rr-boards', this.screen));
    this.field = new FieldBoard(boards, game.racers.length, 'TIME');
    const board = el('rr-plate rr-board', boards);
    this.place = new Readout('rr-results-place', board);
    this.lapList = el('rr-laps', board);

    const totals = el('rr-totals', board);
    this.totalLabel = new Readout('rr-label', totals);
    this.total = new Readout('rr-time rr-total', totals);
    const bestRow = el('rr-row', totals);
    el('rr-label', bestRow, 'BEST LAP');
    this.best = new Readout('rr-time', bestRow);
    this.records = { lap: recordRow(totals, 'LAP RECORD'), total: recordRow(totals, 'RACE RECORD') };

    this.callout = new Readout('rr-callout', board);

    this.tally = new TourTally(this.screen);
    this.tour = new TourGain(this.screen);
    const prompts = el('rr-prompts', this.screen);
    this.prompts = {
      again: prompt(prompts, CAPS.retry, '', retry),
      free: [prompt(prompts, CAPS.next, game.venues.length > 1 ? 'NEXT VENUE' : 'VENUE', venue), prompt(prompts, CAPS.confirm, 'DRIVERS', drivers)],
      tour: prompt(prompts, CAPS.confirm, '', onward),
    };
    this.watch = prompt(prompts, CAPS.camera, 'REPLAY', watch);
    prompt(prompts, CAPS.back, 'TITLE', title);

    this.unlocks = el('rr-unlocks', this.screen);

    bus.on('phase', ({ phase }) => {
      if (phase === 'results') this.fill(game);
    });
    bus.on('stopFinished', (stop) => this.tour.fill(game, stop));
    bus.on('ghostResult', ({ unlocked }) => {
      if (unlocked) this.announce('NEW GHOST!', 'STAFF ACE');
    });
    bus.on('unlock', ({ livery }) => {
      const earned = game.driver.liveries.find((l) => l.id === livery);
      if (earned) this.present(earned);
    });
  }

  /** Turns to the standings, on tour. Returns whether they were not up yet. */
  showStandings(): boolean {
    const { tour, roster, mode } = this.game;
    if (mode !== 'tour' || !tour || !this.tally.root.hidden) return false;
    this.turn(true);
    this.tally.start(tour, roster, this.options.reducedMotion);
    return true;
  }

  /** From one page to the other, on tour. */
  flip(): void {
    if (!this.showStandings()) this.turn(false);
  }

  private turn(standings: boolean): void {
    this.boards.hidden = standings;
    this.tally.root.hidden = !standings;
  }

  /** Call once per rendered frame. */
  update(): void {
    const { mode, canRetry, ready, canReplay } = this.game;
    this.watch.el.parentElement!.hidden = !canReplay;
    if (mode === 'tour') this.prompts.tour.set(this.tally.root.hidden ? 'STANDINGS' : canRetry ? 'TAKE THE ZERO' : ready ? 'CONTINUE' : 'LOADING...');
    this.tally.update(this.options.reducedMotion);
  }

  private listLaps(count: number): void {
    if (this.laps.length === count) return;
    this.lapList.replaceChildren();
    this.laps = Array.from({ length: count }, (_, i) => {
      const row = el('rr-row rr-lap-row', this.lapList);
      el('rr-label', row, `LAP ${i + 1}`);
      return { row, time: new Readout('rr-time', row) };
    });
  }

  /** Under the others from this race, if any. */
  private present({ name, colors }: Livery): void {
    const card = this.announce('NEW LIVERY!', name.toUpperCase());
    const swatch = el('rr-swatch', card);
    card.prepend(swatch);
    paintSwatch(swatch, colors);
  }

  private announce(title: string, name: string): HTMLElement {
    const card = el('rr-prize', this.unlocks);
    card.style.animationDelay = `${unlockMoment(this.unlocks.children.length - 1)}s`;
    const words = el('rr-prize-words', card);
    el('rr-prize-title', words, title);
    el('rr-prize-name', words, name);
    return card;
  }

  private fill(game: GameView): void {
    const { lastResult, race, records, roster, driver, venue, variant, mode, tour, canRetry, lastGhost } = game;
    if (!lastResult) return;
    const onTour = mode === 'tour';
    this.tour.root.hidden = !onTour;
    const show = (label: Readout, shown: boolean) => (label.el.parentElement!.hidden = !shown);
    show(this.prompts.again, canRetry);
    this.prompts.again.set(onTour ? encoreLabel(tour) : 'RETRY');
    for (const label of this.prompts.free) show(label, !onTour);
    show(this.prompts.tour, onTour);
    this.turn(false);
    // Not after a replay.
    if (lastResult !== this.filled) this.unlocks.replaceChildren();
    this.filled = lastResult;
    this.place.set(placeName(venue, variant));
    this.listLaps(race.laps);
    this.field.fill(game, lastResult.standings, this.timing);
    const view = resultsView(lastResult, race.laps, driver);
    this.face.innerHTML = portrait(driver.id);
    this.screen.dataset.outcome = lastResult.outcome;
    this.headline.set(view.headline);
    const verdict = lastGhost && ghostVerdict(lastGhost, roster);
    if (lastGhost && lastGhost.seconds < 0) this.headline.set('GHOST BEATEN!');
    this.tagline.set(view.tagline ?? verdict ?? '');
    this.tagline.el.hidden = view.tagline === null && verdict === null;
    this.totalLabel.set(view.totalLabel);
    this.total.set(formatTime(lastResult.totalTime));
    this.best.set(formatTime(lastResult.bestLap));
    this.records.lap.time.set(formatTime(records.bestLap));
    this.records.lap.driver.set(holder(roster, records.bestLapDriver, records.bestLapManual, records.bestLapHelped));
    this.records.total.time.set(formatTime(records.bestTotal));
    this.records.total.driver.set(holder(roster, records.bestTotalDriver, records.bestTotalManual, records.bestTotalHelped));
    this.callout.set(view.callout ?? '');
    this.callout.el.hidden = view.callout === null;
    this.laps.forEach(({ row, time }, i) => {
      time.set(formatTime(view.laps[i].time));
      row.classList.toggle('rr-fastest', view.laps[i].best);
    });
  }
}
