import { describe, expect, it } from 'vitest';
import { holds, trailAgrees } from '../../../core/ghost-runner';
import { driverOf, PLACES, runStaff, STAFF } from '../../../dev/staff-run';
import { venueTrack } from '../../../track/tracks';
import { trackId } from '../../../track/variants';
import { layoutOf } from '../../records';
import { ROSTER } from '../../roster';
import { fromCode, SIM_VERSION } from '../ghost';
import type { Tier } from '.';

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

/** `pnpm ghosts --check` does this for every layout, and with many more than six: of the sloppy bot's races three in four beat the rookie, and of the clean one's nine in ten beat the staff and one in ten the ace. */
describe.each(PLACES.filter((p) => p.variant === 'standard'))('the staff at $venue', ({ venue, variant }) => {
  it('are there to be beaten: the first by somebody new, the next by a good player, the last by a better one', () => {
    const driver = driverOf({ venue, variant });
    const beaten = (against: Tier, profile: 'clean' | 'sloppy') => Array.from({ length: 6 }, (_, i) => runStaff({ venue, variant, driver, seed: i * 407, profile, against }).behind ?? Infinity).filter((s) => s < 0).length;
    expect(beaten('rookie', 'sloppy')).toBeGreaterThanOrEqual(3);
    expect(beaten('staff', 'sloppy')).toBe(0);
    expect(beaten('staff', 'clean')).toBeGreaterThanOrEqual(4);
    expect(beaten('ace', 'clean')).toBeLessThanOrEqual(2);
  }, 60_000);
});
