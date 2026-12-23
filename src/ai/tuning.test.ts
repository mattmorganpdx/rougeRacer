import { expect, it } from 'vitest';
import { findDriver } from '../race/roster';
import { tuned } from './tuning';

const { ai } = findDriver('razz')!;

it('adds up, within what a profile can be, and leaves the rest of it alone', () => {
  expect(tuned(ai, [])).toEqual(ai);
  const by = { pace: 0.05, aggression: -0.2, station: 10, tail: -30 };
  const twice = tuned(ai, [by, by]);
  expect(twice).toEqual({ ...ai, pace: expect.closeTo(ai.pace + 0.1), aggression: expect.closeTo(0.6), station: ai.station + 20 });
  expect(tuned(ai, [{ pace: 1, aggression: -5, station: 0, tail: 0 }])).toMatchObject({ pace: 1, aggression: 0 });
});

it('puts only those further back who are behind the player anyway', () => {
  const by = { pace: 0, aggression: 0, station: 10, tail: -30 };
  expect(tuned({ ...ai, station: 40 }, [by]).station).toBe(50);
  expect(tuned({ ...ai, station: -40 }, [by]).station).toBe(-60);
});
