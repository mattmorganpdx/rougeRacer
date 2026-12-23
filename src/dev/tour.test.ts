import { describe, expect, it } from 'vitest';
import { findDriver, ROSTER, rivalsOf } from '../race/roster';
import { venues, venueTrack } from '../track/tracks';
import { variantsOf } from '../track/variants';
import { PROFILES } from './bot';
import { raceField } from './field-race';
import { playtest } from './playtest';

const glim = findDriver('glim')!;
const stops = venues.flatMap((venue) => variantsOf(venue).map((variant) => [venue.id, variant] as const));

/** What has to hold everywhere. Each venue's own balance is for its own test, like the one for Neon Boardwalk in `playtest.test.ts`. */
describe.each(stops)('%s, %s', (id, variant) => {
  const track = venueTrack(id, variant);
  const { laps } = track.def;

  it('can be raced by all three bots', () => {
    const [clean, grip, sloppy] = [PROFILES.clean, PROFILES.grip, PROFILES.sloppy].map((profile) => playtest(track, glim, profile));
    for (const r of [clean, grip]) expect(r.outcome, r.profile).toBe('finish');
    expect(clean.total).toBeLessThan(grip.total);
    expect(clean.drifts.length).toBeGreaterThanOrEqual(3 * laps);
    expect(sloppy.laps.length).toBeGreaterThanOrEqual(laps - 1);
  }, 30_000);

  it('gets the whole field round, mostly clear of the walls', () => {
    const { racers } = raceField(track, ROSTER);
    for (const r of racers) expect(r.stuck, r.id).toBeLessThan(3);
    for (const r of racers.slice(1)) expect(r.laps, r.id).toHaveLength(laps);
    expect(racers.reduce((sum, r) => sum + r.hits.length, 0)).toBeLessThan(racers.length * laps * 0.5);
  }, 30_000);

  it('gives a good player somebody to race', () => {
    const { field, position, total } = playtest(track, glim, PROFILES.clean, rivalsOf('glim'));
    expect(position).toBeLessThanOrEqual(4);
    expect(Math.min(...field!.racers.slice(1).map((c) => Math.abs((c.finishTime ?? Infinity) - total)))).toBeLessThan(5);
  }, 30_000);
});
