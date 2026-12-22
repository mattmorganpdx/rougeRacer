import { describe, expect, it } from 'vitest';
import { CAR_HALF_LENGTH, resolveContacts } from '../car/contact';
import { comet } from '../car/specs';
import { buildTrack } from '../track/build';
import { trackDefs } from '../track/tracks';
import { createRacers, GRID_OFFSET, type Racer, rankRacers, standingsOf, updateLaps } from './racers';
import { GLIM, RIVALS, ROSTER } from './roster';

const track = buildTrack(trackDefs[0]);

describe('roster', () => {
  it('has nine different drivers, Glim in the Comet itself', () => {
    expect(new Set(ROSTER.map((d) => d.id)).size).toBe(9);
    expect(ROSTER.filter((d) => d.band === 'misfires')).toHaveLength(4);
    expect(ROSTER[0].spec).toBe(comet);
  });
});

describe('grid', () => {
  it.each(trackDefs.map((def) => [def.id, buildTrack(def)] as const))('fits everyone on the road at %s without touching', (_, t) => {
    const racers = createRacers(t, GLIM, RIVALS);
    for (const { car, spec } of racers) {
      const { width } = t.sampleAt(car.s);
      expect(Math.abs(car.lateral) + spec.halfWidth).toBeLessThan(width / 2);
      expect(car.progress).toBeLessThanOrEqual(-GRID_OFFSET);
      expect(t.project(car.x, car.z, car.s).lateral).toBeCloseTo(car.lateral, 1);
    }
    expect(resolveContacts(racers, t)).toEqual([]);
  });

  it('puts rivals on it in the order given and the player last', () => {
    const racers = createRacers(track, GLIM, RIVALS);
    expect(racers.map((r) => r.id)).toEqual(ROSTER.map((d) => d.id));
    expect(racers.map((r) => r.position)).toEqual([9, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(rankRacers(racers).map((r) => r.id)).toEqual([...RIVALS.map((d) => d.id), 'glim']);
    expect(racers.filter((r) => r.isPlayer)).toEqual([racers[0]]);
  });

  it('leaves room to pull away from the car in front', () => {
    const [, { car: a }, , { car: b }] = createRacers(track, GLIM, RIVALS);
    expect(b.lateral).toBeCloseTo(a.lateral, 1);
    expect(a.progress - b.progress).toBeGreaterThan(2 * CAR_HALF_LENGTH + 2);
  });

  it('puts a lone car in the middle of the front row', () => {
    const [{ car, position }] = createRacers(track, GLIM, []);
    expect(car).toMatchObject({ lateral: 0, progress: -GRID_OFFSET });
    expect(position).toBe(1);
  });
});

/** Racers at the given distances in laps, and finish times. */
function field(...states: [laps: number, finishTime?: number][]): Racer[] {
  const racers = createRacers(track, GLIM, RIVALS.slice(0, states.length - 1));
  states.forEach(([laps, time], i) => {
    racers[i].car.progress = laps * track.length;
    Object.assign(racers[i], { finished: time !== undefined, finishTime: time ?? null });
  });
  return racers;
}

describe('ranking', () => {
  it('puts finishers first by time, then the rest by progress', () => {
    const racers = field([2.9], [3.0, 190], [2.95], [3.4, 180], [1.2]);
    const order = rankRacers(racers).map((r) => racers.indexOf(r));
    expect(order).toEqual([3, 1, 2, 0, 4]);
  });

  it('splits a dead heat by progress', () => {
    const racers = field([3.001, 190], [3.002, 190]);
    expect(rankRacers(racers)[0]).toBe(racers[1]);
  });

  it('counts laps up only, and flags each finisher once', () => {
    const racers = field([0.5], [1.1]);
    expect(updateLaps(racers, track, 60)).toEqual([]);
    expect(racers.map((r) => r.lap)).toEqual([1, 2]);
    racers[1].car.progress = 0.9 * track.length;
    updateLaps(racers, track, 61);
    expect(racers[1].lap).toBe(2);

    racers[0].car.progress = 3.001 * track.length;
    racers[1].car.progress = 3.002 * track.length;
    expect(updateLaps(racers, track, 180)).toEqual([racers[1], racers[0]]);
    expect(racers[0]).toMatchObject({ lap: 3, finished: true, finishTime: 180 });
    expect(updateLaps(racers, track, 181)).toEqual([]);
    expect(racers[0].finishTime).toBe(180);
  });

  it('times every lap of every racer, the first from GO', () => {
    const racers = field([0], [0]);
    for (const [laps, time] of [[1.001, 62], [1.9, 100], [2.002, 121], [3.001, 185]]) {
      racers[1].car.progress = laps * track.length;
      updateLaps(racers, track, time);
    }
    expect(racers[1]).toMatchObject({ lapTimes: [62, 59, 64], bestLap: 59 });
    expect(racers[0]).toMatchObject({ lapTimes: [], bestLap: null });
  });

  it('classifies with gaps between finishers and laps down for the rest', () => {
    // The winner has rolled on past the flag, which must not put anyone else another lap down.
    const racers = field([2.5], [3.9, 180], [3.1, 184], [1.4]);
    rankRacers(racers).forEach((r, i) => (r.position = i + 1));
    expect(standingsOf(racers, track)).toEqual([
      { id: racers[1].id, position: 1, finishTime: 180, gap: 0, lapsDown: 0 },
      { id: racers[2].id, position: 2, finishTime: 184, gap: 4, lapsDown: 0 },
      { id: 'glim', position: 3, finishTime: null, gap: null, lapsDown: 0 },
      { id: racers[3].id, position: 4, finishTime: null, gap: null, lapsDown: 1 },
    ]);
  });
});
