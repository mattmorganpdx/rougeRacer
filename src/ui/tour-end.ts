import type { EventBus, GameEvents } from '../core/events';
import type { GameView } from '../core/game';
import { TOUR_RUN_UP, unlockMoment } from '../core/unlock-timing';
import { championLine, endingFor } from '../mc/story';
import { creditsFor, CreditsRoll } from './credits';
import { CAPS, el, mark, prompt, Readout } from './dom';
import { BANDS } from './field';
import { ordinal } from './format';
import { paintSwatch } from './livery';
import { portrait } from './portraits';
import { DIFFICULTIES, TourTable } from './tour-table';

const PAGES = ['ending', 'tables', 'credits'] as const;
type Page = (typeof PAGES)[number];
/** On the way on from each page. */
const ONWARD: Record<Page, string> = { ending: 'FINAL STANDINGS', tables: 'ROLL CREDITS', credits: 'TITLE' };

/** Something the end of a tour has unlocked. */
export type Prize = GameEvents['unlock'] | GameEvents['driverUnlocked'];

export interface EndActions {
  title(): void;
  /** Confirm, by mouse. */
  onward(): void;
  /** The credits have started to roll, or are over. */
  rolling(on: boolean): void;
}

/** How the tour ended, in the hub's place once there is no next stop: what became of everybody, the final tables, and the credits. */
export class TourEnd {
  private screen: HTMLElement;
  private face: HTMLElement;
  private headline: Readout;
  private tagline: Readout;
  private tale: Readout;
  private champion: { root: HTMLElement; face: HTMLElement; name: Readout; line: Readout };
  private band: Readout;
  private table: TourTable;
  private prizes: HTMLElement;
  private newcomers: HTMLElement | null = null;
  private credits: CreditsRoll;
  private onward: Readout;
  private leave: Readout;
  private page: Page = 'ending';
  private shown: GameView['tour'] = null;

  /** `won` is what has been unlocked before this was there to show it. */
  constructor(bus: EventBus, root: HTMLElement, private game: GameView, private actions: EndActions, won: readonly Prize[]) {
    const screen = (this.screen = mark(el('rr-screen rr-tour-end', root), 'region', 'The end of the tour'));
    screen.hidden = true;
    const head = el('rr-results-head', screen);
    this.face = el('rr-results-face', head);
    const words = el('rr-results-words', head);
    this.headline = new Readout('rr-headline', words);
    this.tagline = new Readout('rr-tagline', words);

    const ending = el('rr-end-page rr-end-ending', screen);
    this.tale = new Readout('rr-end-tale', ending);
    const champion = el('rr-plate rr-end-champion', ending);
    const championFace = el('rr-holder-face', champion);
    const quote = el('rr-end-quote', champion);
    this.champion = { root: champion, face: championFace, name: new Readout('rr-label', quote), line: new Readout('rr-end-line', quote) };
    this.prizes = el('rr-unlocks', ending);

    const tables = el('rr-end-page rr-end-tables', screen);
    this.table = new TourTable(tables);
    this.band = new Readout('rr-end-band', tables);
    this.credits = new CreditsRoll(el('rr-end-page rr-end-credits', screen));

    const prompts = el('rr-prompts', el('rr-end-foot', screen));
    this.onward = prompt(prompts, CAPS.confirm, '', actions.onward);
    this.leave = prompt(prompts, CAPS.back, 'TITLE', actions.title);

    this.turnTo('ending');
    bus.on('phase', () => this.turnTo('ending'));
    bus.on('tourFinished', () => {
      this.prizes.replaceChildren();
      this.newcomers = null;
    });
    bus.on('unlock', (prize) => this.present(prize));
    bus.on('driverUnlocked', (prize) => this.present(prize));
    for (const prize of won) this.present(prize);
  }

  private present(prize: Prize): void {
    const { roster, phase } = this.game;
    if (phase !== 'tour') return;
    if ('livery' in prize) {
      const earned = roster.find((d) => d.id === prize.driver)?.liveries.find((l) => l.id === prize.livery);
      if (!earned) return;
      const card = this.prize(prize.livery === 'gold' ? 'GOLD RECORD!' : 'NEW LIVERY!', earned.name);
      const swatch = el('rr-swatch', card);
      paintSwatch(swatch, earned.colors);
      card.prepend(swatch);
      return;
    }
    // A band comes all at once, on one card.
    const name = (roster.find((d) => d.id === prize.id)?.name ?? prize.id).toUpperCase();
    if (!this.newcomers) this.newcomers = this.prize('NEW DRIVER!', name);
    else {
      this.newcomers.querySelector('.rr-prize-title')!.textContent = 'NEW DRIVERS!';
      this.newcomers.querySelector('.rr-prize-name')!.append(`, ${name}`);
    }
  }

  private prize(title: string, name: string): HTMLElement {
    const card = el('rr-prize', this.prizes);
    card.style.animationDelay = `${TOUR_RUN_UP + unlockMoment(this.prizes.children.length - 1)}s`;
    const words = el('rr-prize-words', card);
    el('rr-prize-title', words, title);
    el('rr-prize-name', words, name.toUpperCase());
    return card;
  }

  /** On to the next page. Returns whether there was one. */
  next(): boolean {
    const page = PAGES[PAGES.indexOf(this.page) + 1];
    if (page) this.turnTo(page);
    return page !== undefined;
  }

  scroll(step: number): void {
    if (this.page === 'credits') this.credits.scroll(step);
  }

  private turnTo(page: Page): void {
    if (page === 'credits') {
      const { driver, roster, venues, tour } = this.game;
      this.credits.start(creditsFor(driver, roster.filter((d) => this.game.isDriverUnlocked(d.id) || tour?.standings.some((s) => s.id === d.id)), venues));
    }
    if ((page === 'credits') !== (this.page === 'credits')) this.actions.rolling(page === 'credits');
    this.page = page;
    this.screen.dataset.page = page;
    this.onward.set(ONWARD[page]);
    // By then both do the same.
    this.leave.el.parentElement!.hidden = page === 'credits';
  }

  update({ tour, driver, roster }: GameView): void {
    this.screen.hidden = !tour?.outcome;
    if (!tour?.outcome || tour === this.shown) return;
    this.shown = tour;
    const { outcome, standings, state } = tour;
    this.screen.dataset.outcome = outcome.cut ? 'timeUp' : 'finish';
    this.face.innerHTML = portrait(driver.id);
    this.tagline.set(`${driver.name.toUpperCase()}: ${ordinal(outcome.place).toUpperCase()} OF ${standings.length} · ${DIFFICULTIES[state.difficulty]}`);
    this.band.set(`${BANDS[driver.band]}: ${ordinal(outcome.bandPlace).toUpperCase()} OF THE BANDS`);
    this.table.fill(tour, roster);
    const champion = roster.find((d) => d.id === standings[0].id)!;
    // Nobody has won a tour that was called off.
    this.champion.root.hidden = outcome.cut;
    this.champion.face.innerHTML = portrait(champion.id, true);
    this.champion.name.set(`${champion.name.toUpperCase()}, TOUR CHAMPION`);
    const { headline, tale } = endingFor(outcome, driver);
    this.headline.set(headline);
    this.tale.set(tale);
    this.champion.line.set(`“${championLine(champion)}”`);
  }
}
