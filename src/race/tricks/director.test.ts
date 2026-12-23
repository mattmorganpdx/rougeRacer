import { describe, expect, it } from 'vitest';
import { createCar } from '../../car/physics';
import { EventBus, type GameEvents } from '../../core/events';
import { buildTrack } from '../../track/build';
import { neonBoardwalk } from '../../track/tracks/neon-boardwalk';
import { createRacers, type Racer } from '../racers';
import { findDriver } from '../roster';
import { TrickDirector } from './director';
import { TRICKS } from './index';
import { gapAlong } from './road';
import { MIN_WARNING, type TrickDef, type TrickLevel } from './types';

const track = buildTrack(neonBoardwalk);
const DT = 1 / 60;
const SPEED = 45;

/** Puts a car on the road at this many metres of progress and this far to the right. */
function put({ car }: Racer, progress: number, lateral: number, speed = SPEED): void {
  Object.assign(car, createCar(track, progress, lateral));
  Object.assign(car, { progress, speed, vx: Math.sin(car.heading) * speed, vz: Math.cos(car.heading) * speed });
}

/**
 * Glim 35 m behind Razz, Moxie far up the road and Kit far behind, all at one speed on rails. `dodge` moves Glim over as soon as
 * something is on the road.
 */
function race({ seed = 1, level = 3, dodge = false, seconds = 60, tricks = TRICKS as Record<string, TrickDef> }: { seed?: number; level?: TrickLevel; dodge?: boolean; seconds?: number; tricks?: Record<string, TrickDef> } = {}) {
  const racers = createRacers(track, findDriver('glim')!, ['razz', 'moxie', 'kit'].map((id) => findDriver(id)!));
  const bus = new EventBus();
  const log: ({ t: number; type: 'trick' } & GameEvents['trick'] | { t: number; type: 'trickResult' } & GameEvents['trickResult'])[] = [];
  let t = 0;
  bus.on('trick', (e) => log.push({ t, type: 'trick', ...e }));
  bus.on('trickResult', (e) => log.push({ t, type: 'trickResult', ...e }));
  const director = new TrickDirector({ tricks, track, racers, level, seed, bus });
  const slowed = new Set<string>();
  const at = [0, 35, 300, -400];
  for (let i = 0; i < seconds / DT; i++, t += DT) {
    racers.forEach((r, k) => put(r, at[k] + t * SPEED, k === 0 && dodge && director.hazards.length > 0 ? 6 : 0));
    director.update(DT);
    for (const r of racers) if (Math.hypot(r.car.vx, r.car.vz) < SPEED - 1) slowed.add(r.id);
  }
  return { log, slowed, director, racers };
}
const phases = (log: ReturnType<typeof race>['log']) => log.flatMap((e) => (e.type === 'trick' ? [e] : []));
const results = (log: ReturnType<typeof race>['log']) => log.flatMap((e) => (e.type === 'trickResult' ? [e] : []));

describe('TrickDirector', () => {
  it('warns, strikes and ends, in that order, never with less than the least warning', () => {
    const events = phases(race().log);
    expect(events.length).toBeGreaterThanOrEqual(6);
    for (let i = 0; i + 2 < events.length; i += 3) {
      const [warn, active, end] = events.slice(i, i + 3);
      expect([warn.phase, active.phase, end.phase]).toEqual(['warn', 'active', 'end']);
      expect(active.t - warn.t).toBeGreaterThanOrEqual(MIN_WARNING - 1e-6);
    }
  });

  it('gives the least warning even for a trick that means to give none', () => {
    const rude: TrickDef = { ...TRICKS['cone-spill'], warn: 0 };
    const [warn, active] = phases(race({ tricks: { 'cone-spill': rude } }).log);
    expect(active.t - warn.t).toBeGreaterThanOrEqual(MIN_WARNING - 1e-6);
  });

  it('touches nobody during the warning', () => {
    const wide: TrickDef = { ...TRICKS['cone-spill'], duration: 0.1, size: { halfLength: 200, halfWidth: 20 } };
    const { log } = race({ tricks: { 'cone-spill': wide } });
    const active = log.find((e) => e.type === 'trick' && e.phase === 'active')!;
    expect(results(log).length).toBeGreaterThan(0);
    for (const e of results(log)) expect(e.t).toBeGreaterThan(active.t);
  });

  it('is the same every time with the same seed, and not with another', () => {
    expect(race({ seed: 4 }).log).toEqual(race({ seed: 4 }).log);
    expect(race({ seed: 5 }).log).not.toEqual(race({ seed: 4 }).log);
  });

  it('has more of them the higher the level, and none at 0', () => {
    const counts = ([0, 1, 2, 3] as const).map((level) => phases(race({ level, seconds: 200 }).log).filter((e) => e.phase === 'warn').length);
    expect(counts[0]).toBe(0);
    expect(counts[1]).toBeGreaterThan(0);
    expect(counts[2]).toBeGreaterThan(counts[1]);
    expect(counts[3]).toBeGreaterThan(counts[2]);
  });

  it('leaves out tricks for a higher level', () => {
    expect(race({ level: 2, tricks: { 'cone-spill': { ...TRICKS['cone-spill'], level: 3 } } }).log).toEqual([]);
  });

  it('never has the player do one', () => {
    const mine: TrickDef = { ...TRICKS['cone-spill'], owner: { band: 'lumigrams' } };
    for (const e of phases(race({ tricks: { 'cone-spill': mine } }).log)) expect(e.by).toBe('kit');
    expect(phases(race({ tricks: { 'cone-spill': { ...mine, owner: { driver: 'glim' } } } }).log)).toEqual([]);
  });

  it('ends whatever is going on when the race does', () => {
    const { log, director } = race({ seconds: 25, tricks: { 'cone-spill': { ...TRICKS['cone-spill'], duration: 1000 } } });
    expect(director.hazards.length).toBeGreaterThan(0);
    director.clear();
    expect(director.hazards).toEqual([]);
    expect(phases(log).at(-1)?.phase).toBe('end');
  });
});

describe('the cone spill', () => {
  it('falls off a Misfire in front of the nearest car behind, and slows it once', () => {
    const { log, slowed } = race();
    for (const e of phases(log)) expect(e).toMatchObject({ id: 'cone-spill', by: 'razz', target: 'glim' });
    // One each, but for one that was still on its way when time was called.
    expect(results(log).length).toBeGreaterThanOrEqual(phases(log).filter((e) => e.phase === 'end').length);
    expect(results(log).length).toBeLessThanOrEqual(phases(log).filter((e) => e.phase === 'active').length);
    for (const e of results(log)) expect(e).toMatchObject({ who: 'glim', result: 'hit' });
    expect([...slowed]).toEqual(['glim']);
  });

  it('can be steered round, which counts as a dodge as soon as it is behind', () => {
    const { log, slowed } = race({ dodge: true });
    expect(results(log).length).toBeGreaterThan(0);
    for (const e of results(log)) expect(e).toMatchObject({ who: 'glim', result: 'dodged' });
    const [active] = phases(log).filter((e) => e.phase === 'active');
    expect(results(log)[0].t - active.t).toBeLessThan(2);
    expect(slowed.size).toBe(0);
  });

  it('is not dodged by a car that swings into the end of it', () => {
    let swung = false;
    const racers = createRacers(track, findDriver('glim')!, [findDriver('razz')!]);
    const bus = new EventBus();
    const seen: string[] = [];
    bus.on('trickResult', ({ result }) => seen.push(result));
    const director = new TrickDirector({ tricks: TRICKS, track, racers, level: 3, seed: 1, bus });
    for (let t = 0; t < 40 && seen.length === 0; t += DT) {
      const [hazard] = director.hazards;
      swung = hazard !== undefined && gapAlong(racers[0].car.s, hazard.s, track.length) < 0;
      put(racers[0], t * SPEED, swung ? 0 : 6);
      put(racers[1], 35 + t * SPEED, 0);
      director.update(DT);
    }
    expect(swung).toBe(true);
    expect(seen).toEqual(['hit']);
  });

  it('rides along with the culprit until it falls', () => {
    const { log } = race();
    const [warn, active] = phases(log);
    expect(gapAlong(warn.at, active.at, track.length)).toBeGreaterThan(SPEED);
  });
});

it('measures the gap along the road the short way round', () => {
  expect(gapAlong(10, 30, 100)).toBe(20);
  expect(gapAlong(95, 5, 100)).toBe(10);
  expect(gapAlong(5, 95, 100)).toBe(-10);
});

