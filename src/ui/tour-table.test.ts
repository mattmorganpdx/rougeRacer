import { describe, expect, it } from 'vitest';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import { ROSTER } from '../race/roster';
import { recordStop, startTour, type StopResult, viewTour } from '../race/tour';
import { venues } from '../track/tracks';
import { titleMenu } from './title';
import { gainText } from './tour-gain';
import { dates, verdict } from './tour-table';

const ORDER = ['razz', 'glim', ...ROSTER.map((d) => d.id).filter((id) => id !== 'razz' && id !== 'glim')];
const stop = (outcome: StopResult['outcome']): StopResult => ({ outcome, order: ORDER, fastest: null });

describe('the tour hub', () => {
  it('lists every date by leg, with how it went, which is next and where the bonus stages are', () => {
    const state = [stop('finish'), stop('timeUp')].reduce(recordStop, startTour(GLAMOUR_PRIX, 'glim', 'headliner'));
    const legs = dates(viewTour(GLAMOUR_PRIX, state, ROSTER), venues);
    expect(legs.map((l) => l.stops.length)).toEqual([4, 4, 4]);
    const all = legs.flatMap((l) => l.stops);
    expect(all.map((s) => s.number)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(all.slice(0, 4).map((s) => [s.name, s.score, s.state])).toEqual([
      ['NEON BOARDWALK', '2ND', 'done'],
      ['GALLERIA LOOP', 'NO TIME', 'done'],
      ['LASER PEAK', '', 'next'],
      ['BACKLOT BOULEVARD', '', 'ahead'],
    ]);
    expect(all.flatMap((s) => (s.bonus ? [s.number] : []))).toEqual([4, 8]);
  });
});

describe('what a stop was worth', () => {
  it('says how far it moved the player, once there is somewhere to have moved from', () => {
    expect(gainText({ points: 9, standingsBefore: 4, standingsAfter: 2 }, 3)).toEqual({ points: '+9 POINTS', place: '2ND ON TOUR, UP FROM 4TH' });
    expect(gainText({ points: 1, standingsBefore: 2, standingsAfter: 3 }, 3)).toEqual({ points: '+1 POINT', place: '3RD ON TOUR, DOWN FROM 2ND' });
    expect(gainText({ points: 0, standingsBefore: 3, standingsAfter: 3 }, 3)).toEqual({ points: '+0 POINTS', place: '3RD ON TOUR' });
    expect(gainText({ points: 12, standingsBefore: 5, standingsAfter: 1 }, 1).place).toBe('1ST ON TOUR');
  });
});

describe('the closing screen', () => {
  it('has a headline for every ending', () => {
    const ends = [{ place: 1 }, { place: 3 }, { place: 4 }].map((o) => verdict({ ...o, bandPlace: 1, cut: false }));
    expect(new Set([...ends, verdict({ place: 1, bandPlace: 1, cut: true })]).size).toBe(4);
  });
});

describe('the title menu', () => {
  it('starts with the tour under way, if there is one, and otherwise with Free Race', () => {
    expect(titleMenu(false).map((m) => m.action)).toEqual(['freeRace', 'newTour']);
    expect(titleMenu(true).map((m) => m.action)).toEqual(['resume', 'freeRace', 'newTour']);
  });
});
