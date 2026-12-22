import { describe, expect, it } from 'vitest';
import { findDriver, rivalsOf } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { PROFILES, type BotProfile } from './bot';
import { reseeded } from './field-watch';
import { playtest } from './playtest';

const track = buildTrack(neonBoardwalk);
const glim = findDriver('glim')!;
const RIVALS = rivalsOf('glim');
const races = (profile: BotProfile, count: number) =>
  Array.from({ length: count }, (_, i) => playtest(track, glim, { ...profile, seed: i + 1 }));

/** Guards the feel targets: if a handling, track or clock change trips these, `pnpm playtest --seeds 30` shows by how much. */
describe('balance on Neon Boardwalk', () => {
  const clean = races(PROFILES.clean, 5);

  it('a good player laps in about a minute and finishes with time in hand', () => {
    for (const r of clean) {
      expect(r.outcome).toBe('finish');
      for (const lap of r.laps) expect(lap).toBeGreaterThan(54);
      for (const lap of r.laps) expect(lap).toBeLessThan(68);
      expect(Math.min(...r.gates.map((g) => g.spare))).toBeGreaterThan(15);
      expect(r.showtimes).toBeGreaterThanOrEqual(3);
    }
  });

  it('drifting is faster than not', () => {
    const [grip] = races(PROFILES.grip, 1);
    expect(grip.drifts).toHaveLength(0);
    for (const r of clean) expect(r.total).toBeLessThan(grip.total - 5);
  });

  it('a sloppy first race usually sees the flag, without much to spare', () => {
    const sloppy = races(PROFILES.sloppy, 10);
    expect(sloppy.filter((r) => r.outcome === 'finish').length).toBeGreaterThanOrEqual(8);
    for (const r of sloppy) if (r.outcome === 'finish') expect(r.gates.at(-1)?.spare).toBeLessThan(20);
    // Ten full races: over the default 5 s on a busy machine.
  }, 30_000);
});

/** Guards how the rivals race; `pnpm playtest --rivals --seeds 20` has the whole picture. */
describe('the rivals on Neon Boardwalk', () => {
  const field = (profile: BotProfile, count: number) =>
    Array.from({ length: count }, (_, i) => playtest(track, glim, { ...profile, seed: i + 1 }, reseeded(RIVALS, i)));
  const clean = field(PROFILES.clean, 4);
  const grip = field(PROFILES.grip, 2);
  const sloppy = field(PROFILES.sloppy, 4);

  it('a good player fights through to the podium', () => {
    for (const r of clean) expect(r.position).toBeLessThanOrEqual(3);
    // Somebody is there to be beaten, or to do the beating.
    for (const r of clean) expect(Math.min(...(r.field?.racers ?? []).slice(1).map((c) => Math.abs((c.finishTime ?? 0) - r.total)))).toBeLessThan(4);
  });

  it('a tidy player who never drifts ends up in the middle', () => {
    for (const r of grip) expect(r.position).toBeGreaterThanOrEqual(4);
    for (const r of grip) expect(r.position).toBeLessThanOrEqual(6);
  });

  it('a first-timer has somebody to race', () => {
    expect(sloppy.filter((r) => r.position < r.field!.racers.length).length).toBeGreaterThanOrEqual(2);
    for (const r of sloppy) expect(Math.min(...r.field!.racers.slice(1).map((c) => Math.abs((c.finishTime ?? Infinity) - r.total)))).toBeLessThan(5);
  });

  it('nobody gets stuck, and most laps are clean', () => {
    const rivals = [...clean, ...grip, ...sloppy].flatMap((r) => r.field?.racers.slice(1) ?? []);
    for (const c of rivals) expect(c.stuck, c.id).toBeLessThan(3);
    for (const c of rivals) expect(c.laps, c.id).toHaveLength(3);
    expect(rivals.reduce((sum, c) => sum + c.hits.length, 0)).toBeLessThan(rivals.length * 3 * 0.4);
  });
});
