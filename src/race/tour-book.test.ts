import { describe, expect, it } from 'vitest';
import { GLAMOUR_PRIX } from './glamour-prix';
import type { KeyValueStore } from './records';
import { ROSTER } from './roster';
import { getGoing, recordBonus, recordStop, startTour, type StopResult } from './tour';
import { TourBook } from './tour-book';

const KEY = 'rouge-racer:career';
const memory = (saved?: string): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map(saved === undefined ? [] : [[KEY, saved]]);
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const open = (store: KeyValueStore | null) => new TourBook(GLAMOUR_PRIX, ROSTER, store);
const RESULT: StopResult = { outcome: 'finish', order: ROSTER.map((d) => d.id), fastest: 'glim' };

describe('TourBook', () => {
  it('has nothing in it at first, nor on a save from before there were tours', () => {
    const store = memory();
    store.setItem('rouge-racer:tour', '{"neon-boardwalk":["finish","win"]}');
    store.setItem('rouge-racer:driver', 'razz');
    const book = open(store);
    expect(book.current).toBeNull();
    expect(book.history).toEqual([]);
    expect(book.feats).toEqual([]);
  });

  it('brings the tour under way back exactly as it was', () => {
    const store = memory();
    const book = open(store);
    let state = book.begin('kit', 'legend');
    for (let i = 0; i < 3; i++) state = recordStop(state, RESULT);
    state = recordStop(state, { ...RESULT, outcome: 'timeUp', fastest: null });
    state = recordBonus(state, { stage: 'video-1', points: 2, encores: 1, grade: 'S' });
    book.save(state);
    expect(open(store).current).toEqual(state);
    book.save(getGoing(state));
    expect(open(store).current).toEqual({ ...state, underway: true });
  });

  it('takes a save from before it was noted what is under way', () => {
    const { underway, ...old } = recordStop(startTour(GLAMOUR_PRIX, 'kit', 'legend', 3), RESULT);
    expect(underway).toBe(false);
    expect(open(memory(JSON.stringify({ current: old, history: [], begun: 4 }))).current).toEqual({ ...old, underway: false });
  });

  it('keeps what a finished tour came to, and forgets one that is cut short or given up', () => {
    const store = memory();
    const book = open(store);
    book.begin('kit', 'openingAct');
    book.close({ driver: 'kit', difficulty: 'openingAct', place: 4 });
    expect(book.current).toBeNull();
    expect(book.feats).toEqual(['tourFinish']);
    book.begin('glim', 'headliner');
    book.close(null);
    book.begin('glim', 'headliner');
    book.close({ driver: 'glim', difficulty: 'headliner', place: 1 });
    const after = open(store);
    expect(after.history.map((r) => [r.driver, r.place])).toEqual([['kit', 4], ['glim', 1]]);
    expect(after.feats).toEqual(['tourFinish', 'tourWin']);
  });

  it('gives every tour a seed of its own, across visits', () => {
    const store = memory();
    const seeds = [0, 1, 2].map(() => open(store).begin('glim', 'headliner').seed);
    expect(new Set(seeds).size).toBe(3);
  });

  const good = startTour(GLAMOUR_PRIX, 'glim', 'headliner');
  it.each<[string, unknown]>([
    ['another tour', { ...good, tour: 'the-other-one' }],
    ['a driver who has left', { ...good, driver: 'somebody-retired' }],
    ['a difficulty there is not', { ...good, difficulty: 'toString' }],
    ['more races than there are', { ...good, results: Array(13).fill(RESULT) }],
    ['a result that is not one', { ...good, results: [{ outcome: 'won' }] }],
    ['a bonus that is not one', { ...good, bonuses: [{ stage: 'video-1', points: -4, encores: 0, grade: null }] }],
    ['a race the driver was not in', { ...good, results: [{ ...RESULT, order: ['kit', 'razz'] }] }],
    ['more bonuses than there have been', { ...good, bonuses: [{ stage: 'video-1', points: 3, encores: 1, grade: 'S' }] }],
    ['encores that are not a number', { ...good, encores: '3' }],
    ['nothing at all', {}],
    ['a list', []],
  ])('drops a tour with %s, and keeps the rest of the save', (_, current) => {
    const history = [{ driver: 'glim', difficulty: 'legend', place: 2 }, { driver: 'glim' }, null];
    const book = open(memory(JSON.stringify({ current, history, begun: 7 })));
    expect(book.current).toBeNull();
    expect(book.history).toEqual([history[0]]);
    expect(book.begin('glim', 'headliner').seed).toBe(7);
  });

  it.each(['nonsense', 'null', '7', '"tour"', '[]', '{"history":{}}'])('starts afresh on a save of %s', (saved) => {
    const book = open(memory(saved));
    expect(book.current).toBeNull();
    expect(book.history).toEqual([]);
  });

  it('works without a store that works', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const book = open({ getItem: blocked, setItem: blocked });
    const state = recordStop(book.begin('glim', 'headliner'), RESULT);
    book.save(state);
    expect(book.current).toBe(state);
    expect(open(null).current).toBeNull();
  });
});
