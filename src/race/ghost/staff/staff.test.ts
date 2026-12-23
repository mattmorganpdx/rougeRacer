import { describe, expect, it } from 'vitest';
import { holds, trailAgrees } from '../../../core/ghost-runner';
import { driverOf, PLACES, runStaff, STAFF } from '../../../dev/staff-run';
import { venueTrack } from '../../../track/tracks';
import { trackId } from '../../../track/variants';
import { layoutOf } from '../../records';
import { ROSTER } from '../../roster';
import { fromCode, SIM_VERSION } from '../ghost';

/**
 * These are races driven when `SIM_VERSION` was last raised, and have to be the same races now. If they are not, something about how cars drive, or about a
 * track, has changed: every ghost anybody has kept will have to go by its trail. If that is meant, raise `SIM_VERSION` and run `pnpm ghosts`.
 */
describe.each(PLACES)('the staff at $venue, $variant', ({ venue, variant }) => {
  const track = venueTrack(venue, variant);
  const runs = STAFF[venue][trackId(venue, variant)].map((code) => fromCode(code)!);

  it('drive as they did', () => {
    for (const run of runs) {
      expect(run).toMatchObject({ sim: SIM_VERSION, layout: layoutOf(track), finished: true, field: false, helped: false, manual: false });
      expect(holds(run, track, ROSTER)).toBe(true);
      expect(trailAgrees(run, track)).toBe(true);
    }
  });
});

/** `pnpm ghosts --check` does this for every layout, and with many more than six, of which nine in ten beat the first and one in ten the other. */
describe.each(PLACES.filter((p) => p.variant === 'standard'))('the staff at $venue', ({ venue, variant }) => {
  it('are there to be beaten: the first by a good player, the other by a better one', () => {
    const driver = driverOf({ venue, variant });
    const beaten = (against: 0 | 1) => Array.from({ length: 6 }, (_, i) => runStaff({ venue, variant, driver, seed: i * 407, profile: 'clean', against }).behind ?? Infinity).filter((s) => s < 0).length;
    expect(beaten(0)).toBeGreaterThanOrEqual(4);
    expect(beaten(1)).toBeLessThanOrEqual(2);
  }, 60_000);
});
