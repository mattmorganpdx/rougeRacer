import { describe, expect, it } from 'vitest';
import { createRacers } from '../race/racers';
import { findDriver, rivalsOf } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { bandScale, EASE, PUSH } from './pace';

const GLIM = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

const track = buildTrack(neonBoardwalk);

function scaleAt(ahead: number, station = 0): number {
  const racers = createRacers(track, GLIM, RIVALS.slice(0, 1));
  racers[0].car.progress = 1000;
  racers[1].car.progress = 1000 + ahead;
  return bandScale(racers[1], racers, station);
}

describe('rubber band', () => {
  it('eases off those ahead of their station and pushes on those behind', () => {
    expect(scaleAt(0)).toBe(1);
    expect(scaleAt(60, 60)).toBe(1);
    expect(scaleAt(80)).toBeLessThan(1);
    expect(scaleAt(-80)).toBeGreaterThan(1);
  });

  it('has everyone a little further up the road of a player in a manual', () => {
    const racers = createRacers(track, GLIM, RIVALS.slice(0, 1), true);
    racers[0].car.progress = racers[1].car.progress = 1000;
    expect(bandScale(racers[1], racers, 0)).toBeGreaterThan(1);
    expect(bandScale(racers[1], racers, 0)).toBeLessThan(1.05);
  });

  it('has everyone further up the road of a car that the track says suits it', () => {
    const racers = createRacers(track, GLIM, RIVALS.slice(0, 1));
    racers[0].car.progress = 1000;
    racers[1].car.progress = 1025;
    expect(bandScale(racers[1], racers, 0, { lead: { comet: 25 } })).toBe(1);
    expect(bandScale(racers[1], racers, 0, { lead: { comet: 60 } })).toBeGreaterThan(1);
    expect(bandScale(racers[1], racers, 0, { lead: { minuet: 60 } })).toBe(bandScale(racers[1], racers, 0));
  });

  it('is bounded and never jumps', () => {
    let last = scaleAt(-3000);
    for (let ahead = -3000; ahead <= 3000; ahead += 5) {
      const scale = scaleAt(ahead);
      expect(scale).toBeGreaterThanOrEqual(1 - EASE);
      expect(scale).toBeLessThanOrEqual(1 + PUSH);
      expect(Math.abs(scale - last)).toBeLessThan(0.015);
      last = scale;
    }
  });

  it('leaves a driver with no player to race alone', () => {
    const racers = createRacers(track, GLIM, RIVALS);
    expect(bandScale(racers[0], racers, 100)).toBe(1);
    expect(bandScale(racers[1], racers.slice(1), 100)).toBe(1);
  });
});
