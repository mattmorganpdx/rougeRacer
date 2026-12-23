import { legOf, stopsOf, type TourView } from '../race/tour';
import type { VariantId, VenueDef } from '../track/types';
import { el } from './dom';
import { stopScore } from './tour-table';
import type { Mark } from './venue-marks';

export interface MapDate {
  /** From 1. */
  number: number;
  variant: VariantId;
  /** Blank until it has been raced. */
  score: string;
  mark: Mark;
  state: 'done' | 'next' | 'ahead';
}

export interface MapPin {
  venue: string;
  name: string;
  /** Everything there is to race there. */
  dates: MapDate[];
}

/** A drive from one pin to another, by index. */
export interface MapRoad {
  from: number;
  to: number;
  state: 'done' | 'now' | 'ahead';
}

export interface MapLeg {
  name: string;
  dates: MapDate[];
  /** What there is after its last stop: a bonus stage still to come, or its grade; null if there is none. */
  bonus: { played: boolean; grade: string | null } | null;
}

/** The tour as a map: where it goes, the drives of the leg under way with the one there from the leg before, and the dates by leg. */
export function mapOf({ def, state, next }: TourView, venues: readonly VenueDef[]): { pins: MapPin[]; roads: MapRoad[]; legs: MapLeg[] } {
  const stops = stopsOf(def);
  const at = next?.kind === 'stop' ? next.index : -1;
  const dates = stops.map(({ variant }, i): MapDate => {
    const result = state.results[i];
    const done = result?.outcome === 'finish';
    return {
      number: i + 1,
      variant,
      score: result ? stopScore(result, state.driver) : '',
      mark: done ? (result.order[0] === state.driver ? 'win' : 'finish') : null,
      state: result ? 'done' : i === at ? 'next' : 'ahead',
    };
  });
  const ids = [...new Set(stops.map((s) => s.venue))];
  const pins = ids.map((venue) => ({
    venue,
    name: (venues.find((v) => v.id === venue)?.name ?? venue).toUpperCase(),
    dates: dates.filter((_, i) => stops[i].venue === venue),
  }));

  let first = 0;
  let bonuses = 0;
  const legs = def.legs.map((leg): MapLeg => {
    const mine = dates.slice(first, (first += leg.stops.length));
    if (!leg.stops.some((s) => s.bonus)) return { name: leg.name.toUpperCase(), dates: mine, bonus: null };
    const played = state.bonuses[bonuses++];
    return { name: leg.name.toUpperCase(), dates: mine, bonus: { played: played !== undefined, grade: played?.grade ?? null } };
  });

  const leg = at < 0 ? def.legs.length - 1 : legOf(def, at);
  const start = def.legs.slice(0, leg).reduce((sum, l) => sum + l.stops.length, 0);
  const roads: MapRoad[] = [];
  for (let i = Math.max(1, start); i < start + def.legs[leg].stops.length; i++) {
    roads.push({ from: ids.indexOf(stops[i - 1].venue), to: ids.indexOf(stops[i].venue), state: i < at || at < 0 ? 'done' : i === at ? 'now' : 'ahead' });
  }
  return { pins, roads, legs };
}

/** Where the pins go, in map units, and on which side their dates are: the venues in the order the tour first gets to them, clockwise from the sea. */
const WIDTH = 360;
const HEIGHT = 124;
const SPOTS = [
  { x: 226, y: 92, side: 'right', row: 'bottom' },
  { x: 134, y: 97, side: 'left', row: 'bottom' },
  { x: 137, y: 31, side: 'left', row: 'top' },
  { x: 223, y: 26, side: 'right', row: 'top' },
] as const;
const spot = (pin: number) => SPOTS[pin % SPOTS.length];

/** Badges for the pins, on a 20×20 grid. */
const BADGES: Readonly<Record<string, readonly [fill: string, points: string][]>> = {
  // A sun going into the sea.
  'neon-boardwalk': [['#ffe14d', '4,11 5,6 10,3 15,6 16,11'], ['#35e6ff', '2,12 6,11 10,12.5 14,11 18,12 18,14 14,13 10,14.5 6,13 2,14'], ['#35e6ff', '4,16 8,15 12,16.5 16,15 16,17 12,18 8,17 4,18']],
  // A bag with handles.
  'galleria-loop': [['#ffe14d', '6,8 7,3 13,3 14,8 12.5,8 11.8,4.6 8.2,4.6 7.5,8'], ['#ff8cc4', '4,7.5 16,7.5 17,17 3,17'], ['#fff', '8,10 12,10 10,14.5']],
  // Two peaks and a beam.
  'laser-peak': [['#8f7cff', '1,16 7.5,5 14,16'], ['#fff', '5.2,9 7.5,5 9.8,9 7.8,8'], ['#5a4bd0', '9,16 14,9 19,16'], ['#ff2e93', '7.5,5 18,1 18,2.4 7.7,6']],
  // A clapperboard.
  'backlot-boulevard': [['#fff', '3,8 17,8 17,17 3,17'], ['#1a0833', '5,10 15,10 15,15 5,15'], ['#ffe14d', '2.6,6.4 16,2.4 16.7,5 3.3,9'], ['#1a0833', '6,5.4 8.4,4.7 7.6,7.6 5.2,8.3']],
};
const STAR = '10,2 12.5,7.2 18,7.7 13.9,11.4 15.2,17 10,14 4.8,17 6.1,11.4 2,7.7 7.5,7.2';

/** Side on, about a centre of its own. */
const VAN: readonly [fill: string, points: string][] = [['#1a0833', '-12,-8 5,-8 12,-1 12,7 -12,7'], ['#ff2e93', '-10.5,-6.5 4.3,-6.5 10.5,-0.4 10.5,4.5 -10.5,4.5'], ['#d9fbff', '1,-5 3.8,-5 8,-0.6 1,-0.6'], ['#ffe14d', '-9,-2 -1,-2 -1,0 -9,0'], ['#1a0833', '-9,3 -6,2 -3,3 -3,7 -6,8.5 -9,7'], ['#1a0833', '3,3 6,2 9,3 9,7 6,8.5 3,7']];

/** A road with a bend in it, further out than the straight line, and the middle of it. */
function bend(from: number, to: number): { path: string; middle: string } {
  const [a, b] = [spot(from), spot(to)];
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const at = (out: number) => `${(mx + dy * out).toFixed(1)} ${(my - dx * out).toFixed(1)}`;
  return { path: `M${a.x} ${a.y}Q${at(0.22)} ${b.x} ${b.y}`, middle: at(0.11) };
}

const polygon = (fill: string, points: string) => `<polygon fill="${fill}" points="${points}"/>`;

/** A poster with a map on it, and the dates by leg along the bottom. */
export class TourMap {
  private root: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = el('rr-tour-map', parent);
  }

  fill(tour: TourView, venues: readonly VenueDef[]): void {
    const { pins, roads, legs } = mapOf(tour, venues);
    const { root } = this;
    root.replaceChildren();
    const sheet = el('rr-map-sheet', root);
    const at = pins.findIndex((p) => p.dates.some((d) => d.state === 'next'));
    const { x, y } = spot(Math.max(0, at));
    const now = roads.find((r) => r.state === 'now');
    sheet.innerHTML = `<svg class="rr-map-land" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true">
      ${roads.map((r) => `<path class="rr-map-road" data-state="${r.state}" d="${bend(r.from, r.to).path}"/>`).join('')}
      ${at < 0 ? '' : `<circle class="rr-map-here" cx="${x}" cy="${y}" r="15"/>`}
      ${pins.map(({ venue }, i) => `<g transform="translate(${spot(i).x - 11} ${spot(i).y - 11}) scale(1.1)"><circle fill="#1a0833" stroke="#fff" stroke-width="1.4" cx="10" cy="10" r="10.6"/>${(BADGES[venue] ?? [['#ffe14d', STAR]]).map(([fill, points]) => polygon(fill, points)).join('')}</g>`).join('')}
      ${now ? `<g transform="translate(${bend(now.from, now.to).middle})"><g class="rr-map-van">${VAN.map(([fill, points]) => polygon(fill, points)).join('')}</g></g>` : ''}
    </svg>`;
    pins.forEach(({ name, dates }, i) => {
      const { side, row } = spot(i);
      const pin = el('rr-pin', sheet);
      Object.assign(pin.dataset, { side, row });
      pin.classList.toggle('rr-here', i === at);
      el('rr-pin-name', pin, name);
      for (const { number, variant, score, state } of dates) {
        const line = el('rr-pin-date', pin);
        line.dataset.state = state;
        el('rr-pin-number', line, String(number));
        el('rr-pin-variant', line, variant.toUpperCase());
        el('rr-pin-score', line, state === 'next' ? 'NEXT' : score);
      }
    });

    const strip = el('rr-legs', root);
    for (const { name, dates, bonus } of legs) {
      const leg = el('rr-leg', strip);
      leg.classList.toggle('rr-here', dates.some((d) => d.state === 'next'));
      el('rr-leg-name', leg, name);
      const row = el('rr-leg-dates', leg);
      for (const { number, mark, state } of dates) {
        const date = el('rr-leg-date', row, String(number));
        date.dataset.state = state;
        if (mark) el('rr-mark', date).dataset.mark = mark;
      }
      if (!bonus) continue;
      const slot = el('rr-leg-bonus', strip);
      slot.classList.toggle('rr-lit', bonus.played);
      el('rr-leg-star', slot, bonus.grade ?? '');
      el('rr-leg-bonus-name', slot, 'VIDEO');
    }
  }
}
