import type { GameEvents } from '../core/events';
import type { GameView } from '../core/game';
import { el, Readout } from './dom';
import { ordinal } from './format';

/** +13 POINTS · 2ND ON TOUR, UP FROM 4TH */
export function gainText({ points, standingsBefore: before, standingsAfter: after }: GameEvents['stopFinished'], stops: number): { points: string; place: string } {
  const place = `${ordinal(after)} ON TOUR`.toUpperCase();
  const from = stops > 1 && before !== after ? `, ${after < before ? 'UP' : 'DOWN'} FROM ${ordinal(before).toUpperCase()}` : '';
  return { points: `+${points} POINT${points === 1 ? '' : 'S'}`, place: place + from };
}

/** What a stop was worth, under its results. */
export class TourGain {
  readonly root: HTMLElement;
  private points: Readout;
  private place: Readout;
  private lap: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = el('rr-gain', parent);
    this.points = new Readout('rr-gain-points', this.root);
    this.lap = el('rr-gain-lap', this.root, 'FASTEST LAP +1');
    this.place = new Readout('rr-gain-place', this.root);
  }

  fill({ tour, driver }: GameView, stop: GameEvents['stopFinished']): void {
    const results = tour?.state.results ?? [];
    const text = gainText(stop, results.length);
    this.points.set(text.points);
    this.place.set(text.place);
    this.lap.hidden = results.at(-1)?.fastest !== driver.id;
  }
}
