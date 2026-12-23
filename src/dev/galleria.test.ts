import { describe, expect, it } from 'vitest';
import { findDriver, rivalsOf } from '../race/roster';
import { venueTrack } from '../track/tracks';
import type { VariantId } from '../track/types';
import { type BotProfile, PROFILES } from './bot';
import { reseeded } from './field-watch';
import { playtest } from './playtest';

const glim = findDriver('glim')!;
const RIVALS = rivalsOf('glim');
const PATIENCE = 90_000;

/** `pnpm playtest --venue galleria-loop --variant <v> --seeds 30`, with and without `--rivals`, has the whole picture. */
describe.each<[VariantId, number]>([['standard', 4], ['reverse', 4], ['extended', 3]])('balance on Galleria Loop, %s', (variant, laps) => {
  const track = venueTrack('galleria-loop', variant);
  const races = (profile: BotProfile, count: number, field = false) =>
    Array.from({ length: count }, (_, i) => playtest(track, glim, { ...profile, seed: i + 1 }, field ? reseeded(RIVALS, i) : []));

  it('a good player finishes in three minutes and a half with time in hand, and quicker for drifting', () => {
    const [grip] = races(PROFILES.grip, 1);
    expect(grip.outcome).toBe('finish');
    for (const r of races(PROFILES.clean, 3)) {
      expect(r.outcome).toBe('finish');
      expect(r.total).toBeGreaterThan(165);
      expect(r.total).toBeLessThan(220);
      expect(Math.min(...r.gates.map((g) => g.spare))).toBeGreaterThan(15);
      expect(r.showtimes).toBeGreaterThanOrEqual(laps);
      expect(r.total).toBeLessThan(grip.total - 5);
    }
  }, PATIENCE);

  it('a sloppy first race usually sees the flag, without much to spare', () => {
    const sloppy = races(PROFILES.sloppy, 8);
    expect(sloppy.filter((r) => r.outcome === 'finish').length).toBeGreaterThanOrEqual(6);
    for (const r of sloppy) if (r.outcome === 'finish') expect(r.gates.at(-1)?.spare).toBeLessThan(30);
  }, PATIENCE);

  it('a good player reaches the podium, a tidy one the middle, and the rivals keep off the walls', () => {
    const clean = races(PROFILES.clean, 3, true);
    const [grip] = races(PROFILES.grip, 1, true);
    for (const r of clean) expect(r.position).toBeLessThanOrEqual(4);
    expect(clean.filter((r) => r.position <= 3).length).toBeGreaterThanOrEqual(2);
    expect(grip.position).toBeGreaterThanOrEqual(3);
    expect(grip.position).toBeLessThanOrEqual(6);
    const rivals = [...clean, grip].flatMap((r) => r.field!.racers.slice(1));
    for (const c of rivals) expect(c.stuck, c.id).toBeLessThan(3);
    for (const c of rivals) expect(c.laps, c.id).toHaveLength(laps);
    expect(rivals.reduce((sum, c) => sum + c.hits.length, 0)).toBeLessThan(rivals.length * laps * 0.4);
  }, PATIENCE);
});
