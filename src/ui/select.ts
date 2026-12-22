import type { CarRatings } from '../car/ratings';
import type { GameView } from '../core/game';
import type { DriverDef } from '../race/roster';
import { button, CAPS, el, keyCaps, prompt, Readout } from './dom';
import { BANDS, cssColor } from './field';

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

export interface SelectActions {
  select(id: string): void;
  race(): void;
  back(): void;
}

/** Who to race as: everyone in a row per band, and the car of whoever is highlighted. The renderer shows the car itself. */
export class SelectScreen {
  private cards = new Map<string, HTMLElement>();
  private name: Readout;
  private car: Readout;
  private bars: { axis: keyof CarRatings; root: HTMLElement }[];
  private shown: DriverDef | null = null;

  constructor(root: HTMLElement, { roster }: GameView, { select, race, back }: SelectActions) {
    const screen = el('rr-screen rr-select', root);
    el('rr-headline', screen, 'WHO ARE YOU?');
    const rows = el('rr-cast', screen);
    for (const [band, title] of Object.entries(BANDS)) {
      const members = roster.filter((d) => d.band === band);
      if (members.length === 0) continue;
      const row = el('rr-cast-row', rows);
      row.dataset.band = band;
      el('rr-label', row, title);
      for (const { id, name, colors, car } of members) {
        const card = button('rr-cast-card', row, () => select(id));
        card.style.setProperty('--body', cssColor(colors.body));
        card.style.setProperty('--accent', cssColor(colors.accent));
        el('rr-chip', card);
        el('rr-cast-name', card, name.toUpperCase());
        el('rr-cast-car', card, car.name.toUpperCase());
        this.cards.set(id, card);
      }
    }

    const foot = el('rr-select-foot', screen);
    const prompts = el('rr-prompts', foot);
    const choose = el('rr-prompt', prompts);
    keyCaps(choose, CAPS.steer);
    el('rr-prompt-label', choose, 'CHOOSE');
    prompt(prompts, CAPS.confirm, 'RACE', race);
    prompt(prompts, CAPS.back, 'TITLE', back);
    // Narrow enough to stand between the MC cards.
    const plate = el('rr-plate rr-stats', foot);
    this.name = new Readout('rr-stats-name', plate);
    this.car = new Readout('rr-label', plate);
    this.bars = AXES.map(([axis, label]) => {
      const row = el('rr-row rr-stat', plate);
      el('rr-label', row, label);
      const pips = el('rr-pips', row);
      for (let i = 0; i < MAX_RATING; i++) el('rr-pip', pips);
      return { axis, root: pips };
    });
  }

  update({ driver }: GameView): void {
    if (driver === this.shown) return;
    this.shown = driver;
    for (const [id, card] of this.cards) card.classList.toggle('rr-picked', id === driver.id);
    this.name.set(driver.name.toUpperCase());
    this.car.set(driver.car.name.toUpperCase());
    for (const { axis, root } of this.bars) {
      const rating = driver.car.ratings[axis];
      [...root.children].forEach((pip, i) => pip.classList.toggle('rr-lit', i < rating));
    }
  }
}
