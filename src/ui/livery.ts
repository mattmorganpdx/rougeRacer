import type { GameView } from '../core/game';
import type { CarColors, DriverDef, Livery, LiveryId } from '../race/roster';
import { type Feat, featFor } from '../race/unlocks';
import { button, CAPS, el, keyCaps, Readout } from './dom';
import { cssColor } from './field';

export const PADLOCK =
  '<svg class="rr-padlock" viewBox="0 0 12 14"><path d="M3 7V4.5a3 3 0 0 1 6 0V7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M1 6.5h10V14H1z" fill="currentColor"/></svg>';

/** What it takes, in up to 13 characters. */
export const FEATS: Record<Feat, string> = { finish: 'FINISH A RACE', win: 'WIN A RACE', tourFinish: 'FINISH A TOUR', tourWin: 'WIN A TOUR' };

/** What it takes to be given a livery. Blank for the one that is there from the start. */
export function howToEarn(livery: LiveryId, { name }: Pick<DriverDef, 'name'>): string {
  const feat = featFor('livery', livery);
  return feat === null ? '' : `${FEATS[feat]} AS ${name.toUpperCase()}`;
}

/** The livery `step` places along from `current`, wrapping round. */
export function nextLivery(liveries: readonly Pick<Livery, 'id'>[], current: LiveryId, step: number): LiveryId {
  const at = liveries.findIndex((l) => l.id === current);
  return liveries[(at + step + liveries.length) % liveries.length].id;
}

/** For the `.rr-swatch` class. Without a third colour the body has its share. */
export function paintSwatch(node: HTMLElement, { body, accent, third = body }: CarColors): void {
  node.style.setProperty('--body', cssColor(body));
  node.style.setProperty('--accent', cssColor(accent));
  node.style.setProperty('--third', cssColor(third));
}

/** The highlighted driver's liveries, under their car's stats. */
export class LiveryPicker {
  private root: HTMLElement;
  private swatches: HTMLElement[];
  private name: Readout;
  /** Whose liveries were last drawn, which was worn and which were unlocked. */
  private shown = '';

  constructor(parent: HTMLElement, { driver }: GameView, choose: (livery: LiveryId) => void) {
    this.root = el('rr-livery', parent);
    const head = el('rr-option', this.root);
    keyCaps(head, CAPS.livery);
    el('rr-label', head, 'LIVERY');
    const rack = el('rr-swatches', head);
    this.swatches = driver.liveries.map(({ id }) => {
      const swatch = button('rr-swatch', rack, () => choose(id));
      swatch.innerHTML = PADLOCK;
      return swatch;
    });
    const line = el('rr-livery-line', this.root);
    line.innerHTML = PADLOCK;
    this.name = new Readout('rr-livery-name', line);
  }

  update(game: GameView): void {
    const { driver, livery } = game;
    const unlocked = driver.liveries.map((l) => game.isUnlocked(l.id));
    const state = [driver.id, livery, ...unlocked].join();
    if (state === this.shown) return;
    this.shown = state;
    driver.liveries.forEach(({ id, name, colors }, i) => {
      paintSwatch(this.swatches[i], colors);
      this.swatches[i].classList.toggle('rr-picked', id === livery);
      this.swatches[i].classList.toggle('rr-locked', !unlocked[i]);
      this.swatches[i].ariaPressed = String(id === livery);
      this.swatches[i].ariaLabel = `Livery: ${name}${unlocked[i] ? '' : ', locked'}`;
      if (id === livery) this.name.set(name.toUpperCase());
    });
    this.root.classList.toggle('rr-locked', !game.isUnlocked(livery));
  }
}

/** Under the car while it is wearing something that is still locked. */
export class LockNotice {
  private root: HTMLElement;
  private terms: Readout;

  constructor(parent: HTMLElement) {
    this.root = el('rr-lock', parent);
    const title = el('rr-lock-title', this.root);
    title.innerHTML = PADLOCK;
    title.append('LOCKED');
    this.terms = new Readout('rr-lock-terms', this.root);
  }

  update(game: GameView): void {
    const { driver, livery } = game;
    // Keeps its place in the layout.
    this.root.classList.toggle('rr-shown', !game.isUnlocked(livery));
    this.terms.set(howToEarn(livery, driver));
  }
}
