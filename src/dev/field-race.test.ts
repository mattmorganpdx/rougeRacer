import { describe, expect, it } from 'vitest';
import { RIVALS } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { raceField, shuffledGrid } from './field-race';

const track = buildTrack(neonBoardwalk);

describe('a full field on Neon Boardwalk', () => {
  it.each([0, 1, 2])('gets everyone round, grid %i', (seed) => {
    const { racers, result, contacts } = raceField(track, shuffledGrid(RIVALS, seed));
    expect(racers).toHaveLength(9);
    for (const r of racers) expect(r.stuck, r.id).toBeLessThan(5);
    for (const r of racers.slice(1)) {
      expect(r.laps, r.id).toHaveLength(3);
      for (const lap of r.laps) expect(lap, r.id).toBeLessThan(80);
    }
    expect(result.standings.map((s) => s.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(contacts.length).toBeGreaterThan(0);
  });

  it('runs the same way every time', () => {
    expect(raceField(track, RIVALS)).toEqual(raceField(track, RIVALS));
  });
});
