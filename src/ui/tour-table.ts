import type { DriverDef } from '../race/roster';
import { type StopDef, type StopResult, stopsOf, type TourDifficulty, type TourOutcome, type TourView } from '../race/tour';
import type { VenueDef } from '../track/types';
import { el } from './dom';
import { BANDS } from './field';
import { ordinal, placeName } from './format';

export const DIFFICULTIES: Record<TourDifficulty, string> = { openingAct: 'OPENING ACT', headliner: 'HEADLINER', legend: 'LEGEND' };

/** ENCORE! 2 LEFT */
export const encoreLabel = (tour: TourView | null): string => `ENCORE! ${tour?.state.encores ?? 0} LEFT`;

/** NEON BOARDWALK · NIGHT */
export function stopName({ venue, variant }: StopDef, venues: readonly VenueDef[]): string {
  return placeName(venues.find((v) => v.id === venue) ?? { name: venue }, variant);
}

/** How the player did at a stop: 2ND, or OUT OF TIME. */
export function stopScore({ outcome, order }: StopResult, player: string): string {
  return outcome === 'timeUp' ? 'NO TIME' : ordinal(order.indexOf(player) + 1).toUpperCase();
}

export interface StopRow {
  number: number;
  name: string;
  /** Blank until it has been raced. */
  score: string;
  state: 'done' | 'next' | 'ahead';
  /** There is a bonus stage after it. */
  bonus: boolean;
}

/** The dates of the tour, a list for every leg. */
export function dates({ def, state, next }: TourView, venues: readonly VenueDef[]): { leg: string; stops: StopRow[] }[] {
  let number = 0;
  return def.legs.map(({ name, stops }) => ({
    leg: name.toUpperCase(),
    stops: stops.map((stop) => {
      const result = state.results[number++];
      const here = next?.kind === 'stop' && next.index === number - 1;
      return { number, name: stopName(stop, venues), score: result ? stopScore(result, state.driver) : '', state: result ? 'done' : here ? 'next' : 'ahead', bonus: stop.bonus !== undefined };
    }),
  }));
}

/** What the closing screen says. */
export function verdict({ place, cut }: TourOutcome): string {
  if (cut) return 'SHOW CANCELLED!';
  return place === 1 ? 'TOUR CHAMPION!' : place <= 3 ? 'PODIUM FINISH!' : "THAT'S THE TOUR!";
}

export const stopCount = ({ def }: TourView): number => stopsOf(def).length;

/** Drivers and bands on points. */
export class TourTable {
  private drivers: HTMLElement;
  private bands: HTMLElement;

  constructor(parent: HTMLElement) {
    const root = el('rr-plate rr-tour-table', parent);
    this.drivers = el('rr-tour-drivers', root);
    this.bands = el('rr-tour-bands', root);
  }

  fill({ state, standings, bands, rival }: TourView, roster: readonly DriverDef[]): void {
    this.drivers.replaceChildren();
    for (const { id, band, points, position } of standings) {
      const row = el('rr-tour-row', this.drivers);
      row.dataset.band = band;
      row.classList.toggle('rr-me', id === state.driver);
      row.classList.toggle('rr-rival', id === rival);
      el('rr-tour-pos', row, String(position));
      el('rr-tour-name', row, roster.find((d) => d.id === id)?.name.toUpperCase());
      if (id === rival) el('rr-tour-tag', row, 'RIVAL');
      el('rr-tour-points', row, String(points));
    }
    this.bands.replaceChildren();
    for (const { band, points } of bands) {
      const row = el('rr-tour-row', this.bands);
      row.dataset.band = band;
      el('rr-tour-name', row, BANDS[band]);
      el('rr-tour-points', row, String(points));
    }
  }
}
