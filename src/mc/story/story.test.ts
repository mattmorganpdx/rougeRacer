import { describe, expect, it } from 'vitest';
import { GLAMOUR_PRIX } from '../../race/glamour-prix';
import { ROSTER } from '../../race/roster';
import { recordStop, rivalsAt, startTour, type StopResult, stopsOf, type TourView, viewTour } from '../../race/tour';
import { CHAMPIONS, ENDINGS } from './endings';
import { championLine, type Ending, endingFor, endingOf, type Exchange, LEGS, type Performer, storyFor, tauntFor } from './index';
import { TAUNTS } from './taunts';
import type { LegStory } from './types';

/** Without the Zingers, and with. */
const two = ROSTER.filter((d) => d.band !== 'zingers');
const twelve = ROSTER;
const stranger: Performer = { id: 'stranger', name: 'Stranger', band: 'buskers' };
const stops = stopsOf(GLAMOUR_PRIX);
const legs = GLAMOUR_PRIX.legs.map((l) => l.name);
const at = (driver: string, index: number, rival: string | null) => ({
  def: GLAMOUR_PRIX,
  state: { ...startTour(GLAMOUR_PRIX, driver, 'headliner'), results: Array.from({ length: index }, () => ({ outcome: 'finish', order: [driver], fastest: null }) as StopResult) },
  next: { kind: 'stop', index, stop: stops[index] } as const,
  rival,
});
const told = (cast: readonly Performer[], driver: string, index: number, rival: string | null) => storyFor(at(driver, index, rival), cast);
const textOf = (exchanges: readonly Exchange[]) => exchanges.flatMap((e) => e.lines.map((l) => l.text));

describe('what is said before a stop', () => {
  it('is two or three exchanges for every driver, at every stop, whoever the rival is, with the Zingers or without', () => {
    for (const cast of [two, twelve, [...twelve, stranger]]) {
      for (const { id } of cast) {
        for (let i = 0; i < stops.length; i++) {
          for (const rival of i === 0 ? [null] : [...cast.map((d) => d.id).filter((r) => r !== id), 'nobody-we-know']) {
            const exchanges = told(cast, id, i, rival);
            expect(exchanges.length, `${id} v ${rival} before stop ${i + 1}`).toBeGreaterThanOrEqual(2);
            expect(exchanges.length, `${id} v ${rival} before stop ${i + 1}`).toBeLessThanOrEqual(3);
            for (const { lines } of exchanges) expect(lines.length).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });

  it('has a story of its own for the band of everybody there is, and lines of their own for whoever can be the rival', () => {
    expect(LEGS.map((l) => l.stops.length)).toEqual(GLAMOUR_PRIX.legs.map((l) => l.stops.length));
    for (const { id, band } of twelve) {
      LEGS.forEach((leg, l) => {
        for (const stop of leg.stops) expect(stop[band], `${band} in ${legs[l]}`).toBeDefined();
        const races = GLAMOUR_PRIX.legs[l].stops.some((stop) => twelve.some((d) => d.id !== id && rivalsAt(stop, d.id, twelve).some((r) => r.id === id)));
        if (races) expect(leg.rivals[id], `${id} in ${legs[l]}`).toHaveLength(2);
      });
      expect(TAUNTS[id], id).toBeDefined();
      expect(CHAMPIONS[id], id).toBeDefined();
      expect(ENDINGS[band], band).toBeDefined();
    }
  });

  it('depends on whose side the player is on', () => {
    for (let i = 0; i < stops.length; i++) {
      const versions = ['glim', 'razz', 'ruckus'].map((id) => textOf(told(twelve, id, i, null)).join());
      expect(new Set(versions).size, `stop ${i + 1}`).toBe(3);
    }
  });

  it('only mentions the Zingers when there are any, and has them arrive at the start of the second leg', () => {
    for (const { id } of two) {
      for (let i = 0; i < stops.length; i++) for (const text of textOf(told(two, id, i, null))) expect(text).not.toMatch(/zinger/i);
      const [before, arrival] = [3, 4].map((i) => textOf(told(twelve, id, i, null)).join(' '));
      expect(before).not.toMatch(/zinger/i);
      expect(arrival).toMatch(/zinger/i);
    }
  });

  it('gives the rival the floor before the second and the last stop of each leg, with something else to say each time', () => {
    for (const { id } of two.filter((d) => d.id !== 'glim')) {
      const heard = stops.map((_, i) => told(two, 'glim', i, i === 0 ? null : id).filter((e) => e.lines.some((l) => l.who === 'rival')));
      expect(heard.map((h) => h.length)).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
      expect(new Set(heard.flat()).size).toBe(6);
    }
  });

  it('falls back on something that always holds, for a band, a rival or a leg it does not know', () => {
    const cast = [...two, stranger];
    expect(told(cast, 'stranger', 5, 'nobody-we-know')).toEqual([...LEGS[1].any, LEGS[1].rivals.any[0]]);
    const long = { ...GLAMOUR_PRIX, legs: [...GLAMOUR_PRIX.legs, { ...GLAMOUR_PRIX.legs[0], stops: [...stops, ...stops] }] };
    expect(storyFor({ ...at('glim', 0, 'kit'), def: long, next: { kind: 'stop', index: 30, stop: stops[0] } }, two)).toEqual(LEGS[2].any);
    expect(storyFor({ ...at('glim', 0, null), next: null }, two)).toEqual([]);
  });
});

describe('the rest of the story', () => {
  const results = (order: string[]): StopResult => ({ outcome: 'finish', order, fastest: null });
  const others = two.map((d) => d.id).filter((id) => id !== 'glim' && id !== 'razz');
  const tour = (order: string[]): TourView => ({ ...viewTour(GLAMOUR_PRIX, recordStop(startTour(GLAMOUR_PRIX, 'glim', 'headliner'), results(order)), two), rival: 'razz' });

  it('has the rival taunt from where they are: ahead or behind', () => {
    const [ahead, behind] = [tour(['razz', 'glim', ...others]), tour(['glim', 'razz', ...others])];
    expect(TAUNTS.razz.ahead).toContain(tauntFor(ahead, two));
    expect(TAUNTS.razz.behind).toContain(tauntFor(behind, two));
    expect(TAUNTS.any.ahead).toContain(tauntFor(ahead, two.filter((d) => d.id !== 'razz')));
  });

  it('has the same rival say something else at every stop, all tour long', () => {
    const [last, ...rest] = others;
    // Next to each other, with everybody else further off.
    for (const [side, order] of [['ahead', [...rest, 'razz', 'glim', last]], ['behind', ['glim', 'razz', ...others]]] as const) {
      let state = startTour(GLAMOUR_PRIX, 'glim', 'headliner');
      const said: string[] = [];
      for (let i = 0; i < stops.length - 1; i++) {
        state = recordStop(state, results([...order]));
        if (stops[i].bonus) state = { ...state, bonuses: [...state.bonuses, { stage: stops[i].bonus!, points: 0, encores: 0, grade: 'C' }] };
        const view = viewTour(GLAMOUR_PRIX, state, two);
        expect(view.rival).toBe('razz');
        said.push(tauntFor(view, two));
      }
      expect(new Set(said.slice(0, 8)).size, said.join('\n')).toBe(8);
      expect(TAUNTS.razz[side]).toEqual(said.slice(0, 4));
    }
  });

  it('has an ending for every way a tour can go, for everybody', () => {
    const outcomes = [{ place: 1, cut: false }, { place: 3, cut: false }, { place: 4, cut: false }, { place: 1, cut: true }];
    expect(outcomes.map(endingOf)).toEqual(['won', 'podium', 'alsoRan', 'cut'] satisfies Ending[]);
    for (const driver of [...twelve, stranger]) {
      const headlines = outcomes.map((o) => endingFor(o, driver).headline);
      expect(new Set(headlines).size, driver.id).toBe(4);
      // In the width of a phone.
      for (const headline of headlines) expect(headline.length).toBeLessThanOrEqual(18);
      expect(championLine(driver).length, driver.id).toBeGreaterThan(20);
    }
  });
});

describe('the writing', () => {
  const exchangesOf = (leg: LegStory) => [...leg.stops.flatMap((s) => Object.values(s).flat()), ...leg.any, ...Object.values(leg.rivals).flat()];
  const lines = LEGS.flatMap(exchangesOf).flatMap((e) => e.lines);
  const taunts = Object.values(TAUNTS).flatMap((t) => [...t.ahead, ...t.behind]);
  const elsewhere = [...taunts, ...Object.values(CHAMPIONS), ...Object.values(ENDINGS).flatMap((e) => Object.values(e).flatMap((t) => [t.headline, t.tale]))];

  /** What there is to see at one venue and at none of the others. */
  const LANDMARKS: Record<string, RegExp> = {
    'neon-boardwalk': /\b(boardwalk|pier|beach|sea|seaside|seagulls?|sand|sunset|relay station|dishes|hairpin)\b/i,
    'galleria-loop': /\b(galleria|mall|escalator|fountain|food court|car park|crazy golf|perfume|atrium)\b/i,
    'laser-peak': /\b(laser|peak|snow|snow bowl|ski|skis|mountain|summit|lodge|chair ?lift)\b/i,
    'backlot-boulevard': /\b(backlot|studio|film|lens|dawn|water tank|western|stunt|scenery)\b/i,
  };

  it('names no landmark from another venue, and none at all where it could be anywhere', () => {
    LEGS.forEach((leg, l) => {
      leg.stops.forEach((stop, s) => {
        const { venue } = GLAMOUR_PRIX.legs[l].stops[s];
        expect(LANDMARKS).toHaveProperty(venue);
        for (const text of textOf(Object.values(stop).flat())) {
          for (const [other, seen] of Object.entries(LANDMARKS)) if (other !== venue) expect(text).not.toMatch(seen);
        }
      });
      for (const text of [...textOf([...leg.any, ...Object.values(leg.rivals).flat()]), ...elsewhere]) for (const seen of Object.values(LANDMARKS)) expect(text).not.toMatch(seen);
    });
  });

  it('keeps SYNTHIA serene: no exclamation marks and no contractions', () => {
    for (const { who, text } of lines) if (who === 'synthia') expect(text).not.toMatch(/!|n't\b|'(re|ll|ve|m)\b/);
  });

  it('keeps every line to what its box has room for, and never says one twice', () => {
    for (const { text } of lines) expect(text.length, text).toBeLessThanOrEqual(84);
    for (const taunt of taunts) expect(taunt.length, taunt).toBeLessThanOrEqual(42);
    const all = [...lines.map((l) => l.text), ...elsewhere.filter((t) => t.length > 18)];
    expect(all.filter((t, i) => all.indexOf(t) !== i)).toEqual([]);
  });
});
