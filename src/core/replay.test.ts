import { describe, expect, it } from 'vitest';
import type { CarInput } from '../car/types';
import { PROFILES } from '../dev/bot';
import { tapedGame, type TapedOptions } from '../dev/taped';
import { STEP } from './loop';

const idle: CarInput = { throttle: 0, brake: 0, steer: 0, showtime: false };

/** All there is to know about a race, to the last bit. */
const everything = (game: ReturnType<typeof tapedGame>['game']) => structuredClone({ race: game.race, cars: game.racers.map(({ car, input, position, lapTimes, finishTime }) => ({ car, input, position, lapTimes, finishTime })) });

/** A stick instead of keys: every value there is between the ends, and never still. */
const stick = (input: CarInput, i: number): CarInput => ({ ...input, steer: Math.max(-1, Math.min(1, input.steer * 0.93 + 0.05 * Math.sin(i / 7))), throttle: input.throttle * (0.93 + 0.07 * Math.sin(i / 11)) });

/** Races, and then watches the race again next to a record of what every car did on every tenth step. */
function raceAgain(options: TapedOptions, profile = PROFILES.clean, hands?: typeof stick, warmUp = false) {
  const taped = tapedGame(options);
  const { game } = taped;
  // The rivals of a second race have been in one before.
  if (warmUp) taped.race(PROFILES.sloppy, { until: 900 });
  if (warmUp) game.pause();
  if (warmUp) taped.rest();
  if (warmUp) game.retry();
  const live: unknown[] = [];
  let steps = 0;
  const update = game.update.bind(game);
  game.update = (...args) => {
    const racing = game.phase === 'racing';
    update(...args);
    if (racing && steps++ % 10 === 0 && game.phase === 'racing') live.push(everything(game));
  };
  const result = taped.race(profile, hands ? { hands } : {});
  game.update = update;
  taped.rest();
  game.watchReplay();
  expect(game.phase).toBe('replay');
  const again: unknown[] = [];
  for (let i = 0; i < steps - 1; i++) {
    game.update(STEP, idle);
    if (i % 10 === 0) again.push(everything(game));
  }
  game.update(STEP, idle);
  return { ...taped, live, again, result, laps: [...game.race.lapTimes], places: game.racers.map((r) => r.position), standings: result.standings };
}

describe('a replay', () => {
  it.each([
    ['neon-boardwalk', 'standard', 'glim', {}],
    ['galleria-loop', 'reverse', 'razz', { tricks: true }],
    ['laser-peak', 'extended', 'fugue', { transmission: 'manual' }],
    ['backlot-boulevard', 'night', 'shay', { tricks: true, transmission: 'manual' }],
  ] as const)('is the race at %s, %s, as %s, to the last bit', (venue, variant, driver, more) => {
    const { live, again, result, laps, places } = raceAgain({ venue, variant, driver, ...more }, PROFILES.clean, undefined, true);
    expect(live.length).toBeGreaterThan(900);
    expect(again).toEqual(live);
    expect(laps).toEqual(result.lapTimes);
    expect(places[0]).toBe(result.position);
  }, 60_000);

  it.each(['neon-boardwalk', 'galleria-loop', 'laser-peak', 'backlot-boulevard'])('is the race at %s with a stick', (venue) => {
    const { live, again, result, laps } = raceAgain({ venue, driver: 'kit', tricks: true }, PROFILES.sloppy, stick);
    expect(again).toEqual(live);
    expect(laps).toEqual(result.lapTimes);
  }, 60_000);

  it('is the race of a stop of the tour, tricks and all, and leaves the tour where it was', () => {
    const { game, rest, race } = tapedGame({});
    game.quit();
    rest();
    game.startTour('shay', 'legend');
    rest();
    const result = race(PROFILES.clean);
    const end = everything(game);
    const tour = game.tour;
    rest();
    game.watchReplay();
    let before = everything(game);
    for (let i = 0; i < 60 * 300 && !game.race.finished; i++) {
      before = everything(game);
      game.update(STEP, idle);
    }
    expect(before.race.elapsed).toBeCloseTo(result.totalTime - STEP, 6);
    expect(game.race).toEqual(end.race);
    expect(game.racers.map((r) => r.position)).toEqual(end.cars.map((c) => c.position));
    expect(game.racers.map((r) => r.lapTimes)).toEqual(end.cars.map((c) => c.lapTimes));
    game.back();
    expect([game.phase, game.mode]).toEqual(['results', 'tour']);
    expect(game.tour).toBe(tour);
    rest();
    game.openHub();
    expect(game.phase).toBe('tour');
  }, 60_000);

  it('leaves everything as it was', () => {
    const { game, rest, race, heard } = tapedGame({});
    race(PROFILES.clean);
    rest();
    const [result, records, log] = [game.lastResult, structuredClone(game.records), game.venueLog];
    const [laps, finishes, resets] = [heard('lap'), heard('raceFinish'), heard('gridReset')];
    game.watchReplay();
    for (let i = 0; i < 60 * 260 && (game.phase as string) === 'replay'; i++) game.update(STEP, idle);
    expect(game.phase).toBe('results');
    expect([laps, finishes]).toEqual([[], []]);
    expect(resets).toHaveLength(2);
    expect(game.lastResult).toBe(result);
    expect(game.records).toEqual(records);
    expect(game.venueLog).toBe(log);
  }, 30_000);

  it('can be left, skipped through and watched again', () => {
    const { game, rest, race } = tapedGame({ mode: 'timeAttack' });
    race(PROFILES.clean);
    rest();
    game.watchReplay();
    rest();
    game.skipReplay(30);
    expect(game.race.elapsed).toBeCloseTo(30 + 70 / 60, 5);
    game.back();
    expect(game.phase).toBe('results');
    expect(game.race.finished).toBe(true);
    rest();
    game.watchReplay();
    expect(game.race.elapsed).toBe(0);
    rest();
    game.confirm();
    expect(game.phase).toBe('results');
  });
});
