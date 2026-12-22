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

describe('gearboxes on Neon Boardwalk', () => {
  // The grip bot touches no walls, so its times say more about the car than about its luck.
  const [automatic] = races(PROFILES.grip, 1);
  const drive = (profile: BotProfile) => playtest(track, glim, profile, [], 'manual');

  it('an automatic laps as it did before there was a manual', () => {
    // From `pnpm playtest grip`. For a change to the handling that is meant to move them, put in the new ones.
    [66.8, 63.57, 63.55].forEach((lap, i) => expect(automatic.laps[i]).toBeCloseTo(lap, 1));
  });

  it('a well-shifted manual is a little faster', () => {
    const saved = 1 - drive(PROFILES.grip).total / automatic.total;
    expect(saved).toBeGreaterThan(0.005);
    expect(saved).toBeLessThan(0.015);
  });

  it('a first-timer who changes gear late still usually sees the flag, in the cars that need the most care', () => {
    const runs = ['shay', 'cortina', 'razz'].flatMap((id) =>
      Array.from({ length: 4 }, (_, i) => playtest(track, findDriver(id)!, { ...PROFILES.sloppy, seed: i + 1 }, [], 'manual')),
    );
    expect(runs.filter((r) => r.outcome === 'finish').length).toBeGreaterThanOrEqual(9);
  }, 30_000);

  it('one that is never shifted is much slower but still gets home', () => {
    const [clean] = races(PROFILES.clean, 1);
    const never = drive({ ...PROFILES.clean, shiftDelay: null });
    expect(never.outcome).toBe('finish');
    expect(never.total).toBeGreaterThan(clean.total * 1.08);
  });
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
