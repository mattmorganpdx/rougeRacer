import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { legOf } from '../race/tour';
import { CAPS, el, prompt, Readout } from './dom';
import { portrait } from './portraits';
import { dates, DIFFICULTIES, stopCount, stopName, TourTable } from './tour-table';

export interface HubActions {
  race(): void;
  abandon(): void;
  title(): void;
}

/** Milliseconds in which giving up has to be confirmed. */
const SURE = 3000;

/** Between the stops of a tour: what is next, how everybody stands, and what has been. */
export class TourHub {
  private screen: HTMLElement;
  private level: Readout;
  private dates: HTMLElement;
  private leg: Readout;
  private name: Readout;
  private facts: Readout;
  private encores: Readout;
  private rival: HTMLElement;
  private face: HTMLElement;
  private rivalName: Readout;
  private table: TourTable;
  private go: Readout;
  private giveUp: Readout;
  private armed: ReturnType<typeof setTimeout> | null = null;
  private shown: GameView['tour'] = null;

  constructor(bus: EventBus, root: HTMLElement, private actions: HubActions) {
    const screen = (this.screen = el('rr-screen rr-hub', root));
    screen.hidden = true;
    const head = el('rr-tour-head', screen);
    el('rr-headline', head, 'THE GLAMOUR PRIX');
    this.level = new Readout('rr-tour-year', head);

    const columns = el('rr-hub-columns', screen);
    const bill = el('rr-hub-bill', columns);
    const next = el('rr-plate rr-hub-next', bill);
    this.leg = new Readout('rr-label', next);
    this.name = new Readout('rr-hub-venue', next);
    this.facts = new Readout('rr-hub-facts', next);
    this.rival = el('rr-hub-rival', next);
    this.face = el('rr-holder-face', this.rival);
    const words = el('rr-holder-words', this.rival);
    el('rr-label', words, 'RIVAL');
    this.rivalName = new Readout('rr-hub-rival-name', words);
    this.encores = new Readout('rr-hub-encores', next);
    this.dates = el('rr-plate rr-hub-dates', bill);
    this.table = new TourTable(columns);

    const foot = el('rr-venue-foot', screen);
    this.go = prompt(el('rr-prompt-main', foot), CAPS.confirm, '', actions.race);
    const prompts = el('rr-prompts', foot);
    this.giveUp = prompt(prompts, CAPS.retry, '', () => this.abandon());
    prompt(prompts, CAPS.back, 'TITLE', actions.title);
    this.disarm();
    bus.on('phase', () => this.disarm());
  }

  /** Asks first. */
  abandon(): void {
    if (this.armed !== null) return this.actions.abandon();
    this.giveUp.set('SURE?');
    this.armed = setTimeout(() => this.disarm(), SURE);
  }

  private disarm(): void {
    if (this.armed !== null) clearTimeout(this.armed);
    this.armed = null;
    this.giveUp.set('GIVE UP');
  }

  update({ phase, tour, venues, roster, track, ready }: GameView): void {
    this.screen.hidden = !tour?.next;
    if (phase !== 'tour' || tour?.next?.kind !== 'stop') return;
    this.go.set(ready ? 'RACE!' : 'LOADING...');
    if (tour === this.shown) return;
    this.shown = tour;
    const { def, state, next, rival } = tour;
    this.level.set(DIFFICULTIES[state.difficulty]);
    this.leg.set(`LEG ${legOf(def, next.index) + 1} · STOP ${next.index + 1} OF ${stopCount(tour)}`);
    this.name.set(stopName(next.stop, venues));
    this.facts.set(`${track.def.laps} LAPS · ${(track.length / 1000).toFixed(1)} KM · DIRTY TRICKS ${'!'.repeat(next.stop.tricks) || 'NONE'}`);
    this.encores.set(`ENCORES LEFT: ${state.encores}`);
    this.rival.hidden = rival === null;
    if (rival !== null) {
      this.face.innerHTML = portrait(rival, true);
      this.rivalName.set(roster.find((d) => d.id === rival)?.name.toUpperCase() ?? '');
    }
    this.table.fill(tour, roster);
    this.dates.replaceChildren();
    for (const { leg, stops } of dates(tour, venues)) {
      const list = el('rr-hub-leg', this.dates);
      el('rr-label', list, leg);
      for (const { number, name, score, state: when, bonus } of stops) {
        const row = el('rr-hub-stop', list);
        row.dataset.state = when;
        el('rr-hub-number', row, String(number));
        el('rr-hub-name', row, name);
        el('rr-hub-score', row, score);
        if (bonus) el('rr-hub-bonus', list, '+ BONUS STAGE');
      }
    }
  }
}
