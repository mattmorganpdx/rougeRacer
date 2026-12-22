import { describe, expect, it } from 'vitest';
import { comet } from '../car/specs';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { PROFILES, type BotProfile } from './bot';
import { playtest } from './playtest';

const track = buildTrack(neonBoardwalk);
const races = (profile: BotProfile, count: number) =>
  Array.from({ length: count }, (_, i) => playtest(track, comet, { ...profile, seed: i + 1 }));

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

  it('a sloppy first race gets past the first lap, then goes to the wire', () => {
    for (const r of races(PROFILES.sloppy, 10)) {
      expect(r.distance).toBeGreaterThan(1.5 / 3);
      if (r.outcome === 'finish') expect(r.gates.at(-1)?.spare).toBeLessThan(10);
    }
  });
});
