import { describe, expect, it } from 'vitest';
import { findDriver, rivalsOf } from '../race/roster';
import { venueTrack } from '../track/tracks';
import { PROFILES, type BotProfile } from './bot';
import { reseeded } from './field-watch';
import { playtest } from './playtest';

const glim = findDriver('glim')!;

/** Guards the balance; `pnpm playtest --venue backlot-boulevard --variant <v> --seeds 30`, with and without `--rivals`, has the whole picture. */
describe.each(['standard', 'reverse', 'extended'] as const)('balance on Backlot Boulevard, %s', (variant) => {
  const track = venueTrack('backlot-boulevard', variant);
  const races = (profile: BotProfile, count: number, field = false) =>
    Array.from({ length: count }, (_, i) => playtest(track, glim, { ...profile, seed: i + 1 }, field ? reseeded(rivalsOf('glim'), i) : []));

  it('a good player finishes with time in hand, and gains by drifting', () => {
    const [grip] = races(PROFILES.grip, 1);
    expect(grip.outcome).toBe('finish');
    for (const r of races(PROFILES.clean, 4)) {
      expect(r.outcome).toBe('finish');
      expect(Math.min(...r.gates.map((g) => g.spare))).toBeGreaterThan(15);
      expect(r.showtimes).toBeGreaterThanOrEqual(3);
      expect(r.total).toBeLessThan(grip.total - 5);
    }
  }, 60_000);

  it('a sloppy first race usually sees the flag, without much to spare', () => {
    const sloppy = races(PROFILES.sloppy, 10);
    expect(sloppy.filter((r) => r.outcome === 'finish').length).toBeGreaterThanOrEqual(8);
    for (const r of sloppy) if (r.outcome === 'finish') expect(r.gates.at(-1)?.spare).toBeLessThan(26);
  }, 60_000);

  it('a good player fights through to the podium, and the rivals keep off the walls', () => {
    const clean = races(PROFILES.clean, 4, true);
    for (const r of clean) expect(r.position).toBeLessThanOrEqual(3);
    const rivals = clean.flatMap((r) => r.field!.racers.slice(1));
    for (const c of rivals) expect(c.stuck, c.id).toBeLessThan(3);
    expect(rivals.reduce((sum, c) => sum + c.hits.length, 0)).toBeLessThan(rivals.length * 3 * 0.4);
  }, 60_000);
});
