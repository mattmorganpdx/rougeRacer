import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { el, Readout, replay } from './dom';
import { cssColor, towerRows } from './field';
import { formatGapShort, ordinal } from './format';
import type { RaceTiming } from './timing';

/** Gap and order refreshes per second. */
const REFRESH_RATE = 4;

interface Row {
  root: HTMLElement;
  position: Readout;
  gap: Readout;
}

/** The running order down the side. CSS cuts it to the player's neighbours on small screens. */
export class Tower {
  private root: HTMLElement;
  private rows = new Map<string, Row>();
  private ticker: Readout;
  private tick = -1;
  private place = 0;

  constructor(bus: EventBus, parent: HTMLElement, { racers }: GameView) {
    this.root = el('rr-tower', parent);
    this.root.hidden = racers.length < 2;
    this.root.style.setProperty('--rows', String(racers.length));
    for (const { id, driver, isPlayer } of racers) {
      const root = el('rr-tower-row', this.root);
      root.classList.toggle('rr-me', isPlayer);
      root.dataset.band = driver.band;
      const position = new Readout('rr-tower-pos', root);
      const chip = el('rr-chip', root);
      chip.style.setProperty('--body', cssColor(driver.colors.body));
      chip.style.setProperty('--accent', cssColor(driver.colors.accent));
      el('rr-tower-name', root, driver.name.toUpperCase());
      this.rows.set(id, { root, position, gap: new Readout('rr-tower-gap', root) });
    }
    this.ticker = new Readout('rr-ticker', this.root);

    const names = new Map(racers.filter((r) => !r.isPlayer).map((r) => [r.id, r.driver.name]));
    bus.on('racerFinish', ({ id, position }) => {
      const name = names.get(id);
      if (!name) return;
      this.ticker.set(`${name} finished ${ordinal(position)}`.toUpperCase());
      replay(this.ticker.el, 'rr-flash');
    });
    bus.on('gridReset', () => this.ticker.el.classList.remove('rr-flash'));
  }

  /**
   * `place` is the one on show. While the player's live position differs it is not settled yet, and the tower waits
   * too, so that the two always agree.
   */
  update({ racers, player, race }: GameView, place: number, timing: RaceTiming): void {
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
