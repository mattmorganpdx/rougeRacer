import type { DriverDef } from '../race/roster';
import { type StopDef, type StopResult, stopsOf, type TourDifficulty, type TourView } from '../race/tour';
import type { VenueDef } from '../track/types';
import { el } from './dom';
import { BANDS } from './field';
import { ordinal, placeName } from './format';
import { movesOf } from './tour-moves';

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

export const stopCount = ({ def }: TourView): number => stopsOf(def).length;

/** Drivers and bands on points, with how far the last race moved each driver. */
export class TourTable {
  private drivers: HTMLElement;
  private bands: HTMLElement;

  constructor(parent: HTMLElement) {
    const root = el('rr-plate rr-tour-table', parent);
    this.drivers = el('rr-tour-drivers', root);
    this.bands = el('rr-tour-bands', root);
  }

  fill(tour: TourView, roster: readonly DriverDef[]): void {
    const { state, standings, bands, rival } = tour;
    const moves = movesOf(tour, roster);
    this.drivers.replaceChildren();
    for (const { id, band, points, position } of standings) {
      const row = el('rr-tour-row', this.drivers);
      row.dataset.band = band;
      row.classList.toggle('rr-me', id === state.driver);
      row.classList.toggle('rr-rival', id === rival);
      el('rr-tour-pos', row, String(position));
      const by = moves.get(id);
      const move = el('rr-tour-move', row, by ? String(Math.abs(by)) : by === null ? 'NEW' : '');
      if (by !== undefined) move.dataset.move = by === null ? 'new' : by > 0 ? 'up' : by < 0 ? 'down' : 'same';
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
