import { describe, expect, it } from 'vitest';
import { venues } from '../track/tracks';
import { variantsOf } from '../track/variants';
import { GLAMOUR_PRIX } from './glamour-prix';
import { FIELD_SIZE, ROSTER } from './roster';
import {
  bandStandings, isOver, legOf, nextUp, pointsAt, raceSeed, recordBonus, recordStop, rivalOf, rivalsAt, standings, startTour, stopResult, stopsOf,
  takeBack, type StopResult, type TourDef, type TourState, useEncore, viewTour,
} from './tour';

const ORDER = ['razz', 'glim', 'azure', 'moxie', 'rev', 'cortina', 'shay', 'squall', 'kit'];
const finish = (order: string[] = ORDER, fastest: string | null = null): StopResult => ({ outcome: 'finish', order, fastest });
const timeUp = (order: string[] = ORDER): StopResult => ({ outcome: 'timeUp', order, fastest: null });
/** ORDER with these two changed round. */
const swap = (a: string, b: string) => ORDER.map((id) => (id === a ? b : id === b ? a : id));

/** Two legs of two stops, with a bonus stage in between. */
const small: TourDef = {
  ...GLAMOUR_PRIX,
  legs: [
    { ...GLAMOUR_PRIX.legs[0], stops: [GLAMOUR_PRIX.legs[0].stops[0], { ...GLAMOUR_PRIX.legs[0].stops[1], bonus: 'video' }] },
    { ...GLAMOUR_PRIX.legs[1], stops: GLAMOUR_PRIX.legs[1].stops.slice(0, 2).map((s) => ({ ...s, bonus: undefined })) },
  ],
};
const start = () => startTour(small, 'glim', 'headliner');
const table = (state: TourState) => standings(small, state, ROSTER);
const pointsOf = (state: TourState) => Object.fromEntries(table(state).map((d) => [d.id, d.points]));

describe('points', () => {
  it('go by finishing position, with one more for the fastest lap', () => {
    expect(ORDER.map((id) => pointsAt(finish(), id, 'glim'))).toEqual([12, 9, 7, 5, 4, 3, 2, 1, 0]);
    expect(pointsAt(finish(ORDER, 'glim'), 'glim', 'glim')).toBe(10);
    expect(pointsAt(finish(ORDER, 'kit'), 'kit', 'glim')).toBe(1);
  });

  it('are none for a player who runs out of time, however far ahead, and none for whoever was not there', () => {
    expect(pointsAt(timeUp(), 'glim', 'glim')).toBe(0);
    expect(pointsAt(timeUp(), 'razz', 'glim')).toBe(12);
    expect(pointsAt(finish(), 'nobody', 'glim')).toBe(0);
  });
});

describe('the result of a stop', () => {
  const race = (outcome: StopResult['outcome'], mine: number | null) =>
    stopResult({ outcome, standings: ORDER.map((id, i) => ({ id, position: i + 1, finishTime: null, gap: null, lapsDown: 0 })) }, [
      { id: 'glim', isPlayer: true, bestLap: mine },
      { id: 'razz', isPlayer: false, bestLap: 61 },
      { id: 'kit', isPlayer: false, bestLap: null },
    ]);

  it('has the order and the fastest lap of the race', () => {
    expect(race('finish', 60)).toEqual({ outcome: 'finish', order: ORDER, fastest: 'glim' });
    expect(race('finish', 62).fastest).toBe('razz');
  });

  it('leaves out the laps of a player who ran out of time', () => {
    expect(race('timeUp', 60).fastest).toBe('razz');
  });
});

describe('the way through a tour', () => {
  it('goes from stop to stop, by way of the bonus stage, to the end', () => {
    let state = start();
    const seen: unknown[] = [];
    while (!isOver(small, state)) {
      const next = nextUp(small, state)!;
      seen.push(next.kind === 'stop' ? next.index : next.stage);
      state = next.kind === 'stop' ? recordStop(state, finish()) : recordBonus(state, { stage: next.stage, points: 2, encores: 1, grade: 'A' });
    }
    expect(seen).toEqual([0, 1, 'video', 2, 3]);
    expect(state.encores).toBe(small.encores + 1);
    expect(state.cut).toBe(false);
  });

  it('never changes a state, only makes another', () => {
    const before = start();
    const copy = structuredClone(before);
    recordStop(before, finish());
    useEncore(before);
    recordBonus(before, { stage: 'video', points: 1, encores: 0, grade: null });
    expect(before).toEqual(copy);
  });

  it('goes on after running out of time while there are encores, taken or not', () => {
    const late = recordStop(start(), timeUp());
    expect(isOver(small, late)).toBe(false);
    expect(nextUp(small, late)).toMatchObject({ index: 1 });
    const again = useEncore(takeBack(late));
    expect(again).toMatchObject({ encores: small.encores - 1, results: [] });
    expect(nextUp(small, again)).toMatchObject({ index: 0 });
  });

  it('ends there and then without one', () => {
    let state = start();
    for (let i = 0; i < small.encores; i++) state = useEncore(state);
    expect(state.encores).toBe(0);
    expect(useEncore(state)).toEqual(state);
    const over = recordStop(state, timeUp());
    expect(over.cut).toBe(true);
    expect(isOver(small, over)).toBe(true);
    expect(viewTour(small, over, ROSTER)).toMatchObject({ next: null, rival: null, outcome: { cut: true } });
    expect(isOver(small, recordStop(state, finish()))).toBe(false);
  });

  it('knows the leg of each stop', () => {
    expect([0, 1, 2, 3].map((i) => legOf(small, i))).toEqual([0, 0, 1, 1]);
  });

  it('has other tricks for every go at every stop', () => {
    const seeds = [start(), useEncore(start()), recordStop(start(), finish()), startTour(small, 'glim', 'headliner', 1)].map(raceSeed);
    expect(new Set(seeds).size).toBe(seeds.length);
  });
});

describe('the standings', () => {
  it('add up the stops, best first', () => {
    const state = recordStop(recordStop(start(), finish()), finish(swap('razz', 'glim'), 'glim'));
    expect(table(state).slice(0, 3)).toEqual([
      { id: 'glim', band: 'lumigrams', points: 22, position: 1 },
      { id: 'razz', band: 'misfires', points: 21, position: 2 },
      { id: 'azure', band: 'lumigrams', points: 14, position: 3 },
    ]);
  });

  it('have everybody from the start, on nothing', () => {
    expect(table(start())).toHaveLength(9);
    expect(table(start()).every((d) => d.points === 0)).toBe(true);
    expect(rivalOf(small, start(), ROSTER)).toBeNull();
  });

  it('put whoever has more of the better places ahead when points are level', () => {
    // 12 + 0 against 9 + 3.
    const first = ['kit', 'rev', 'azure', 'moxie', 'glim', 'cortina', 'shay', 'squall', 'razz'];
    const second = ['azure', 'glim', 'moxie', 'razz', 'shay', 'rev', 'cortina', 'squall', 'kit'];
    const state = recordStop(recordStop(start(), finish(first)), finish(second));
    const points = pointsOf(state);
    expect([points.kit, points.rev]).toEqual([12, 12]);
    const order = table(state).map((d) => d.id);
    expect(order.indexOf('kit')).toBeLessThan(order.indexOf('rev'));
  });

  it('count bonus points for the player only', () => {
    let state = recordStop(recordStop(start(), finish()), finish());
    const before = pointsOf(state);
    state = recordBonus(state, { stage: 'video', points: 3, encores: 0, grade: 'S' });
    expect(pointsOf(state)).toMatchObject({ ...before, glim: before.glim + 3 });
  });

  it('add the members of each band together', () => {
    const drivers = table(recordStop(start(), finish()));
    expect(bandStandings(drivers)).toEqual([
      { band: 'lumigrams', points: 9 + 7 + 4 + 2 + 0, position: 1 },
      { band: 'misfires', points: 12 + 5 + 3 + 1, position: 2 },
    ]);
  });
});

describe('the rival', () => {
  it('is whoever is nearest on points', () => {
    // Glim 9, Azure 7, Razz 12.
    expect(rivalOf(small, recordStop(start(), finish()), ROSTER)).toBe('azure');
  });

  it('is the one ahead of two as near', () => {
    const order = ['razz', 'moxie', 'glim', 'azure', 'rev', 'cortina', 'shay', 'squall', 'kit'];
    const state = recordStop(start(), finish(order));
    expect(pointsOf(state)).toMatchObject({ moxie: 9, glim: 7, azure: 5 });
    expect(rivalOf(small, state, ROSTER)).toBe('moxie');
  });

  it('is somebody who will be there', () => {
    const [first, second] = small.legs[0].stops;
    const without: TourDef = { ...small, legs: [{ ...small.legs[0], stops: [first, { ...second, field: second.field.filter((id) => id !== 'azure') }] }] };
    expect(rivalOf(without, recordStop(startTour(without, 'glim', 'headliner'), finish()), ROSTER)).toBe('razz');
  });
});

describe('the field of a stop', () => {
  const [stop] = GLAMOUR_PRIX.legs[0].stops;
  const guest = { ...ROSTER[0], id: 'guest', grid: 10 };

  it('is the player and eight others, in grid order', () => {
    expect(rivalsAt(stop, 'glim', ROSTER).map((d) => d.id)).toEqual(['razz', 'azure', 'moxie', 'rev', 'cortina', 'shay', 'squall', 'kit']);
  });

  it('makes room for a player it does not list, and leaves out others who are not on it', () => {
    const ids = rivalsAt(stop, 'guest', [...ROSTER, guest]).map((d) => d.id);
    expect(ids).toHaveLength(FIELD_SIZE - 1);
    expect(ids).not.toContain(stop.field.at(-1));
    expect(rivalsAt(stop, 'glim', [...ROSTER, guest]).map((d) => d.id)).not.toContain('guest');
  });

  it('only has those in the standings who have raced or are about to', () => {
    const roster = [...ROSTER, guest];
    const second = { ...stop, field: ['guest', ...stop.field.slice(0, 8)] };
    const def: TourDef = { ...small, legs: [{ ...small.legs[0], stops: [stop, second] }] };
    const before = startTour(def, 'glim', 'headliner');
    expect(standings(def, before, roster).map((d) => d.id)).not.toContain('guest');
    expect(standings(def, recordStop(before, finish()), roster).map((d) => d.id)).toContain('guest');
  });
});

describe('the Glamour Prix', () => {
  const stops = stopsOf(GLAMOUR_PRIX);

  it('stops at places there are, with drivers there are', () => {
    for (const { venue, variant, field } of stops) {
      const at = venues.find((v) => v.id === venue);
      expect(at && variantsOf(at), `${venue} ${variant}`).toContain(variant);
      expect(new Set(field).size).toBe(field.length);
      expect(field.length).toBeGreaterThanOrEqual(FIELD_SIZE);
      for (const id of field) expect(ROSTER.map((d) => d.id)).toContain(id);
    }
  });

  it('has the Zingers from the second leg on, all of them at first, and everybody sitting out in turn', () => {
    const racing = stops.map((stop) => {
      const ids = new Set(stop.field.slice(0, FIELD_SIZE));
      return ROSTER.filter((d) => ids.has(d.id));
    });
    const zingers = racing.map((field) => field.filter((d) => d.band === 'zingers').length);
    expect(zingers.slice(0, 5)).toEqual([0, 0, 0, 0, 3]);
    expect(Math.min(...zingers.slice(5))).toBeGreaterThan(0);
    for (const field of racing) expect(field).toHaveLength(FIELD_SIZE);
    for (const d of ROSTER) {
      const missed = racing.slice(4).filter((field) => !field.includes(d)).length;
      // The title is mostly between these two.
      if (d.id === 'glim' || d.id === 'razz') expect(missed, d.id).toBe(0);
      else expect([2, 3], d.id).toContain(missed);
    }
  });

  it.each(ROSTER.map((d) => d.id))('always has a full grid for %s', (id) => {
    for (const stop of stops) {
      const rivals = rivalsAt(stop, id, ROSTER).map((d) => d.id);
      expect(rivals).toHaveLength(FIELD_SIZE - 1);
      expect(rivals).not.toContain(id);
    }
  });

  it('plays the Zingers their own song where they come in, and nowhere else', () => {
    expect(stops.map((s) => s.song)).toEqual(stops.map((_, i) => (i === 4 ? 'zingers' : undefined)));
  });

  it('is every venue once a leg: standard, then in reverse or at night, then the long way round', () => {
    expect(GLAMOUR_PRIX.legs).toHaveLength(3);
    for (const leg of GLAMOUR_PRIX.legs) expect(leg.stops.map((s) => s.venue).sort()).toEqual(venues.map((v) => v.id).sort());
    const variants = GLAMOUR_PRIX.legs.map((leg) => [...new Set(leg.stops.map((s) => s.variant))].sort());
    expect(variants).toEqual([['standard'], ['night', 'reverse'], ['extended']]);
  });

  it('has a bonus stage between legs, and more tricks from one to the next', () => {
    expect(GLAMOUR_PRIX.legs.map((leg) => leg.stops.map((s) => s.bonus !== undefined))).toEqual([[false, false, false, true], [false, false, false, true], [false, false, false, false]]);
    expect(GLAMOUR_PRIX.legs.map((leg) => new Set(leg.stops.map((s) => s.tricks)))).toEqual([new Set([1]), new Set([2]), new Set([3])]);
  });

  it('gets harder from leg to leg and from one difficulty to the next', () => {
    const { openingAct, headliner, legend } = GLAMOUR_PRIX.difficulties;
    for (const order of [GLAMOUR_PRIX.legs.map((l) => l.rivals), [openingAct, headliner, legend]]) {
      for (const [a, b] of [[order[0], order[1]], [order[1], order[2]]]) {
        for (const key of ['pace', 'aggression', 'station'] as const) expect(b[key]).toBeGreaterThan(a[key]);
      }
    }
  });
});
