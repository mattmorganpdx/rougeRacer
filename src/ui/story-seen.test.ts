import { expect, it } from 'vitest';
import { LEGS } from '../mc/story';
import type { KeyValueStore } from '../race/records';
import { StorySeen } from './story-seen';

const memory = (saved: string | null = null): KeyValueStore => ({ getItem: () => saved, setItem: (_, v) => void (saved = v) });
const results = (n: number) => Array(n).fill({ outcome: 'finish', order: ['glim'], fastest: null });

it('remembers the stop it got to and every scene that was told, across visits and tours', () => {
  const store = memory();
  const seen = new StorySeen(store);
  const [first, second] = LEGS[0].any;
  expect([seen.isAt({ seed: 1, results: [] }), seen.isTold(first)]).toEqual([false, false]);
  seen.moveTo({ seed: 1, results: results(2) });
  seen.tell(first);
  const later = new StorySeen(store);
  expect([later.isAt({ seed: 1, results: results(2) }), later.isAt({ seed: 1, results: results(3) }), later.isAt({ seed: 2, results: results(2) })]).toEqual([true, false, false]);
  expect([later.isTold(first), later.isTold(second)]).toEqual([true, false]);
});

it('tells every scene there is from every other', () => {
  const store = memory();
  const seen = new StorySeen(store);
  for (const leg of LEGS) {
    for (const scene of [...leg.stops.flatMap((s) => Object.values(s).flat()), ...leg.any, ...Object.values(leg.rivals).flat()]) {
      expect(seen.isTold(scene)).toBe(false);
      seen.tell(scene);
    }
  }
});

it('starts afresh on a save that says something else, like that of an earlier version', () => {
  for (const saved of ['3:5', 'null', '7', '{"at":4,"told":"all"}', '{"told":[1,null]}']) expect(new StorySeen(memory(saved)).isTold(LEGS[0].any[0])).toBe(false);
  const blocked = () => {
    throw new Error('blocked');
  };
  const seen = new StorySeen({ getItem: blocked, setItem: blocked });
  seen.tell(LEGS[0].any[0]);
  expect(seen.isTold(LEGS[0].any[0])).toBe(true);
});
