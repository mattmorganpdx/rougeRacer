import { describe, expect, it } from 'vitest';
import { findDriver, rivalsOf } from '../race/roster';
import { venueTrack } from '../track/tracks';
import type { VariantId } from '../track/types';
import { PROFILES, type BotProfile } from './bot';
import { reseeded } from './field-watch';
import { playtest } from './playtest';

const glim = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

/** Guards the feel targets: if a handling, track or clock change trips these, `pnpm playtest --venue laser-peak --seeds 30` shows by how much. */
describe.each<[VariantId, number]>([['standard', 79], ['reverse', 79], ['extended', 93]])('balance on Laser Peak, %s', (variant, lap) => {
  const track = venueTrack('laser-peak', variant);
  const races = (profile: BotProfile, count: number, rivals = false) =>
    Array.from({ length: count }, (_, i) => playtest(track, glim, { ...profile, seed: i + 1 }, rivals ? reseeded(RIVALS, i) : []));

  it('a good player finishes with time in hand, and faster for the drifting', () => {
    const [grip] = races(PROFILES.grip, 1);
    for (const r of races(PROFILES.clean, 4)) {
      expect(r.outcome).toBe('finish');
      for (const time of r.laps) expect(Math.abs(time - lap)).toBeLessThan(6);
      expect(Math.min(...r.gates.map((g) => g.spare))).toBeGreaterThan(15);
      expect(r.total).toBeLessThan(grip.total - 5);
      expect(r.showtimes).toBeGreaterThanOrEqual(4);
    }
  }, 30_000);

  it('a sloppy first race usually sees the flag, without much to spare', () => {
    const sloppy = races(PROFILES.sloppy, 10);
    expect(sloppy.filter((r) => r.outcome === 'finish').length).toBeGreaterThanOrEqual(8);
    for (const r of sloppy) if (r.outcome === 'finish') expect(r.gates.at(-1)?.spare).toBeLessThan(25);
  }, 60_000);

  it('a good player fights for the win and a tidy one ends up in the middle, among rivals who keep off the walls', () => {
    const [clean, grip] = [races(PROFILES.clean, 4, true), races(PROFILES.grip, 2, true)];
    for (const r of clean) expect(r.position).toBeLessThanOrEqual(3);
    for (const r of grip) expect(r.position).toBeGreaterThanOrEqual(3);
    for (const r of grip) expect(r.position).toBeLessThanOrEqual(7);
    const rivals = [...clean, ...grip].flatMap((r) => r.field?.racers.slice(1) ?? []);
    for (const c of rivals) expect(c.stuck, c.id).toBeLessThan(3);
    expect(rivals.reduce((sum, c) => sum + c.hits.length, 0)).toBeLessThan(rivals.length * track.def.laps * 0.4);
  }, 60_000);
});
