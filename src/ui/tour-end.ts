import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { CAPS, el, prompt, Readout } from './dom';
import { BANDS } from './field';
import { ordinal } from './format';
import { paintSwatch } from './livery';
import { portrait } from './portraits';
import { DIFFICULTIES, TourTable, verdict } from './tour-table';

/** How the tour ended, in the hub's place once there is no next stop. */
export class TourEnd {
  private screen: HTMLElement;
  private face: HTMLElement;
  private headline: Readout;
  private tagline: Readout;
  private band: Readout;
  private table: TourTable;
  private prizes: HTMLElement;
  private shown: GameView['tour'] = null;

  constructor(bus: EventBus, root: HTMLElement, game: GameView, { title }: { title(): void }) {
    const screen = (this.screen = el('rr-screen rr-tour-end', root));
    screen.hidden = true;
    const head = el('rr-results-head', screen);
    this.face = el('rr-results-face', head);
    const words = el('rr-results-words', head);
    this.headline = new Readout('rr-headline', words);
    this.tagline = new Readout('rr-tagline', words);
    this.table = new TourTable(screen);
    this.band = new Readout('rr-end-band', screen);
    prompt(el('rr-prompts', screen), CAPS.confirm, 'TITLE', title);
    this.prizes = el('rr-unlocks', screen);

    bus.on('tourFinished', () => this.prizes.replaceChildren());
    bus.on('unlock', ({ driver, livery }) => {
      const earned = game.roster.find((d) => d.id === driver)?.liveries.find((l) => l.id === livery);
      if (!earned || game.phase !== 'tour') return;
      const card = this.prize('NEW LIVERY!', earned.name);
      const swatch = el('rr-swatch', card);
      paintSwatch(swatch, earned.colors);
      card.prepend(swatch);
    });
    bus.on('driverUnlocked', ({ id }) => this.prize('NEW DRIVER!', game.roster.find((d) => d.id === id)?.name ?? id));
  }

  private prize(title: string, name: string): HTMLElement {
    const card = el('rr-prize', this.prizes);
    const words = el('rr-prize-words', card);
    el('rr-prize-title', words, title);
    el('rr-prize-name', words, name.toUpperCase());
    return card;
  }

  update({ tour, driver, roster }: GameView): void {
    this.screen.hidden = !tour?.outcome;
    if (!tour?.outcome || tour === this.shown) return;
    this.shown = tour;
    const { outcome, standings, state } = tour;
    this.face.innerHTML = portrait(driver.id);
    this.headline.set(verdict(outcome));
    this.tagline.set(`${driver.name.toUpperCase()}: ${ordinal(outcome.place).toUpperCase()} OF ${standings.length} · ${DIFFICULTIES[state.difficulty]}`);
    this.band.set(`${BANDS[driver.band]}: ${ordinal(outcome.bandPlace).toUpperCase()} OF THE BANDS`);
    this.table.fill(tour, roster);
  }
}
