import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { el, Readout, replay } from './dom';
import { cssColor, towerRows } from './field';
import { formatGapShort, ordinal } from './format';
import { garble } from './jam';
import type { RaceTiming } from './timing';

/** Gap and order refreshes per second. */
const REFRESH_RATE = 4;

interface Row {
  root: HTMLElement;
  chip: HTMLElement;
  position: Readout;
  /** Of the driver, and what is on show. */
  label: string;
  name: Readout;
  gap: Readout;
}

/** The running order down the side. CSS cuts it to the player's neighbours on small screens. */
export class Tower {
  private root: HTMLElement;
  private rows = new Map<string, Row>();
  private ticker: Readout;
  private tick = -1;
  private place = 0;
  /** The field the rows were last marked up for. */
  private field: GameView['racers'] | null = null;

  constructor(bus: EventBus, parent: HTMLElement, { racers }: GameView) {
    this.root = el('rr-tower', parent);
    this.root.hidden = racers.length < 2;
    this.root.style.setProperty('--rows', String(racers.length));
    this.setField(racers);
    this.ticker = new Readout('rr-ticker', this.root);

    bus.on('racerFinish', ({ id, position }) => {
      const racer = this.field?.find((r) => r.id === id);
      if (!racer || racer.isPlayer) return;
      this.ticker.set(`${racer.driver.name} finished ${ordinal(position)}`.toUpperCase());
      replay(this.ticker.el, 'rr-flash');
    });
    bus.on('gridReset', () => this.ticker.el.classList.remove('rr-flash'));
  }

  /** A row for each of these and nobody else: on tour, not everybody is at every stop. */
  private setField(racers: GameView['racers']): void {
    for (const [id, { root }] of this.rows) {
      if (racers.some((r) => r.id === id)) continue;
      root.remove();
      this.rows.delete(id);
    }
    for (const { id, driver } of racers) {
      if (this.rows.has(id)) continue;
      const root = el('rr-tower-row', this.root);
      root.dataset.band = driver.band;
      const position = new Readout('rr-tower-pos', root);
      const chip = el('rr-chip', root);
      const label = driver.name.toUpperCase();
      this.rows.set(id, { root, chip, position, label, name: new Readout('rr-tower-name', root, label), gap: new Readout('rr-tower-gap', root) });
    }
  }

  /** Nothing in it is true until `unscramble`. */
  scramble(tick: number): void {
    [...this.rows.values()].forEach(({ position, name, gap }, i) => {
      position.set(garble('0', tick + i));
      name.set(garble('00000', tick * 3 + i));
      gap.set(garble('0.0s', tick * 5 + i));
    });
  }

  unscramble(): void {
    this.tick = -1;
    for (const { name, label } of this.rows.values()) name.set(label);
  }

  /**
   * `place` is the one on show. While the player's live position differs it is not settled yet, and the tower waits
   * too, so that the two always agree.
   */
  update({ racers, player, race }: GameView, place: number, timing: RaceTiming): void {
    if (racers !== this.field) {
      this.field = racers;
      this.tick = -1;
      this.setField(racers);
      this.root.hidden = racers.length < 2;
      this.root.style.setProperty('--rows', String(racers.length));
      for (const { id, isPlayer, driver } of racers) {
        const row = this.rows.get(id);
        if (!row) continue;
        row.root.classList.toggle('rr-me', isPlayer);
        row.chip.style.setProperty('--body', cssColor(driver.colors.body));
        row.chip.style.setProperty('--accent', cssColor(driver.colors.accent));
      }
    }
    if (this.root.hidden || player.position !== place) return;
    const tick = Math.floor(race.elapsed * REFRESH_RATE);
    if (tick === this.tick && place === this.place) return;
    this.tick = tick;
    this.place = place;

    const rows = towerRows(racers, (ahead, behind) => timing.gap(ahead, behind));
    this.root.style.setProperty('--near-rows', String(rows.filter((r) => r.near !== null).length));
    rows.forEach(({ racer, near, gap }, i) => {
      const row = this.rows.get(racer.id);
      if (!row) return;
      row.position.set(String(racer.position));
      row.gap.set(gap === null ? '' : formatGapShort(gap));
      row.root.style.setProperty('--row', String(i));
      row.root.style.setProperty('--near', String(near ?? 0));
      row.root.classList.toggle('rr-near', near !== null);
      row.root.classList.toggle('rr-flagged', racer.finished);
    });
  }
}
