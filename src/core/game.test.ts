import { describe, expect, it } from 'vitest';
import type { CarInput, CarState } from '../car/types';
import { comet } from '../car/specs';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { EventBus } from './events';
import { Game, GRID_OFFSET } from './game';

const DT = 1 / 60;
const track = buildTrack(neonBoardwalk);
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, showtime: false };
const go: CarInput = { ...idle, throttle: 1 };

/** Covers a lap in 20 s at full throttle and ignores everything else. */
function fakeStep(car: CarState, input: CarInput): void {
  car.speed = input.throttle * (track.length / 20);
  car.progress += car.speed * DT;
}

function setup() {
  const bus = new EventBus();
  const log: string[] = [];
  bus.on('phase', (e) => log.push(`${e.previous}>${e.phase}`));
  bus.on('countdown', (e) => log.push(`count ${e.n}`));
  bus.on('raceStart', () => log.push('raceStart'));
  bus.on('raceFinish', () => log.push('raceFinish'));
  bus.on('timeUp', () => log.push('timeUp'));
  bus.on('showtimeEnd', () => log.push('showtimeEnd'));
  const inputs: CarInput[] = [];
  const game = new Game({
    track,
    spec: comet,
    bus,
    step: (car, input) => {
      inputs.push(input);
      fakeStep(car, input);
    },
  });
  const run = (seconds: number, input = idle) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, input);
  };
  return { game, bus, log, inputs, run };
}

const START = ['title>countdown', 'count 3', 'count 2', 'count 1', 'count 0', 'countdown>racing', 'raceStart'];

describe('Game', () => {
  it('walks title → countdown → racing → results → title', () => {
    const { game, log, run } = setup();
    run(1, go);
    expect(game.phase).toBe('title');
    game.confirm();
    run(3.1, go);
    expect(game.phase).toBe('racing');
    run(61, go);
    expect(game.phase).toBe('results');
    expect(game.lastResult).toMatchObject({ outcome: 'finish', lapRecord: true, totalRecord: true });
    expect(game.lastResult?.lapTimes).toHaveLength(3);
    expect(game.records.bestTotal).toBe(game.lastResult?.totalTime);
    run(1);
    game.confirm();
    expect(game.phase).toBe('title');
    expect(log).toEqual([...START, 'raceFinish', 'racing>results', 'results>title']);
    expect(game.lastResult).not.toBeNull();
  });

  it('holds the car on the grid until GO', () => {
    const { game, inputs, run } = setup();
    game.start();
    expect(game.car.progress).toBe(-GRID_OFFSET);
    expect(game.car.s).toBeCloseTo(track.length - GRID_OFFSET);
    run(2.9, go);
    expect(inputs).toHaveLength(0);
    expect(game.car.progress).toBe(-GRID_OFFSET);
    expect(game.race.elapsed).toBe(0);
  });

  it('exposes the countdown number, with GO for the first second', () => {
    const { game, run } = setup();
    expect(game.countdown).toBeNull();
    game.start();
    expect(game.countdown).toBe(3);
    run(1.5);
    expect(game.countdown).toBe(2);
    run(2);
    expect(game.phase).toBe('racing');
    expect(game.countdown).toBe(0);
    run(1);
    expect(game.countdown).toBeNull();
  });

  it('goes to results as a fail when the clock expires', () => {
    const { game, log, run } = setup();
    game.start();
    run(3.1 + neonBoardwalk.startTime);
    expect(game.phase).toBe('results');
    expect(game.lastResult?.outcome).toBe('timeUp');
    expect(log.slice(-2)).toEqual(['timeUp', 'racing>results']);
  });

  it('ignores driver input outside racing', () => {
    const { game, inputs, run } = setup();
    game.start();
    run(3.1 + neonBoardwalk.startTime);
    inputs.length = 0;
    run(1, { throttle: 1, brake: 1, steer: 1, showtime: true });
    expect(inputs.every((i) => i.throttle === 0 && i.steer === 0 && !i.showtime)).toBe(true);
  });

  it('freezes everything while paused, and resumes where it left off', () => {
    const { game, log, run } = setup();
    game.togglePause();
    expect(game.phase).toBe('title');

    game.start();
    run(1.5);
    game.togglePause();
    run(10, go);
    expect(game.countdown).toBe(2);
    game.togglePause();
    expect(game.phase).toBe('countdown');

    run(5, go);
    const before = structuredClone({ car: game.car, race: game.race });
    game.togglePause();
    run(10, go);
    expect({ car: game.car, race: game.race }).toEqual(before);
    game.togglePause();
    expect(game.phase).toBe('racing');
    expect(log.filter((l) => l.startsWith('count '))).toEqual(['count 3', 'count 2', 'count 1', 'count 0']);
  });

  it('retries from results with a fresh car and race', () => {
    const { game, run } = setup();
    game.start();
    run(3.1 + 61, go);
    const { car, race } = game;
    game.start();
    expect(game.phase).toBe('countdown');
    expect(game.car).not.toBe(car);
    expect(game.race).not.toBe(race);
    expect(game.car.progress).toBe(-GRID_OFFSET);
    expect(game.race).toMatchObject({ lap: 1, elapsed: 0, clock: neonBoardwalk.startTime, finished: false });
    run(3.1 + 61, go);
    expect(game.lastResult).toMatchObject({ outcome: 'finish', totalRecord: false });
  });

  it('can restart or quit from pause, but not mid-race', () => {
    const { game, run } = setup();
    game.start();
    run(4, go);
    game.quit();
    game.start();
    expect(game.phase).toBe('racing');
    game.togglePause();
    game.start();
    expect(game.phase).toBe('countdown');
    game.togglePause();
    game.quit();
    expect(game.phase).toBe('title');
  });

  it('does not let a late Showtime press skip the results', () => {
    const { game, run } = setup();
    game.start();
    run(3.1 + neonBoardwalk.startTime);
    game.confirm();
    expect(game.phase).toBe('results');
    run(1);
    game.confirm();
    expect(game.phase).toBe('title');
  });

  it('takes Retry and Back from the menus, but not from a fumbled Pause', () => {
    const { game, run } = setup();
    game.start();
    run(4, go);
    game.retry();
    game.back();
    expect(game.phase).toBe('racing');
    game.togglePause();
    game.back();
    game.retry();
    expect(game.phase).toBe('paused');
    run(0.4);
    game.retry();
    expect(game.phase).toBe('countdown');
    game.togglePause();
    run(0.4);
    game.back();
    expect(game.phase).toBe('title');
  });

  it('announces each new grid, before the phase it leads to', () => {
    const { game, bus, log, run } = setup();
    bus.on('gridReset', () => log.push('gridReset'));
    game.start();
    expect(log.slice(0, 2)).toEqual(['gridReset', 'title>countdown']);
    run(4, go);
    game.togglePause();
    game.togglePause();
    expect(log.filter((l) => l === 'gridReset')).toHaveLength(1);
  });

  it('ends a drift and Showtime with the race, and announces nothing from the rollout', () => {
    const { game, bus, log, run } = setup();
    bus.on('driftEnd', () => log.push('driftEnd'));
    game.start();
    run(4, go);
    Object.assign(game.car, { drifting: true, driftTime: 1, showtime: 2 });
    game.race.clock = 0;
    run(DT);
    expect(log.slice(-4)).toEqual(['timeUp', 'driftEnd', 'showtimeEnd', 'racing>results']);
    expect(game.car).toMatchObject({ drifting: false, showtime: 0 });
  });

  it('ends Showtime when a boosting car is discarded', () => {
    const { game, log, run } = setup();
    game.start();
    run(4, go);
    game.car.showtime = 2;
    game.togglePause();
    game.quit();
    expect(log.slice(-2)).toEqual(['showtimeEnd', 'paused>title']);
  });
});
