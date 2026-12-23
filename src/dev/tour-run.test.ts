import { describe, expect, it } from 'vitest';
import { playTour } from './tour-run';

/** The plumbing. For the balance of whole tours: `pnpm playtest tour`. */
describe('a tour driven by a bot', () => {
  it('goes the same way every time, with tricks in it, and other tricks with another seed', () => {
    const job = { profile: 'clean', driver: 'glim', difficulty: 'headliner', seed: 0, races: 2 } as const;
    const run = playTour(job);
    expect(run.races.map((r) => [r.stop, r.outcome])).toEqual([[0, 'finish'], [1, 'finish']]);
    expect(run.races.every((r) => r.played > 0)).toBe(true);
    expect(run.outcome).toBeNull();
    expect(playTour(job)).toEqual(run);
    expect(playTour({ ...job, seed: 1 }).races[0].keys).not.toEqual(run.races[0].keys);
  }, 60_000);

  it('gets to the end, top three, for a good player', () => {
    const { races, outcome, encoresUsed } = playTour({ profile: 'clean', driver: 'glim', difficulty: 'headliner', seed: 1 });
    expect(races.map((r) => r.stop)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(outcome).toMatchObject({ cut: false });
    expect(outcome!.place).toBeLessThanOrEqual(3);
    expect(encoresUsed).toBe(0);
  }, 120_000);
});
