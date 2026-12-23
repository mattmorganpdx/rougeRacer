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

/** `pnpm ghosts --check` does this for every layout, and more than three times. */
describe.each(PLACES.filter((p) => p.variant === 'standard'))('the staff at $venue', ({ venue, variant }) => {
  it('are there to be beaten: the first by a good player, the other by a better one', () => {
    const behind = (against: 0 | 1) => [400, 1100, 1900].map((seed) => runStaff({ venue, variant, driver: driverOf({ venue, variant }), seed, profile: 'clean', against }).behind ?? Infinity).sort((a, b) => a - b)[1];
    expect(behind(0)).toBeLessThan(0);
    expect(behind(0)).toBeGreaterThan(-6);
    expect(behind(1)).toBeGreaterThan(0);
  }, 60_000);
});
