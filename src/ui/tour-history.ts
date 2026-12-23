import type { DriverDef } from '../race/roster';
import type { TourDifficulty } from '../race/tour';
import type { TourRecord } from '../race/tour-book';
import { button, CAPS, el, keyCaps, mark } from './dom';
import { ordinal } from './format';
import { portrait } from './portraits';
import { DIFFICULTIES } from './tour-table';

const LEVELS = Object.keys(DIFFICULTIES) as TourDifficulty[];

export interface HistoryRow {
  driver: DriverDef;
  /** Best place at each of `DIFFICULTIES`; null for a tour never finished. */
  best: (number | null)[];
}

/** The best each driver has done at each difficulty. Everybody who can be on tour is in it. */
export function historyRows(history: readonly TourRecord[], drivers: readonly DriverDef[]): HistoryRow[] {
  return drivers.map((driver) => ({
    driver,
    best: LEVELS.map((level) => {
      const places = history.filter((r) => r.driver === driver.id && r.difficulty === level).map((r) => r.place);
      return places.length > 0 ? Math.min(...places) : null;
    }),
  }));
}

/** Over the title: every tour seen through to its end. */
export class TourHistory {
  private root: HTMLElement;
  private rows: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = mark(el('rr-history', parent), 'dialog', 'Tour history');
    this.root.hidden = true;
    const plate = el('rr-plate rr-history-board', this.root);
    const head = el('rr-history-row rr-history-head', plate);
    el('', head, 'TOUR HISTORY');
    for (const level of LEVELS) el('', head, DIFFICULTIES[level]);
    this.rows = el('', plate);
    const close = button('rr-prompt', this.root, () => this.close());
    keyCaps(close, CAPS.confirm);
    close.append('CLOSE');
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show(history: readonly TourRecord[], drivers: readonly DriverDef[]): void {
    this.rows.replaceChildren();
    for (const { driver, best } of historyRows(history, drivers)) {
      const row = el('rr-history-row', this.rows);
      row.classList.toggle('rr-blank', best.every((b) => b === null));
      const who = el('rr-history-who', row);
      el('rr-holder-face', who).innerHTML = portrait(driver.id, true);
      el('', who, driver.name.toUpperCase());
      for (const place of best) {
        const cell = el('rr-history-place', row);
        if (place === 1) el('rr-mark', cell).dataset.mark = 'win';
        cell.append(place === null ? '–' : ordinal(place).toUpperCase());
      }
    }
    this.root.hidden = false;
  }

  close(): void {
    this.root.hidden = true;
  }
}
