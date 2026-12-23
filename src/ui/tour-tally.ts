import { type DriverDef, FIELD_SIZE } from '../race/roster';
import type { TourView } from '../race/tour';
import { el, Readout } from './dom';
import { BANDS } from './field';
import { hasMoved, TALLY_END, tallyFrame, tallyOf, type TallyRow } from './tour-moves';

interface Row {
  data: TallyRow;
  root: HTMLElement;
  position: Readout;
  points: Readout;
}

/** The results' second page on tour: the standings before the race turning into those after it. */
export class TourTally {
  readonly root: HTMLElement;
  private rows: Row[] = [];
  private startedAt = 0;
  private done = true;

  constructor(parent: HTMLElement) {
    this.root = el('rr-boards rr-tally', parent);
  }

  start(tour: TourView, roster: readonly DriverDef[], still: boolean): void {
    const { drivers, bands } = tallyOf(tour, roster);
    this.root.classList.toggle('rr-first', !hasMoved(tour));
    this.root.replaceChildren();
    this.rows = [
      ...this.list('DRIVERS', drivers, (row, id) => {
        const driver = roster.find((d) => d.id === id);
        row.dataset.band = driver?.band;
        row.classList.toggle('rr-me', id === tour.state.driver);
        return driver?.name.toUpperCase() ?? id;
      }),
      ...this.list('BANDS', bands, (row, band) => {
        row.dataset.band = band;
        return BANDS[band];
      }),
    ];
    this.startedAt = performance.now();
    this.done = false;
    this.update(still);
  }

  private list<Key extends string>(title: string, data: readonly TallyRow<Key>[], dress: (row: HTMLElement, key: Key) => string): Row[] {
    const plate = el(`rr-plate rr-tally-board rr-tally-${title.toLowerCase()}`, this.root);
    plate.classList.toggle('rr-crowded', data.length > FIELD_SIZE);
    el('rr-label', plate, title);
    const list = el(title === 'BANDS' ? 'rr-tally-list rr-tour-bands' : 'rr-tally-list', plate);
    list.style.setProperty('--rows', String(data.length));
    return data.map((row) => {
      const root = el('rr-tour-row', list);
      const name = dress(root, row.key);
      const position = new Readout('rr-tour-pos', root);
      el('rr-tour-name', root, name);
      const gained = row.to.points - row.from.points;
      el('rr-tally-gain', root, gained > 0 ? `+${gained}` : '');
      const by = row.from.position - row.to.position;
      if (by !== 0) root.dataset.move = by > 0 ? 'up' : 'down';
      return { data: row, root, position, points: new Readout('rr-tour-points', root) };
    });
  }

  /** Call once per rendered frame. `still` goes straight to the end of it. */
  update(still: boolean): void {
    if (this.done) return;
    const t = still ? TALLY_END : (performance.now() - this.startedAt) / 1000;
    this.done = t >= TALLY_END;
    this.root.classList.toggle('rr-done', this.done);
    for (const { data, root, position, points } of this.rows) {
      const frame = tallyFrame(data, t);
      root.style.setProperty('--at', frame.position.toFixed(3));
      position.set(String(Math.round(frame.position)));
      points.set(String(frame.points));
    }
  }
}
