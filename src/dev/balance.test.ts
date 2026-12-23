import { describe, expect, it } from 'vitest';
import type { VariantId } from '../track/types';
import { ROSTER } from '../race/roster';
import { DRIVERS, leadsAt, runJob, STOPS } from './balance';

describe('the rivals\' lead at each stop', () => {
  it('is for every car there is, but on the road they were balanced on only for those who came later', () => {
    for (const { venue, variant } of STOPS) {
      const cars = Object.keys(leadsAt(venue, variant)).sort();
      const home = venue === 'neon-boardwalk' && variant === 'standard';
      const all = home ? ROSTER.filter((d) => d.band === 'zingers').map((d) => d.spec.id) : DRIVERS.map((d) => d.car);
      expect(cars, `${venue} ${variant}`).toEqual(all.sort());
    }
  });
});

/** The two that used to win every time. `pnpm balance --seeds 100` has all the cars everywhere. */
describe('no car runs away from the rivals', () => {
  it.each<[string, string, VariantId]>([['azure', 'backlot-boulevard', 'standard'], ['kit', 'galleria-loop', 'extended']])('%s at %s, %s', (driver, venue, variant) => {
    const races = Array.from({ length: 10 }, (_, seed) => runJob({ venue, variant, profile: 'clean', driver, seed }));
    expect(races.filter((r) => r.position === 1).length).toBeLessThan(races.length);
    expect(races.reduce((sum, r) => sum + r.margin, 0) / races.length).toBeLessThan(1);
    for (const r of races) expect(r.position).toBeLessThanOrEqual(5);
  }, 120_000);
});
