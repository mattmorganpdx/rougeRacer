import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options, StoryOption } from '../core/options';
import { tauntFor } from '../mc/story';
import { legOf } from '../race/tour';
import { CAPS, el, mark, prompt, Readout } from './dom';
import { portrait } from './portraits';
import { TourMap } from './tour-map';
import { DIFFICULTIES, stopCount, stopName, TourTable } from './tour-table';

export interface HubActions {
  race(): void;
  abandon(): void;
  title(): void;
  /** All of the story, only what is new, or none. */
  changeStory(): void;
}

const STORY: Record<StoryOption, string> = { new: 'STORY: NEW', all: 'STORY: ALL', off: 'STORY: OFF' };

/** Milliseconds in which giving up has to be confirmed. */
const SURE = 3000;

/** Between the stops of a tour: a map of it with all the dates, what is next and who to beat there, and how everybody stands. */
export class TourHub {
  private screen: HTMLElement;
  private level: Readout;
  private map: TourMap;
  private leg: Readout;
  private name: Readout;
  private facts: Readout;
  private encores: Readout;
  private rival: HTMLElement;
  private face: HTMLElement;
  private rivalName: Readout;
  private taunt: Readout;
  private table: TourTable;
  private go: Readout;
  private giveUp: Readout;
  private story: Readout;
  private armed: ReturnType<typeof setTimeout> | null = null;
  private shown: GameView['tour'] = null;
  /** Coming back has taken an encore. */
  private charged = false;

  constructor(bus: EventBus, root: HTMLElement, private actions: HubActions, private options: Options) {
    const screen = (this.screen = mark(el('rr-screen rr-hub', root), 'region', 'The tour'));
    screen.hidden = true;
    const head = el('rr-tour-head', screen);
    mark(el('rr-headline', head, 'THE GLAMOUR PRIX'), 'heading');
    this.level = new Readout('rr-tour-year', head);

    const columns = el('rr-hub-columns', screen);
    const bill = el('rr-hub-bill', columns);
    this.map = new TourMap(bill);
    const cards = el('rr-hub-cards', bill);
    const next = el('rr-plate rr-hub-next', cards);
    this.leg = new Readout('rr-label', next);
    this.name = new Readout('rr-hub-venue', next);
    this.facts = new Readout('rr-hub-facts', next);
    this.encores = new Readout('rr-hub-encores', next);
    this.rival = el('rr-plate rr-hub-rival', cards);
    this.face = el('rr-holder-face', this.rival);
    const words = el('rr-hub-rival-words', this.rival);
    el('rr-label', words, 'TO BEAT TONIGHT');
    this.rivalName = new Readout('rr-hub-rival-name', words);
    this.taunt = new Readout('rr-hub-taunt', words);
    this.table = new TourTable(columns);

    const foot = el('rr-venue-foot', screen);
    this.go = prompt(el('rr-prompt-main', foot), CAPS.confirm, '', actions.race);
    const prompts = el('rr-prompts', foot);
    this.giveUp = prompt(prompts, CAPS.retry, '', () => this.abandon());
    prompt(prompts, CAPS.back, 'TITLE', actions.title);
    this.story = prompt(prompts, CAPS.next, '', actions.changeStory);
    this.disarm();
    bus.on('phase', ({ phase }) => {
      this.disarm();
      if (phase !== 'tour') this.charged = false;
    });
    bus.on('encoreUsed', () => (this.charged = true));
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

  /** `behind` something else: out of sight, but kept up to date. */
  update({ phase, tour, venues, roster, track, ready }: GameView, behind: boolean): void {
    this.screen.hidden = !tour?.next || behind;
    if (phase !== 'tour' || tour?.next?.kind !== 'stop') return;
    this.go.set(ready ? 'RACE!' : 'LOADING...');
    this.story.set(STORY[this.options.story]);
    if (tour === this.shown) return;
    this.shown = tour;
    const { def, state, next, rival } = tour;
    this.level.set(DIFFICULTIES[state.difficulty]);
    this.leg.set(`NEXT: STOP ${next.index + 1} OF ${stopCount(tour)} · LEG ${legOf(def, next.index) + 1}`);
    const name = stopName(next.stop, venues);
    this.name.set(name);
    this.name.el.style.fontSize = `${Math.min(1.05, 24 / name.length).toFixed(2)}em`;
    this.facts.set(`${track.def.laps} LAPS · ${(track.length / 1000).toFixed(1)} KM · DIRTY TRICKS ${'!'.repeat(next.stop.tricks) || 'NONE'}`);
    this.encores.set(`ENCORES LEFT: ${state.encores}${this.charged ? ' · LEAVING TOOK ONE' : ''}`);
    this.map.fill(tour, venues);
    this.table.fill(tour, roster);
    this.rival.hidden = rival === null;
    if (rival === null) return;
    const who = roster.find((d) => d.id === rival);
    this.face.innerHTML = portrait(rival, true);
    this.rivalName.set(who?.name.toUpperCase() ?? '');
    this.rival.dataset.band = who?.band;
    this.taunt.set(`“${tauntFor(tour, roster)}”`);
  }
}
