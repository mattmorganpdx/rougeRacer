import { describe, expect, it } from 'vitest';
import type { CarInput, CarState } from '../car/types';
import { GRID_OFFSET } from '../race/racers';
import { type KeyValueStore, RecordBook } from '../race/records';
import { findDriver, rivalsOf, ROSTER } from '../race/roster';
import { buildTrack } from '../track/build';
import { venueTrack } from '../track/tracks';
import { neonBoardwalk, neonBoardwalkVenue } from '../track/tracks/neon-boardwalk';
import type { VenueDef } from '../track/types';
import { EventBus, type GameEvents } from './events';
import { Game, TITLE_CARD } from './game';

const GLIM = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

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
    roster: [GLIM],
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

const START = ['title>select', 'select>venue', 'venue>countdown', 'count 3', 'count 2', 'count 1', 'count 0', 'countdown>racing', 'raceStart'];

describe('Game with rivals', () => {
  /** Rivals sit on the grid unless a test moves them; the player covers a lap in 20 s at full throttle. */
  function setupField() {
    const bus = new EventBus();
    const events: [keyof GameEvents, unknown][] = [];
    for (const type of ['position', 'contact', 'racerFinish', 'lap', 'raceFinish', 'timeUp', 'driftStart'] as const) {
      bus.on(type, (e) => events.push([type, e]));
    }
    const buses: (EventBus | undefined)[] = [];
    const game: Game = new Game({
      roster: [GLIM, ...RIVALS.slice(0, 3)],
      bus,
      step: (car, input, _spec, _track, _dt, b) => {
        buses.push(b);
        if (car === game.car) fakeStep(car, input);
      },
    });
    const run = (seconds: number, input = idle) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, input);
    };
    const start = () => {
      game.start();
      while (game.phase === 'countdown') run(DT);
    };
    const of = <K extends keyof GameEvents>(type: K) => events.filter(([t]) => t === type).map(([, e]) => e as GameEvents[K]);
    return { game, events, buses, run, start, of };
  }

  it('starts the player last, with everyone held until GO', () => {
    const { game, buses, run } = setupField();
    expect(game.racers.map((r) => r.position)).toEqual([4, 1, 2, 3]);
    expect(game.player).toBe(game.racers[0]);
    expect(game.car).toBe(game.player.car);
    game.start();
    run(2.9, go);
    expect(buses).toHaveLength(0);
  });

  it('steps rivals without the bus', () => {
    const { buses, run, start } = setupField();
    start();
    run(DT);
    expect(buses.map((b) => b !== undefined)).toEqual([true, false, false, false]);
  });

  it('announces a pass once it has held, naming the car if there was only one', () => {
    const { game, run, start, of } = setupField();
    start();
    const { car } = game;
    car.progress = game.racers[3].car.progress + 1;
    run(0.1);
    expect(game.player.position).toBe(3);
    expect(of('position')).toEqual([]);
    run(0.3);
    expect(of('position')).toEqual([{ position: 3, previous: 4, total: 4, rival: RIVALS[2].id }]);

    car.progress = 100;
    run(0.4);
    expect(of('position').at(-1)).toEqual({ position: 1, previous: 3, total: 4, rival: null });

    game.racers[1].car.progress = 200;
    run(0.4);
    expect(of('position').at(-1)).toEqual({ position: 2, previous: 1, total: 4, rival: RIVALS[0].id });
  });

  it('says nothing about a place that is lost and won back at once', () => {
    const { game, run, start, of } = setupField();
    start();
    const rival = game.racers[3].car.progress;
    for (let i = 0; i < 20; i++) {
      game.car.progress = rival + (i % 2 ? -1 : 1);
      run(0.1);
    }
    expect(of('position')).toEqual([]);
  });

  it('announces a hit once, player first, and not again while the cars lean on each other', () => {
    const { game, run, start, of } = setupField();
    start();
    const { car } = game.racers[2];
    const ram = () => Object.assign(game.car, { x: car.x + 1, z: car.z - 1, s: car.s, vx: car.vx - 10, vz: car.vz });
    ram();
    run(DT);
    expect(of('contact')).toHaveLength(1);
    expect(of('contact')[0]).toMatchObject({ a: 'glim', b: RIVALS[1].id });
    expect(of('contact')[0].speed).toBeGreaterThan(1.5);
    ram();
    run(DT);
    expect(of('contact')).toHaveLength(1);
    run(0.6);
    ram();
    run(DT);
    expect(of('contact')).toHaveLength(2);
  });

  it('ends on the player\'s finish, classifies everyone, and lets the rest race on unannounced', () => {
    const { game, events, run, start, of } = setupField();
    start();
    const [, winner, second, third] = game.racers;
    const flag = 3 * track.length;
    winner.car.progress = flag + 1;
    second.car.progress = flag - 500;
    run(DT);
    expect(of('racerFinish')).toEqual([{ id: winner.id, position: 1, time: DT }]);
    expect(game.phase).toBe('racing');

    // In two goes, so that the laps before the last are out of the way.
    game.car.progress = flag - 0.01;
    run(DT);
    run(DT, go);
    expect(game.phase).toBe('results');
    expect(events.slice(-4).map(([type]) => type)).toEqual(['racerFinish', 'lap', 'position', 'raceFinish']);
    expect(of('raceFinish')[0]).toMatchObject({ position: 2, total: 4 });
    expect(game.lastResult).toMatchObject({ outcome: 'finish', position: 2, total: 4 });
    expect(game.lastResult?.standings.map((s) => s.id)).toEqual([winner.id, 'glim', second.id, third.id]);
    expect(game.lastResult?.standings[1].finishTime).toBe(game.lastResult?.totalTime);

    const count = events.length;
    second.car.progress = flag + 1;
    run(1);
    expect(second).toMatchObject({ finished: true, position: 3 });
    expect(second.finishTime).toBeGreaterThan(game.player.finishTime!);
    expect(events).toHaveLength(count);
    expect(game.lastResult?.standings[2].finishTime).toBeNull();
  });

  it('classifies the player by progress when time runs out, and never flags them after that', () => {
    const { game, run, start } = setupField();
    start();
    game.racers[1].car.progress = 3 * track.length + 1;
    game.car.progress = 3 * track.length - 0.5;
    run(DT);
    game.race.clock = 0;
    run(DT);
    expect(game.lastResult).toMatchObject({ outcome: 'timeUp', position: 2, total: 4 });
    game.car.progress += 1;
    run(1);
    expect(game.player).toMatchObject({ finished: false, finishTime: null, position: 2 });
  });

  it('puts everyone back on a new grid for a retry', () => {
    const { game, run, start } = setupField();
    start();
    const before = game.racers;
    game.racers[1].car.progress = 3 * track.length + 1;
    run(1);
    game.togglePause();
    game.start();
    expect(game.racers).not.toBe(before);
    expect(game.racers.map((r) => r.position)).toEqual([4, 1, 2, 3]);
    expect(game.racers.some((r) => r.finished)).toBe(false);
  });
});

describe('Game', () => {
  it('walks title → select → venue → countdown → racing → results → select', () => {
    const { game, log, run } = setup();
    run(1, go);
    expect(game.phase).toBe('title');
    game.confirm();
    run(1, go);
    expect(game.phase).toBe('select');
    game.confirm();
    run(1, go);
    expect(game.phase).toBe('venue');
    game.confirm();
    run(TITLE_CARD + 3.1, go);
    expect(game.phase).toBe('racing');
    run(61, go);
    expect(game.phase).toBe('results');
    expect(game.lastResult).toMatchObject({ outcome: 'finish', lapRecord: true, totalRecord: true });
    expect(game.lastResult?.lapTimes).toHaveLength(3);
    expect(game.records.bestTotal).toBe(game.lastResult?.totalTime);
    run(1);
    game.confirm();
    expect(game.phase).toBe('select');
    expect(game.car.progress).toBe(-GRID_OFFSET);
    expect(log).toEqual([...START, 'raceFinish', 'racing>results', 'results>select']);
    expect(game.lastResult).not.toBeNull();
    run(1);
    game.back();
    expect(game.phase).toBe('title');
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

  it('leaves room for a title card before the 3 on the way from the venue screen, and only then', () => {
    const { game, log, run } = setup();
    for (let i = 0; i < 3; i++) game.confirm();
    expect(game.phase).toBe('countdown');
    run(TITLE_CARD - 0.1);
    expect(game.countdown).toBeNull();
    expect(log).not.toContain('count 3');
    run(0.2);
    expect(game.countdown).toBe(3);
    expect(log.filter((e) => e === 'count 3')).toHaveLength(1);
    game.togglePause();
    run(1);
    game.start();
    expect(game.countdown).toBe(3);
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
    expect(game.phase).toBe('select');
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

describe('Game with a choice of driver', () => {
  function memoryStore(): KeyValueStore & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  }

  /** Everybody can be picked. */
  function setupCast(store: KeyValueStore | null = null, pick?: string) {
    const bus = new EventBus();
    const game: Game = new Game({ roster: ROSTER, pick, bus, store, unlocks: [], step: (car, input) => void (car === game.car && fakeStep(car, input)) });
    const log: unknown[] = [];
    bus.on('gridReset', ({ player }) => log.push(['gridReset', player, game.player.id]));
    bus.on('driverSelected', ({ id }) => log.push(['driverSelected', id, game.driver.id]));
    bus.on('phase', ({ phase }) => log.push(phase));
    const run = (seconds: number, input = idle) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, input);
    };
    return { game, log, run };
  }

  it('puts the pick on a new grid, then announces it', () => {
    const { game, log } = setupCast();
    expect(game.driver.id).toBe('glim');
    game.openSelect();
    const before = game.racers;
    game.selectDriver('moxie');
    expect(game.racers).not.toBe(before);
    expect(game.player).toMatchObject({ id: 'moxie', isPlayer: true, position: 9 });
    expect(game.player.spec).toBe(findDriver('moxie')!.spec);
    expect(log).toEqual(['select', ['gridReset', 'moxie', 'moxie'], ['driverSelected', 'moxie', 'moxie']]);
  });

  it('only takes a pick on the select screen, and only a new one from the roster', () => {
    const { game, log, run } = setupCast();
    game.selectDriver('kit');
    game.openSelect();
    log.length = 0;
    game.selectDriver('glim');
    game.selectDriver('nobody');
    expect(log).toEqual([]);
    game.start();
    game.selectDriver('kit');
    run(4);
    game.selectDriver('kit');
    game.openSelect();
    expect(game.phase).toBe('racing');
    expect(game.driver.id).toBe('glim');
  });

  it('keeps the pick through a retry, a restart, the results and the title', () => {
    const { game, run } = setupCast();
    game.openSelect();
    game.selectDriver('cortina');
    game.start();
    run(4);
    game.togglePause();
    run(0.4);
    game.retry();
    expect(game.phase).toBe('countdown');
    expect(game.player.id).toBe('cortina');
    run(3.1 + neonBoardwalk.startTime);
    expect(game.phase).toBe('results');
    game.retry();
    expect(game.player.id).toBe('cortina');
    run(3.1 + neonBoardwalk.startTime);
    game.back();
    expect(game.phase).toBe('title');
    game.openSelect();
    expect(game.player.id).toBe('cortina');
  });

  it('remembers the pick across visits, ahead of the one it is given', () => {
    const store = memoryStore();
    const { game } = setupCast(store);
    game.openSelect();
    game.selectDriver('shay');
    expect(setupCast(store, 'rev').game.driver.id).toBe('shay');
    expect(setupCast(memoryStore(), 'rev').game.driver.id).toBe('rev');
    for (const key of store.data.keys()) store.data.set(key, 'someone who left');
    expect(setupCast(store, 'rev').game.driver.id).toBe('rev');
    expect(setupCast(store).game.driver.id).toBe('glim');
  });

  it('works without a store that works', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const { game } = setupCast({ getItem: blocked, setItem: blocked });
    game.openSelect();
    game.selectDriver('kit');
    expect(game.driver.id).toBe('kit');
  });

  it.each(ROSTER.map((d) => d.id))('lines the rest up in order in front of %s', (id) => {
    const { game } = setupCast(null, id);
    const order = ['razz', 'ruckus', 'glim', 'azure', 'moxie', 'velour', 'rev', 'cortina', 'fugue', 'shay', 'squall', 'kit'].filter((r) => r === id || rivalsOf(id).some((d) => d.id === r));
    expect(game.player).toMatchObject({ id, position: 9 });
    expect([...game.racers].sort((a, b) => a.position - b.position).map((r) => r.id)).toEqual([...order.filter((r) => r !== id), id]);
    expect(game.racers.filter((r) => r.isPlayer)).toHaveLength(1);
  });

  it('notes who set the records', () => {
    const { game, run } = setupCast();
    game.openSelect();
    game.selectDriver('squall');
    game.start();
    run(TITLE_CARD + 3.1 + 61, go);
    expect(game.records).toMatchObject({ bestLapDriver: 'squall', bestTotalDriver: 'squall', bestLapManual: false, bestTotalManual: false });
  });
});

describe('Game with a choice of venue', () => {
  const here: VenueDef = { ...neonBoardwalkVenue, extended: undefined };
  const elsewhere: VenueDef = {
    ...neonBoardwalkVenue,
    id: 'elsewhere',
    name: 'Elsewhere',
    standard: { ...neonBoardwalk, id: 'elsewhere', name: 'Elsewhere', laps: 2, startTime: 70 },
    extended: { ...neonBoardwalk, name: 'Elsewhere', laps: 1 },
  };
  const memory = (): KeyValueStore & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
  };

  function setupTour(store: KeyValueStore | null = null, options: { track?: string; venues?: VenueDef[] } = {}) {
    const bus = new EventBus();
    const game: Game = new Game({
      venues: [here, elsewhere], roster: ROSTER, bus, store, step: (car, input) => void (car === game.car && fakeStep(car, input)), ...options,
    });
    const log: string[] = [];
    bus.on('gridReset', () => log.push(`gridReset ${game.track.def.id}`));
    bus.on('venueSelected', ({ venue, variant, track }) => log.push(`${venue} ${variant}${track === game.track ? '' : ', not there yet'}`));
    bus.on('phase', ({ phase }) => log.push(phase));
    const run = (seconds: number, input = idle) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, input);
    };
    const openVenue = () => {
      game.openSelect();
      game.openVenue();
      log.length = 0;
    };
    const race = () => {
      game.start();
      run(TITLE_CARD + 3.1 + 61, go);
      expect(game.phase).toBe('results');
    };
    return { game, log, run, openVenue, race };
  }

  it('moves the field to the venue picked, then announces it', () => {
    const { game, log, openVenue } = setupTour();
    expect(game).toMatchObject({ venue: here, variant: 'standard' });
    openVenue();
    const before = game.racers;
    game.selectVenue('elsewhere');
    expect(log).toEqual(['gridReset elsewhere', 'elsewhere standard']);
    expect(game.venue).toBe(elsewhere);
    expect(game.racers).not.toBe(before);
    expect(game.racers).toHaveLength(9);
    expect(game.race).toMatchObject({ laps: 2, clock: 70 });
    game.selectVenue('elsewhere', 'reverse');
    expect(game.track.def).toMatchObject({ id: 'elsewhere:reverse', reversed: true });
    const { car } = game;
    const { tangent } = game.track.sampleAt(car.s);
    expect(tangent.z).toBeLessThan(-0.9);
    expect(Math.sin(car.heading) * tangent.x + Math.cos(car.heading) * tangent.z).toBeGreaterThan(0.99);
  });

  it('only takes a pick on the venue screen, and only one there is', () => {
    const { game, log, run, openVenue } = setupTour();
    game.openVenue();
    game.selectVenue('elsewhere');
    expect(game.phase).toBe('title');
    game.openSelect();
    game.selectVenue('elsewhere');
    game.openVenue();
    log.length = 0;
    game.selectVenue('neon-boardwalk');
    game.selectVenue('nowhere');
    game.selectVenue('neon-boardwalk', 'extended');
    expect(log).toEqual([]);
    game.start();
    run(4.5);
    game.selectVenue('elsewhere');
    expect(game.phase).toBe('racing');
    expect(game.venue).toBe(here);
    openVenue();
  });

  it('goes back to the drivers, keeping both picks, and on again', () => {
    const { game, run, openVenue } = setupTour();
    game.openSelect();
    game.selectDriver('kit');
    openVenue();
    game.selectVenue('elsewhere', 'night');
    game.back();
    expect(game.phase).toBe('venue');
    run(0.4);
    game.back();
    expect(game.phase).toBe('select');
    expect(game).toMatchObject({ venue: elsewhere, variant: 'night' });
    expect(game.driver.id).toBe('kit');
    game.confirm();
    game.confirm();
    expect(game.phase).toBe('countdown');
    expect(game.track.def.night).toBe(true);
  });

  it('races the distance of the variant, and stays there for a retry', () => {
    const { game, race, openVenue } = setupTour();
    openVenue();
    game.selectVenue('elsewhere', 'extended');
    race();
    expect(game.lastResult).toMatchObject({ outcome: 'finish' });
    expect(game.lastResult?.lapTimes).toHaveLength(1);
    game.start();
    expect(game.track.def.id).toBe('elsewhere:extended');
  });

  it('keeps records by venue and variant', () => {
    const store = memory();
    const { game, race, openVenue } = setupTour(store);
    race();
    const { bestLap } = game.records;
    expect(bestLap).not.toBeNull();
    openVenue();
    for (const [venue, variant] of [['neon-boardwalk', 'reverse'], ['neon-boardwalk', 'night'], ['elsewhere', 'standard']] as const) {
      game.selectVenue(venue, variant);
      expect(game.records.bestLap, `${venue} ${variant}`).toBeNull();
    }
    race();
    expect(game.records.bestLap).not.toBeNull();
    openVenue();
    game.selectVenue('neon-boardwalk');
    expect(game.records.bestLap).toBe(bestLap);
    expect([...store.data.keys()].filter((k) => k.includes('records')).sort()).toEqual(['rouge-racer:records:elsewhere', 'rouge-racer:records:neon-boardwalk']);
  });

  it('carries the records of an old save over to the standard Neon Boardwalk', () => {
    const store = memory();
    // As the game wrote it before there was a tour.
    store.setItem('rouge-racer:records:neon-boardwalk', '{"layout":"3077m x3","bestLap":58.2,"bestTotal":179.4,"bestLapDriver":"kit","bestTotalDriver":"razz","bestLapManual":true,"bestTotalManual":false}');
    const { game, openVenue } = setupTour(store);
    const best = { bestLap: 58.2, bestTotal: 179.4, bestLapDriver: 'kit', bestTotalDriver: 'razz', bestLapManual: true, bestTotalManual: false };
    expect(game.records).toEqual({ ...best, bestLapHelped: false, bestTotalHelped: false, unaided: best });
    openVenue();
    game.selectVenue('neon-boardwalk', 'reverse');
    expect(game.records.bestLap).toBeNull();
  });

  it('goes on from the results to the next stop, round the end, in the same variant if it has it', () => {
    const { game, log, openVenue, race } = setupTour();
    game.openNextVenue();
    expect(game.phase).toBe('title');
    openVenue();
    game.selectVenue('elsewhere', 'extended');
    race();
    log.length = 0;
    game.openNextVenue();
    expect(log).toEqual(['gridReset neon-boardwalk', 'venue', 'neon-boardwalk standard']);
    game.selectVenue('neon-boardwalk', 'night');
    race();
    game.openNextVenue();
    expect(game).toMatchObject({ phase: 'venue', venue: elsewhere, variant: 'night' });
  });

  it('goes back to the only stop there is', () => {
    const { game, log, race } = setupTour(null, { venues: [here] });
    race();
    log.length = 0;
    game.openNextVenue();
    expect(log).toEqual(['gridReset neon-boardwalk', 'venue']);
  });

  it('does not let a late press of the brake skip the results', () => {
    const { game, run, race } = setupTour();
    game.next();
    expect(game.phase).toBe('title');
    game.start();
    while (game.phase !== 'results') run(DT, go);
    run(0.5);
    game.next();
    expect(game.phase).toBe('results');
    run(0.6);
    game.next();
    expect(game.phase).toBe('venue');
    race();
  });

  it('marks the tour with what was done where, in time for the results', () => {
    const store = memory();
    const { game, openVenue, race } = setupTour(store);
    expect(game.venueLog).toEqual({});
    openVenue();
    game.selectVenue('elsewhere', 'night');
    race();
    expect(game.lastResult?.position).toBe(1);
    expect(game.venueLog).toEqual({ 'elsewhere:night': ['finish', 'win'] });
    expect(setupTour(store).game.venueLog).toEqual(game.venueLog);
  });

  it('marks nothing for running out of time', () => {
    const { game, run } = setupTour();
    game.start();
    run(3.1 + 49);
    expect(game.lastResult?.outcome).toBe('timeUp');
    expect(game.venueLog).toEqual({});
  });

  it('remembers the pick across visits, ahead of the one it is given, while it is on the tour', () => {
    const store = memory();
    const { game, openVenue } = setupTour(store);
    openVenue();
    game.selectVenue('elsewhere', 'reverse');
    expect(setupTour(store, { track: 'neon-boardwalk:night' }).game).toMatchObject({ venue: elsewhere, variant: 'reverse' });
    expect(setupTour(store, { venues: [here] }).game).toMatchObject({ venue: here, variant: 'standard' });
    expect(setupTour(null, { track: 'neon-boardwalk:night' }).game).toMatchObject({ venue: here, variant: 'night' });
    expect(() => setupTour(null, { track: 'nowhere' })).toThrow(/nowhere/);
  });

  it('works without a store that works', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const { game, openVenue } = setupTour({ getItem: blocked, setItem: blocked });
    openVenue();
    game.selectVenue('elsewhere');
    expect(game.venue).toBe(elsewhere);
  });
});

describe('Game at a venue that is still on its way', () => {
  it('stays on the venue screen until it is there, and lets the player go elsewhere', () => {
    const there = new Set(['neon-boardwalk']);
    const game = new Game({ roster: [GLIM], bus: new EventBus(), isReady: ({ def }) => there.has(def.id) });
    const run = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, idle);
    };
    game.openSelect();
    game.openVenue();
    expect(game.ready).toBe(true);
    game.selectVenue('galleria-loop');
    expect(game.ready).toBe(false);
    game.confirm();
    game.start();
    run(1);
    expect(game.phase).toBe('venue');
    game.selectVenue('neon-boardwalk');
    game.selectVenue('galleria-loop');
    there.add('galleria-loop');
    expect(game.ready).toBe(true);
    game.confirm();
    expect(game.phase).toBe('countdown');
    expect(game.track.def.id).toBe('galleria-loop');
  });
});

describe('liveries', () => {
  const memory = (): KeyValueStore => {
    const data = new Map<string, string>();
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
  };

  /** The rivals stay on the grid, so whoever moves wins; `beaten` sends one of them off faster. */
  function setupTour({ store = null, beaten = false, solo = false }: { store?: KeyValueStore | null; beaten?: boolean; solo?: boolean } = {}) {
    const bus = new EventBus();
    const game: Game = new Game({
      roster: solo ? [GLIM] : ROSTER,
      bus,
      store,
      step: (car, input) => {
        if (car === game.car) fakeStep(car, input);
        else if (beaten && car === game.racers[1].car) car.progress += (track.length / 15) * DT;
      },
    });
    const log: string[] = [];
    bus.on('phase', ({ phase }) => log.push(phase));
    bus.on('raceFinish', () => log.push('raceFinish'));
    bus.on('gridReset', () => log.push(`gridReset ${game.livery}`));
    bus.on('unlock', ({ driver, livery }) => log.push(`unlock ${driver} ${livery}`));
    bus.on('liverySelected', ({ driver, livery, locked }) => log.push(`${driver} in ${livery}${locked ? ', locked' : ''}`));
    const run = (seconds: number, input = idle) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, input);
    };
    const race = () => {
      game.start();
      run(TITLE_CARD + 3.1 + 61, go);
      expect(game.phase).toBe('results');
    };
    return { game, log, run, race };
  }

  it('come with a race, after its results: one for finishing it and one for winning it', () => {
    const beaten = setupTour({ beaten: true });
    beaten.race();
    expect(beaten.log.slice(-3)).toEqual(['raceFinish', 'results', 'unlock glim tour']);
    const winner = setupTour();
    winner.race();
    expect(winner.log.slice(-4)).toEqual(['raceFinish', 'results', 'unlock glim tour', 'unlock glim encore']);
    winner.race();
    expect(winner.log.slice(-2)).toEqual(['raceFinish', 'results']);
    const alone = setupTour({ solo: true });
    alone.race();
    expect(alone.log.slice(-2)).toEqual(['results', 'unlock glim tour']);
  });

  it('do not come with running out of time, however far ahead', () => {
    const { game, log, run } = setupTour();
    game.start();
    run(TITLE_CARD + 3.1 + 15, go);
    run(200);
    expect(game.lastResult).toMatchObject({ outcome: 'timeUp', position: 1 });
    expect(log.filter((e) => e.startsWith('unlock'))).toEqual([]);
  });

  it('go on the car on the select screen, and stay on for the race, a retry and the next visit', () => {
    const store = memory();
    const { game, log, race } = setupTour({ store });
    race();
    game.openSelect();
    log.length = 0;
    game.selectLivery('encore');
    expect(log).toEqual(['gridReset encore', 'glim in encore']);
    expect(game.driver.colors).toBe(GLIM.liveries[2].colors);
    expect(game.player.driver).toBe(game.driver);
    race();
    game.start();
    expect(game.player.driver.colors).toBe(GLIM.liveries[2].colors);
    expect(setupTour({ store }).game.livery).toBe('encore');
  });

  it('can be tried on while locked, but not raced in, kept or saved', () => {
    const store = memory();
    const { game, log } = setupTour({ store });
    game.openSelect();
    const tryOn = () => {
      game.selectLivery('encore');
      expect(game.livery).toBe('encore');
      expect(game.isUnlocked('encore')).toBe(false);
      expect(game.player.driver.colors).toBe(GLIM.liveries[2].colors);
      expect(log.at(-1)).toBe('glim in encore, locked');
    };
    tryOn();
    game.start();
    expect(game.livery).toBe('house');
    expect(game.player.driver).toBe(GLIM);
    game.pause();
    game.quit();
    game.openSelect();
    tryOn();
    game.selectDriver('kit');
    game.selectDriver('glim');
    expect(game.livery).toBe('house');
    tryOn();
    game.selectLivery('house');
    expect(game.livery).toBe('house');
    tryOn();
    game.quit();
    expect(game.livery).toBe('house');
    expect(setupTour({ store }).game.livery).toBe('house');
  });

  it('are only changed on the select screen, and only to another', () => {
    const { game, log } = setupTour();
    game.selectLivery('tour');
    game.openSelect();
    log.length = 0;
    game.selectLivery('house');
    expect(log).toEqual([]);
    game.start();
    log.length = 0;
    game.selectLivery('tour');
    expect(log).toEqual([]);
    expect(game.livery).toBe('house');
  });

  it('are the player\'s alone: everybody else is in house colours, the last player included', () => {
    const { game, race } = setupTour();
    race();
    game.openSelect();
    game.selectLivery('tour');
    const rivalsInHouse = () => game.racers.slice(1).every(({ driver }) => driver === findDriver(driver.id));
    expect(rivalsInHouse()).toBe(true);
    game.selectDriver('razz');
    expect(rivalsInHouse()).toBe(true);
    expect(game.racers.some((r) => r.driver === GLIM)).toBe(true);
    game.selectDriver('glim');
    expect(game.livery).toBe('tour');
  });
});

describe('the transmission', () => {
  function setupBox(store: KeyValueStore | null = null, transmission?: 'automatic' | 'manual') {
    const steps: { gear: number; shift: CarInput['shift'] }[] = [];
    const game: Game = new Game({
      roster: ROSTER,
      transmission,
      bus: new EventBus(),
      store,
      step: (car, input) => void steps.push({ gear: car.gear, shift: input.shift }),
    });
    return { game, steps };
  }
  const memory = (): KeyValueStore => {
    const data = new Map<string, string>();
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
  };

  it('is automatic until toggled, which only the select screen can do', () => {
    const { game } = setupBox();
    game.toggleTransmission();
    expect(game.transmission).toBe('automatic');
    game.openSelect();
    game.toggleTransmission();
    expect(game.transmission).toBe('manual');
    game.start();
    game.toggleTransmission();
    expect(game.transmission).toBe('manual');
  });

  it('puts the player in first and leaves the rivals automatic, retry after retry', () => {
    const { game, steps } = setupBox(null, 'manual');
    for (let race = 0; race < 2; race++) {
      game.start();
      while (game.phase === 'countdown') game.update(DT, idle);
      steps.length = 0;
      game.update(DT, { ...go, shift: 1 });
      expect(steps).toEqual([{ gear: 1, shift: 1 }, ...rivalsOf('glim').map(() => ({ gear: 0, shift: undefined }))]);
      game.pause();
    }
  });

  it('is remembered across visits, ahead of the one it is given', () => {
    const store = memory();
    const { game } = setupBox(store);
    game.openSelect();
    game.toggleTransmission();
    expect(setupBox(store).game.transmission).toBe('manual');
    expect(setupBox(store, 'automatic').game.transmission).toBe('manual');
    store.setItem('rouge-racer:options', '{"version":2,"transmission":"sequential"}');
    expect(setupBox(store).game.transmission).toBe('automatic');
  });

  it('works without a store that works', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    const { game } = setupBox(broken);
    game.openSelect();
    game.toggleTransmission();
    expect(game.transmission).toBe('manual');
  });
});

it('forgets the records everywhere, and nothing else', () => {
  const saved: Record<string, string> = {};
  const store: KeyValueStore = { getItem: (key) => saved[key] ?? null, setItem: (key, value) => void (saved[key] = value) };
  const [here, there] = [venueTrack('neon-boardwalk', 'standard'), venueTrack('laser-peak', 'night')];
  for (const track of [here, there]) new RecordBook(track, store).submitLap(60, 'glim');
  store.setItem('rouge-racer:driver', 'razz');
  const game = new Game({ roster: ROSTER, bus: new EventBus(), store });
  expect(game.records.bestLap).toBe(60);
  game.forgetRecords();
  expect(game.records.bestLap).toBeNull();
  expect([here, there].map((track) => new RecordBook(track, store).current.bestLap)).toEqual([null, null]);
  expect(saved['rouge-racer:driver']).toBe('razz');
});
