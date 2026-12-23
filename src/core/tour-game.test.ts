import { describe, expect, it } from 'vitest';
import { loadStages } from '../bonus';
import type { CarInput, CarState } from '../car/types';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import type { KeyValueStore } from '../race/records';
import { ROSTER, rivalsOf } from '../race/roster';
import type { TourDef } from '../race/tour';
import type { UnlockRule } from '../race/unlocks';
import { EventBus, type GameEvents } from './events';
import { Game, type GameOptions } from './game';

await loadStages();

const DT = 1 / 60;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, showtime: false };
const go: CarInput = { ...idle, throttle: 1 };

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const [first, second] = GLAMOUR_PRIX.legs;
/** Neon Boardwalk by day, a bonus stage, and the Galleria in reverse for a single lap, without tricks. */
const short: TourDef = {
  ...GLAMOUR_PRIX,
  encores: 1,
  legs: [
    { ...first, stops: [{ ...first.stops[0], tricks: 0, bonus: 'video-1' }] },
    { ...second, stops: [{ ...second.stops[1], tricks: 0, bonus: undefined, laps: 1 }] },
  ],
};

/** The player covers a lap in 10 s at full throttle; rivals stay on the grid. */
function setup(options: Partial<GameOptions> = {}) {
  const bus = new EventBus();
  const log: string[] = [];
  const events: [keyof GameEvents, unknown][] = [];
  bus.on('phase', ({ phase }) => log.push(phase));
  for (const type of ['tourStarted', 'stopAnnounced', 'stopFinished', 'encoreUsed', 'tourFinished', 'venueSelected', 'unlock', 'driverUnlocked', 'gridReset'] as const) {
    bus.on(type, (e) => {
      log.push(type);
      events.push([type, e]);
    });
  }
  const game: Game = new Game({
    roster: ROSTER, tour: short, bus,
    step: (car: CarState, input) => {
      if (car !== game.car) return;
      car.speed = input.throttle * (game.track.length / 10);
      car.progress += car.speed * DT;
    },
    ...options,
  });
  const run = (seconds: number, input = idle) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, input);
  };
  const until = (phase: Game['phase'], input = idle) => {
    for (let i = 0; game.phase !== phase; i++) {
      if (i > 20_000) throw new Error(`Still in ${game.phase}`);
      game.update(DT, input);
      // On from the grade.
      if (game.bonus?.result) game.confirm();
    }
  };
  /** From the hub to the results: first past the flag, or out of time on the grid. */
  const race = (input = go) => {
    game.nextStop();
    until('results', input);
  };
  const onward = () => {
    run(1.1);
    game.confirm();
    until('tour');
  };
  const of = <K extends keyof GameEvents>(type: K) => events.filter(([t]) => t === type).map(([, e]) => e as GameEvents[K]);
  return { game, bus, log, events, run, until, race, onward, of };
}

describe('a tour', () => {
  it('goes from the title by way of the drivers to the hub, and from stop to stop to the end', () => {
    const { game, log, race, onward, of } = setup();
    game.openSelect('tour');
    expect([game.phase, game.mode, game.tour]).toEqual(['select', 'tour', null]);
    game.selectDriver('kit');
    game.confirm();
    expect(game.phase).toBe('tour');
    expect(of('tourStarted')).toEqual([{ driver: 'kit', difficulty: 'headliner', resumed: false }]);
    expect(of('stopAnnounced')).toEqual([{ stop: 0, rival: null }]);
    expect(game.track.def.id).toBe('neon-boardwalk');
    game.confirm();
    expect([game.phase, game.countdown]).toEqual(['countdown', null]);
    race();
    expect(game.tour?.standings[0]).toMatchObject({ id: 'kit', points: 13 });
    expect(of('stopFinished')).toEqual([{ points: 13, standingsBefore: 2, standingsAfter: 1 }]);
    log.length = 0;
    onward();
    expect(log).toEqual(['bonus', 'gridReset', 'tour', 'venueSelected', 'stopAnnounced']);
    expect(game.track.def).toMatchObject({ name: 'Galleria Loop', reversed: true, laps: 1 });
    expect(of('stopAnnounced')[1]).toEqual({ stop: 1, rival: game.tour!.standings[1].id });
    race();
    expect(game.lastResult?.lapTimes).toHaveLength(1);
    onward();
    expect(of('tourFinished')).toEqual([{ place: 1, bandPlace: 1, cut: false }]);
    expect(game.tour).toMatchObject({ next: null, outcome: { place: 1 } });
    game.confirm();
    expect([game.phase, game.mode, game.tour]).toEqual(['title', 'free', null]);
  });

  it('has the song a stop asks for, on the same road and with the same records', () => {
    const tour: TourDef = { ...short, legs: [{ ...short.legs[0], stops: [{ ...second.stops[0], tricks: 0 }] }] };
    const { game, of } = setup({ tour });
    const usual = { ...game.track.def };
    game.startTour('glim', 'headliner');
    expect(game.track.def).toMatchObject({ id: 'neon-boardwalk:night', song: 'zingers', theme: usual.theme, laps: usual.laps });
    expect(of('venueSelected').at(-1)).toMatchObject({ track: { def: { song: 'zingers' } } });
    game.quit();
    expect(game.track.def.song).toBe(usual.song);
  });

  it('gives the winner their gold record', () => {
    const { game, race, onward, of } = setup();
    game.startTour('kit', 'headliner');
    race();
    onward();
    race();
    onward();
    expect(of('unlock').at(-1)).toEqual({ driver: 'kit', livery: 'gold' });
    game.quit();
    game.openSelect();
    expect(game.isUnlocked('gold')).toBe(false);
    game.selectDriver('kit');
    expect(game.isUnlocked('gold')).toBe(true);
  });

  it('keeps out of the way of Free Race: its driver, venue and log are as they were', () => {
    const store = memory();
    const { game, race, of } = setup({ store });
    game.openSelect();
    game.selectDriver('rev');
    game.openVenue();
    game.selectVenue('laser-peak', 'night');
    game.quit();
    const { track } = game;
    game.startTour('kit', 'legend');
    race();
    expect(game.driver.id).toBe('kit');
    expect(game.venueLog).toEqual({});
    game.quit();
    expect([game.phase, game.mode, game.driver.id]).toEqual(['title', 'free', 'rev']);
    expect(game.track).toBe(track);
    expect(of('venueSelected').at(-1)).toMatchObject({ venue: 'laser-peak', variant: 'night' });
    expect(game.tour).not.toBeNull();
    expect([store.getItem('rouge-racer:driver'), store.getItem('rouge-racer:venue')]).toEqual(['rev', 'laser-peak:night']);
  });

  it('does not go to the grid of a stop that is still on its way', () => {
    let ready = false;
    const { game, until } = setup({ isReady: () => ready });
    game.startTour('glim', 'headliner');
    game.confirm();
    game.start();
    expect([game.phase, game.ready]).toEqual(['tour', false]);
    ready = true;
    game.confirm();
    until('racing');
  });

  it('has no way round it: no free retry, no other venue, no change of driver', () => {
    const { game, race, run } = setup();
    game.startTour('glim', 'headliner');
    game.selectDriver('kit');
    game.selectVenue('laser-peak');
    race();
    run(1.1);
    for (const press of [() => game.start(), () => game.retry(), () => game.next(), () => game.openSelect(), () => game.openNextVenue()]) {
      press();
      expect(game.phase).toBe('results');
    }
    expect([game.driver.id, game.canRetry]).toEqual(['glim', false]);
  });

  it('is only driven by somebody who can be', () => {
    const { game } = setup({ unlocks: [{ kind: 'driver', id: 'kit', feat: 'tourFinish' }] });
    game.startTour('kit', 'headliner');
    game.startTour('nobody', 'headliner');
    expect(game.phase).toBe('title');
  });

  it('picks its difficulty before it starts', () => {
    const { game, of } = setup();
    game.cycleDifficulty();
    game.openSelect();
    game.cycleDifficulty();
    expect(game.difficulty).toBe('headliner');
    game.quit();
    game.openSelect('tour');
    game.cycleDifficulty();
    game.cycleDifficulty();
    expect(game.difficulty).toBe('openingAct');
    game.confirm();
    expect(of('tourStarted')[0].difficulty).toBe('openingAct');
  });
});

describe('running out of time on tour', () => {
  it('scores nothing, and can be taken back for an encore', () => {
    const { game, log, race, run, until, of } = setup();
    game.startTour('glim', 'headliner');
    race(idle);
    expect(of('stopFinished')[0].points).toBe(0);
    expect(game.tour?.state).toMatchObject({ encores: 1, cut: false, results: [{ outcome: 'timeUp' }] });
    expect(game.canRetry).toBe(true);
    run(0.5);
    log.length = 0;
    game.retry();
    expect(log).toEqual(['encoreUsed', 'gridReset', 'countdown']);
    expect(of('encoreUsed')).toEqual([{ left: 0 }]);
    expect(game.tour?.state).toMatchObject({ encores: 0, results: [] });
    until('results', go);
    expect(game.tour?.state.results).toHaveLength(1);
    expect(game.tour?.standings[0]).toMatchObject({ id: 'glim', points: 13 });
  });

  it('can be left at that', () => {
    const { game, race, onward, of } = setup();
    game.startTour('glim', 'headliner');
    race(idle);
    onward();
    expect(of('stopAnnounced').at(-1)?.stop).toBe(1);
    expect(game.tour?.state.encores).toBe(1);
  });

  it('ends the tour without an encore, which is then forgotten', () => {
    const store = memory();
    const { game, race, run, onward, of } = setup({ store });
    game.startTour('glim', 'headliner');
    race(idle);
    run(0.5);
    game.retry();
    run(200);
    expect([game.phase, game.canRetry]).toEqual(['results', false]);
    expect(game.tour?.state.cut).toBe(true);
    onward();
    expect(of('tourFinished')).toEqual([{ place: expect.any(Number), bandPlace: expect.any(Number), cut: true }]);
    expect(of('unlock').filter((u) => u.livery === 'gold')).toEqual([]);
    game.quit();
    const after = setup({ store }).game;
    expect(after.tour).toBeNull();
    after.resumeTour();
    expect(after.phase).toBe('title');
  });

  it('can be forestalled from the pause screen, for an encore too', () => {
    const { game, run, until } = setup();
    game.startTour('glim', 'headliner');
    game.nextStop();
    until('racing');
    // Nothing has come of it yet, so it is free.
    game.pause();
    run(0.5);
    expect([game.canRetry, game.retryCosts]).toEqual([true, false]);
    game.retry();
    expect([game.phase, game.tour?.state.encores]).toEqual(['countdown', 1]);
    until('racing');
    run(4, go);
    game.pause();
    run(0.5);
    expect([game.canRetry, game.retryCosts]).toEqual([true, true]);
    game.retry();
    expect([game.phase, game.tour?.state.encores]).toEqual(['countdown', 0]);
    until('racing');
    run(4, go);
    game.pause();
    run(0.5);
    game.retry();
    expect([game.phase, game.canRetry]).toEqual(['paused', false]);
  });
});

describe('a saved tour', () => {
  it('comes back at the hub of the stop that was left in the middle', () => {
    const store = memory();
    const { game, race, onward, until } = setup({ store });
    game.startTour('kit', 'legend');
    race();
    onward();
    game.nextStop();
    until('racing');
    // The page is closed here.
    const { state } = game.tour!;
    const next = setup({ store });
    expect(next.game.tour?.state).toEqual(state);
    expect([next.game.phase, next.game.mode]).toEqual(['title', 'free']);
    next.game.resumeTour();
    expect(next.of('tourStarted')).toEqual([{ driver: 'kit', difficulty: 'legend', resumed: true }]);
    expect([next.game.phase, next.game.driver.id, next.game.track.def.name]).toEqual(['tour', 'kit', 'Galleria Loop']);
    expect(next.of('stopAnnounced')[0].stop).toBe(1);
  });

  /** Left at some moment, by closing the page or from the pause screen, and gone on with. */
  const leave = (during: (s: ReturnType<typeof setup>) => void, quit = false) => {
    const store = memory();
    const before = setup({ store });
    during(before);
    if (!quit) {
      const next = setup({ store });
      next.game.resumeTour();
      return next;
    }
    before.run(0.5);
    before.game.quit();
    before.events.length = 0;
    before.game.resumeTour();
    return before;
  };
  const startStop = ({ game, until }: ReturnType<typeof setup>) => {
    game.startTour('kit', 'headliner');
    game.nextStop();
    until('racing');
  };
  /** Past the first checkpoint, and not round yet. */
  const farAlong = (s: ReturnType<typeof setup>) => {
    startStop(s);
    s.run(4, go);
    expect(s.game.race.lap).toBe(1);
  };
  const paused = (during: typeof startStop) => (s: ReturnType<typeof setup>) => {
    during(s);
    s.game.pause();
  };

  it.each<[string, (s: ReturnType<typeof setup>) => void, boolean, Game['phase'], number, number]>([
    ['at the hub', ({ game }) => game.startTour('kit', 'headliner'), false, 'tour', 0, 1],
    ['in the countdown', ({ game }) => (game.startTour('kit', 'headliner'), game.nextStop()), false, 'tour', 0, 1],
    ['on the way to the first checkpoint', startStop, false, 'tour', 0, 1],
    ['from the pause screen before it', paused(startStop), true, 'tour', 0, 1],
    ['further along, for an encore', farAlong, false, 'tour', 0, 0],
    ['from the pause screen there, for an encore', paused(farAlong), true, 'tour', 0, 0],
    ['on the results', (s) => (s.game.startTour('kit', 'headliner'), s.race()), false, 'bonus', 1, 1],
    ['on the results, out of time', (s) => (s.game.startTour('kit', 'headliner'), s.race(idle)), false, 'bonus', 1, 1],
    ['in the bonus stage', (s) => (s.game.startTour('kit', 'headliner'), s.race(), s.run(1.1), s.game.confirm(), s.run(20)), false, 'bonus', 1, 1],
  ])('left %s goes on from there', (_, during, quit, phase, stops, encores) => {
    const { game, of } = leave(during, quit);
    expect(game.phase).toBe(phase);
    expect(game.tour?.state).toMatchObject({ encores, results: { length: stops } });
    expect(of('encoreUsed')).toEqual(encores === 0 ? [{ left: 0 }] : []);
  });

  it('charges once for a race that was left, and nothing when there is nothing left to charge', () => {
    const store = memory();
    farAlong(setup({ store }));
    const second = setup({ store });
    second.game.resumeTour();
    expect(second.game.tour?.state).toMatchObject({ encores: 0, underway: false });
    const third = setup({ store });
    third.game.resumeTour();
    expect(third.of('encoreUsed')).toEqual([]);
    third.game.nextStop();
    third.until('racing');
    third.run(4, go);
    const fourth = setup({ store });
    fourth.game.resumeTour();
    expect([fourth.game.phase, fourth.game.tour?.state.encores, fourth.game.tour?.state.cut]).toEqual(['tour', 0, false]);
    expect(fourth.of('encoreUsed')).toEqual([]);
  });

  it('comes back to a bonus stage that was still to come', () => {
    const store = memory();
    const { game, race } = setup({ store });
    game.startTour('kit', 'legend');
    race();
    const next = setup({ store });
    next.game.resumeTour();
    expect(next.game.phase).toBe('bonus');
    expect(next.game.bonus?.id).toBe('video-1');
    next.until('tour');
    expect(next.game.bonus).toBeNull();
    expect(next.game.tour?.state.bonuses).toHaveLength(1);
  });

  it('comes back to its closing screen if it was over, and is recorded once', () => {
    const store = memory();
    const { game, race, onward } = setup({ store });
    game.startTour('kit', 'legend');
    race();
    onward();
    race();
    const next = setup({ store });
    next.game.resumeTour();
    expect(next.of('tourFinished')).toHaveLength(1);
    next.game.quit();
    expect(next.game.tour).toBeNull();
    expect(JSON.parse(store.getItem('rouge-racer:career')!).history).toEqual([{ driver: 'kit', difficulty: 'legend', place: 1 }]);
  });

  it('is there from the title and in Free Race, until it is given up', () => {
    const { game, race, onward } = setup();
    game.startTour('kit', 'legend');
    race();
    onward();
    game.quit();
    game.openSelect();
    expect([game.mode, game.tour?.state.driver]).toEqual(['free', 'kit']);
    game.quit();
    game.resumeTour();
    game.abandonTour();
    expect([game.phase, game.tour]).toEqual(['title', null]);
  });
});

describe('the rivals on tour', () => {
  it('are whoever the stop asks for, out of more than fit on the grid', () => {
    const guest = { ...ROSTER[0], id: 'guest', name: 'Guest', band: 'zingers' as const, grid: 0 };
    const roster = [...ROSTER, guest];
    const field = ['guest', ...first.stops[0].field.filter((id) => id !== 'razz')];
    const tour: TourDef = { ...short, legs: [{ ...short.legs[0], stops: [{ ...short.legs[0].stops[0], field }] }] };
    const { game, of } = setup({ roster, tour });
    // In Free Race they only drive if they are the player.
    expect(game.racers.map((r) => r.id)).toEqual(['glim', ...rivalsOf('glim').map((d) => d.id)]);
    game.startTour('glim', 'headliner');
    const ids = game.racers.map((r) => r.id);
    expect(ids).toHaveLength(9);
    expect(ids.slice(0, 2)).toEqual(['glim', 'guest']);
    expect(ids).not.toContain('razz');
    expect(of('gridReset').at(-1)).toEqual({ player: 'glim', rivals: ids.slice(1) });
    game.quit();
    game.openSelect();
    game.selectDriver('guest');
    expect(game.racers).toHaveLength(9);
  });
});

describe('locked drivers', () => {
  const unlocks: UnlockRule[] = [{ kind: 'driver', id: 'kit', feat: 'tourFinish' }];

  it('cannot be picked until somebody has finished a tour', () => {
    const { game, race, onward, of } = setup({ unlocks });
    game.openSelect();
    game.selectDriver('kit');
    expect([game.driver.id, game.isDriverUnlocked('kit')]).toEqual(['glim', false]);
    game.quit();
    game.startTour('glim', 'headliner');
    race();
    onward();
    race(idle);
    onward();
    expect(of('driverUnlocked')).toEqual([{ id: 'kit' }]);
    game.quit();
    game.openSelect();
    game.selectDriver('kit');
    expect(game.driver.id).toBe('kit');
  });

  it('are not brought back by a save that has them picked', () => {
    const store = memory();
    store.setItem('rouge-racer:driver', 'kit');
    expect(setup({ store, unlocks }).game.driver.id).toBe('glim');
  });
});

describe('dirty tricks', () => {
  it('are off in Free Race until they are switched on, on the venue screen, and that is remembered', () => {
    const store = memory();
    const { game } = setup({ store });
    game.toggleTricks();
    expect(game.tricksOn).toBe(false);
    game.openSelect();
    game.openVenue();
    game.toggleTricks();
    expect(game.tricksOn).toBe(true);
    expect(setup({ store }).game.tricksOn).toBe(true);
    expect(game.hazards).toEqual([]);
  });

  /** One stop, which is also the last, with as many tricks as there are. */
  const finale: TourDef = { ...short, legs: [{ ...first, stops: [{ ...first.stops[0], tricks: 3, bonus: undefined }] }] };

  it('gives the player a gadget in a race with tricks, and none in one without', () => {
    const { game, until } = setup({ tour: finale });
    expect(game.gadget).toBeNull();
    game.startTour('razz', 'headliner');
    game.nextStop();
    until('racing');
    expect(game.gadget).toMatchObject({ id: 'spotlight', ready: false });
    const without = setup();
    without.game.startTour('razz', 'headliner');
    without.game.nextStop();
    without.until('racing');
    expect(without.game.gadget).toBeNull();
  });

  it('sets it off for the button, on whoever is there', () => {
    // Everybody stays on the grid, so from the back there is always somebody just ahead.
    const { game, bus, run, until } = setup({ tour: finale, step: (car) => void (car.speed = 30) });
    const by: string[] = [];
    bus.on('trick', (e) => e.phase === 'warn' && by.push(`${e.id} ${e.by}`));
    game.startTour('razz', 'headliner');
    game.nextStop();
    until('racing');
    run(20, { ...idle, trick: true });
    expect(by).not.toContain('spotlight razz');
    run(10, { ...idle, trick: true });
    expect(by.filter((b) => b === 'spotlight razz')).toHaveLength(1);
  });

  it('can have the last race of a tour fine the leader, and only at the next checkpoint', () => {
    const { game, bus, until } = setup({ tour: finale });
    const bonuses: number[] = [];
    const inquiries: string[] = [];
    bus.on('checkpoint', ({ bonus }) => bonuses.push(bonus));
    bus.on('trick', ({ id, phase }) => id === 'inquiry' && inquiries.push(phase));
    game.startTour('kit', 'headliner');
    game.nextStop();
    until('racing');
    until('results', { ...idle, throttle: 0.13 });
    const usual = game.track.def.checkpointBonus;
    expect(inquiries).toEqual(['warn', 'active', 'end']);
    expect(bonuses.filter((b) => b !== usual)).toEqual([usual - 5]);
  });
});
