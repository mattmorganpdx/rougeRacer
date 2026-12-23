import type { CarRatings } from '../car/ratings';
import type { GameView } from '../core/game';
import type { DriverDef, LiveryId } from '../race/roster';
import { featFor } from '../race/unlocks';
import { CAST } from './cast';
import { button, CAPS, type Caps, el, keyCaps, mark, prompt, Readout, replay } from './dom';
import { BANDS, cssColor } from './field';
import { FEATS, LiveryPicker, LockNotice, PADLOCK } from './livery';
import { portrait } from './portraits';
import { DIFFICULTIES } from './tour-table';

const MAX_RATING = 5;
const AXES: [axis: keyof CarRatings, label: string][] = [
  ['speed', 'SPEED'],
  ['acceleration', 'ACCEL'],
  ['handling', 'HANDLING'],
  ['drift', 'DRIFT'],
];

/** The driver `step` places along from `current`, wrapping round. */
export function neighbour(roster: readonly Pick<DriverDef, 'id'>[], current: string, step: number): string {
  const at = roster.findIndex((d) => d.id === current);
  return roster[(at + step + roster.length) % roster.length].id;
}

/** Which segments of a stat bar are lit. */
export function pips(rating: number): boolean[] {
  return Array.from({ length: MAX_RATING }, (_, i) => i < rating);
}

/** Lettering size for a name, in em, so that the short ones shout and the long ones fit the same column. */
export function nameSize(name: string): number {
  return Math.min(4.6, 21 / name.length);
}

export interface SelectActions {
  select(id: string): void;
  dress(livery: LiveryId): void;
  next(): void;
  back(): void;
  /** The next difficulty, for a tour. */
  harder(): void;
}

/**
 * A choice about the car, other than whose it is and what it wears, as a row under its stats. There is room for one.
 */
export interface SelectOption {
  label: string;
  caps: Caps;
  /** What to show as the current choice. Asked every frame. */
  value(game: GameView): string;
  /** Clicked. Keys and pad buttons go through `main.ts` like all the others. */
  change(): void;
}

/**
 * Tonight's line-up: the cast along the top, the highlighted driver on the left, their car's numbers on the right and
 * the prompts between the MC cards. The middle is left to the renderer, which shows the car itself.
 */
export class SelectScreen {
  private screen: HTMLElement;
  private event: Readout;
  private go: Readout;
  private difficulty: Readout;
  private cards = new Map<string, HTMLElement>();
  private face: HTMLElement;
  private name: Readout;
  private role: Readout;
  private band: Readout;
  private bio: Readout;
  private car: Readout;
  private bars: { axis: keyof CarRatings; pips: HTMLElement[] }[];
  private options: { option: SelectOption; value: Readout }[];
  private liveries: LiveryPicker;
  private lock: LockNotice;
  private shown: DriverDef['id'] | null = null;

  constructor(root: HTMLElement, game: GameView, { select, dress, next, back, harder }: SelectActions, options: readonly SelectOption[] = []) {
    const { roster } = game;
    const screen = (this.screen = mark(el('rr-screen rr-select', root), 'region', 'Drivers'));
    const bill = el('rr-bill', screen);
    el('rr-live', bill, 'LIVE');
    mark(el('rr-headline', bill, "TONIGHT'S LINE-UP"), 'heading');
    this.event = new Readout('rr-venue', bill);

    const lineup = el('rr-cast', screen);
    const bands = Object.entries(BANDS)
      .map(([band, title]) => ({ band, title, members: roster.filter((d) => d.band === band) }))
      .filter(({ members }) => members.length > 0);
    bands.forEach(({ band, title, members }, i) => {
      if (i > 0) el('rr-versus', lineup, 'VS');
      const row = mark(el('rr-cast-row', lineup), 'group', title.toLowerCase());
      row.dataset.band = band;
      el('rr-cast-band', row, title);
      for (const { id, name, colors } of members) {
        const card = button('rr-cast-card', row, () => select(id));
        card.style.setProperty('--body', cssColor(colors.body));
        card.style.setProperty('--accent', cssColor(colors.accent));
        el('rr-cast-face', card).innerHTML = portrait(id, true);
        el('rr-cast-name', card, name.toUpperCase());
        el('rr-cast-lock', card, FEATS[featFor('driver', id) ?? 'finish']).insertAdjacentHTML('afterbegin', PADLOCK);
        this.cards.set(id, card);
      }
    });

    const stage = el('rr-stage', screen);
    const star = el('rr-star', stage);
    const frame = el('rr-star-frame', star);
    el('rr-star-rays', frame);
    this.face = el('rr-star-face', frame);
    const words = el('rr-star-words', star);
    this.name = new Readout('rr-star-name', words);
    const billing = el('rr-star-billing', words);
    this.role = new Readout('rr-star-role', billing);
    this.band = new Readout('rr-star-band', billing);
    this.bio = new Readout('rr-star-bio', words);

    this.lock = new LockNotice(stage);

    const plate = el('rr-plate rr-stats', stage);
    el('rr-label', plate, 'DRIVES');
    this.car = new Readout('rr-stats-car', plate);
    this.bars = AXES.map(([axis, label]) => {
      const row = el('rr-row rr-stat', plate);
      el('rr-label', row, label);
      const bar = el('rr-pips', row);
      return { axis, pips: pips(0).map(() => el('rr-pip', bar)) };
    });
    const slots = el('rr-options', plate);
    this.options = options.map((option) => {
      const row = button('rr-option', slots, () => option.change());
      keyCaps(row, option.caps);
      el('rr-label', row, option.label);
      return { option, value: new Readout('rr-option-value', row) };
    });
    this.liveries = new LiveryPicker(slots, game, dress);

    const foot = el('rr-select-foot', screen);
    this.go = prompt(el('rr-prompt-main', foot), CAPS.confirm, '', next);
    const prompts = el('rr-prompts', foot);
    this.difficulty = prompt(prompts, CAPS.next, '', harder);
    const choose = el('rr-prompt rr-for-hands', prompts);
    keyCaps(choose, CAPS.steer);
    el('rr-prompt-label', choose, 'CHOOSE');
    prompt(prompts, CAPS.back, 'TITLE', back);
  }

  update(game: GameView): void {
    for (const { option, value } of this.options) value.set(option.value(game));
    this.liveries.update(game);
    this.lock.update(game);
    const onTour = game.mode === 'tour';
    this.event.set(onTour ? 'THE GLAMOUR PRIX' : game.mode === 'timeAttack' ? 'TIME ATTACK' : 'FREE RACE');
    this.go.set(onTour ? 'START THE TOUR' : 'CHOOSE VENUE');
    this.difficulty.el.parentElement!.hidden = !onTour;
    this.difficulty.set(DIFFICULTIES[game.difficulty]);
    // Nobody but a silhouette until they can be picked.
    for (const [id, card] of this.cards) {
      const locked = !game.isDriverUnlocked(id);
      if (card.classList.contains('rr-locked') === locked) continue;
      card.classList.toggle('rr-locked', locked);
      card.ariaDisabled = String(locked);
    }
    const { driver } = game;
    if (driver.id === this.shown) return;
    this.shown = driver.id;
    const name = driver.name.toUpperCase();
    const notes = CAST[driver.id];
    for (const [id, card] of this.cards) card.ariaPressed = String(card.classList.toggle('rr-picked', id === driver.id));
    this.screen.dataset.band = driver.band;
    this.face.innerHTML = portrait(driver.id);
    this.name.set(name);
    // The face of the lettering is laid over an outlined copy of itself, which CSS draws from this.
    this.name.el.dataset.text = name;
    this.name.el.style.setProperty('--size', `${nameSize(name).toFixed(2)}em`);
    this.role.set(notes?.instrument ?? '');
    this.band.set(BANDS[driver.band]);
    this.bio.set(notes ? `“${notes.bio}”` : '');
    this.car.set(driver.car.name.toUpperCase());
    for (const { axis, pips: segments } of this.bars) {
      pips(driver.car.ratings[axis]).forEach((lit, i) => segments[i].classList.toggle('rr-lit', lit));
    }
    replay(this.screen, 'rr-switch');
  }
}
