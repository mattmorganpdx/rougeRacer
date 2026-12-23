import { describe, expect, it } from 'vitest';
import { type BonusStage, loadStages } from '../bonus';
import { BONUS_BOTS, BonusBot, steerOnly } from '../dev/bonus-bot';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import type { KeyValueStore } from '../race/records';
import { ROSTER } from '../race/roster';
import { TourBook } from '../race/tour-book';
import { recordStop } from '../race/tour';
import type { Track } from '../track/types';
import { EventBus, type GameEvents } from './events';
import { Game, type GameOptions } from './game';

await loadStages();

const DT = 1 / 60;

const memory = (): KeyValueStore => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

/** A game with the first leg of a tour behind it, on the title. */
function setup(options: Partial<GameOptions> = {}) {
  const store = options.store ?? memory();
  if (!options.store) {
    const book = new TourBook(GLAMOUR_PRIX, ROSTER, store);
    const order = ROSTER.map((d) => d.id);
    let state = book.begin('kit', 'headliner');
    for (let i = 0; i < 4; i++) state = recordStop(state, { outcome: 'finish', order, fastest: null });
    book.save(state);
  }
  const bus = new EventBus();
  const phases: string[] = [];
  const graded: GameEvents['bonusGraded'][] = [];
  const started: GameEvents['bonusStart'][] = [];
  bus.on('phase', ({ phase }) => phases.push(phase));
  bus.on('bonusGraded', (e) => graded.push(e));
  bus.on('bonusStart', (e) => started.push(e));
  const game = new Game({ roster: ROSTER, bus, ...options, store });
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) game.update(DT, steerOnly(0));
  };
  const play = (how: keyof typeof BONUS_BOTS = 'perfect') => {
    const bot = new BonusBot(BONUS_BOTS[how]);
    const stage: BonusStage = game.bonus!;
    while (!stage.result) game.update(DT, steerOnly(bot.update(stage)));
  };
  return { game, store, phases, graded, started, run, play };
}

describe('a bonus stage on tour', () => {
  it('shows its grade until it is confirmed, with the reward already saved', () => {
    const { game, store, graded, started, run, play } = setup();
    game.resumeTour();
    expect([game.phase, game.bonus?.id, game.bonus?.racer.id]).toEqual(['bonus', 'video-1', 'kit']);
    expect(started).toEqual([{ stage: 'video-1', again: false }]);
    const { encores } = game.tour!.state;
    const points = () => game.tour!.standings.find((s) => s.id === 'kit')!.points;
    const before = points();
    play();
    expect(graded).toEqual([{ stage: 'video-1', grade: 'S', best: true, points: 3, encores: 1 }]);
    expect([game.phase, points() - before, game.tour!.state.encores]).toEqual(['bonus', 3, encores + 1]);
    expect(setup({ store }).game.tour?.next).toMatchObject({ kind: 'stop', index: 4 });
    // A press meant for the stage does not skip the grade.
    game.confirm();
    expect(game.phase).toBe('bonus');
    expect([game.canRetry, game.canSkip]).toEqual([false, false]);
    run(1.1);
    expect(graded).toHaveLength(1);
    game.confirm();
    expect([game.phase, game.bonus, game.tour?.next]).toMatchObject(['tour', null, { index: 4 }]);
    expect(game.tour!.state.bonuses).toHaveLength(1);
  });

  it('cannot be left by accident while it is being played', () => {
    const { game, run } = setup();
    game.resumeTour();
    run(5);
    const { time } = game.bonus!;
    for (const press of [() => game.confirm(), () => game.back(), () => game.retry(), () => game.next(), () => game.start(), () => game.openSelect(), () => game.quit()]) {
      press();
      expect(game.phase).toBe('bonus');
    }
    expect(game.bonus!.time).toBe(time);
  });

  it('can be left behind its grade, for the title', () => {
    const { game, run, play } = setup();
    game.resumeTour();
    play('idle');
    run(0.5);
    game.back();
    expect([game.phase, game.bonus, game.tour?.next?.kind]).toEqual(['title', null, 'stop']);
  });

  it('waits until there is something to see', () => {
    let ready = false;
    const asked: Track[] = [];
    const { game, run } = setup({ isReady: (track) => (asked.push(track), ready) });
    game.resumeTour();
    const { time } = game.bonus!;
    run(2);
    expect(game.bonus!.time).toBe(time);
    expect(asked.at(-1)).toBe(game.bonus!.track);
    ready = true;
    run(1);
    expect(game.bonus!.time).toBeCloseTo(time + 1);
  });

  it('keeps in step with the song', () => {
    const { game, run } = setup();
    game.resumeTour();
    run(4);
    const { time } = game.bonus!;
    game.hearSong(time + 0.1);
    run(1);
    expect(game.bonus!.time).toBeGreaterThan(time + 1.05);
  });
});

describe('pausing a bonus stage', () => {
  const paused = (options?: Partial<GameOptions>) => {
    const all = setup(options);
    all.game.resumeTour();
    all.run(20);
    all.game.togglePause();
    return all;
  };

  it('stops it where it is, and goes on from there', () => {
    const { game, phases, run } = paused();
    const stage = game.bonus!;
    const [{ time }, car] = [stage, { ...stage.racer.car }];
    expect([game.phase, game.countdown]).toEqual(['paused', null]);
    run(30);
    game.hearSong(time + 0.2);
    expect([game.bonus, stage.time, stage.racer.car]).toEqual([stage, time, car]);
    game.togglePause();
    expect(phases.slice(-3)).toEqual(['bonus', 'paused', 'bonus']);
    run(1);
    expect([game.bonus === stage, stage.time - time]).toEqual([true, expect.closeTo(1)]);
  });

  it('works while it is being set up, but not behind the grade', () => {
    const { game, run, play } = setup();
    game.resumeTour();
    run(1);
    game.pause();
    expect(game.phase).toBe('paused');
    game.togglePause();
    play();
    game.pause();
    expect(game.phase).toBe('bonus');
  });

  it('can start it over, without an encore', () => {
    const { game, run, graded, play } = paused();
    const [stage, { encores }] = [game.bonus, game.tour!.state];
    run(0.5);
    expect(game.canRetry).toBe(true);
    game.retry();
    expect([game.phase, game.bonus === stage, game.bonus!.time < 0, game.tour!.state.encores]).toEqual(['bonus', false, true, encores]);
    play();
    // Which is what an S on a first take is for.
    expect(graded[0]).toMatchObject({ grade: 'S', points: 3, encores: 0 });
    expect(game.tour!.state).toMatchObject({ encores, underway: false });
  });

  it('is still a first take as long as there has been nothing to do', () => {
    const { game, run, graded, play } = setup();
    game.resumeTour();
    run(4);
    game.pause();
    run(0.5);
    game.retry();
    expect(game.bonus!.retake).toBe(false);
    play();
    expect(graded[0].encores).toBe(1);
  });

  it('cannot be had fresh by leaving it either', () => {
    const { store } = paused();
    const { game, play, graded } = setup({ store });
    game.resumeTour();
    expect(game.bonus!.retake).toBe(true);
    play();
    expect(graded[0]).toMatchObject({ grade: 'S', points: 3, encores: 0 });
  });

  it('can go to the title, where the tour comes back to it', () => {
    const { game, run } = paused();
    run(0.5);
    game.back();
    expect([game.phase, game.mode, game.bonus, game.tour?.next]).toEqual(['title', 'free', null, { kind: 'bonus', stage: 'video-1' }]);
    game.resumeTour();
    expect(game.bonus!.time).toBeLessThan(0);
  });

  it('can skip it, for nothing', () => {
    const { game, run, graded } = paused();
    run(0.5);
    expect(game.canSkip).toBe(true);
    game.next();
    expect([game.phase, game.bonus, graded, game.videos]).toEqual(['tour', null, [], {}]);
    expect(game.tour!.state.bonuses).toEqual([{ stage: 'video-1', points: 0, encores: 0, grade: null }]);
  });
});

describe('a bonus stage from the title', () => {
  it('has to have been seen on tour first', () => {
    const { game } = setup();
    game.playVideo('video-1');
    game.playVideo('nothing');
    expect(game.phase).toBe('title');
  });

  it('can be played again and again, for its best grade only', () => {
    const store = memory();
    store.setItem('rouge-racer:videos', '{"video-2":"B"}');
    const { game, run, play, graded, started } = setup({ store });
    expect(game.videos).toEqual({ 'video-2': 'B' });
    game.playVideo('video-2');
    expect([game.phase, game.mode, game.bonus?.racer.id]).toEqual(['bonus', 'free', game.driver.id]);
    expect(started).toEqual([{ stage: 'video-2', again: true }]);
    play('idle');
    expect([graded[0].best, game.videos]).toEqual([false, { 'video-2': 'B' }]);
    run(0.5);
    expect(game.canRetry).toBe(true);
    game.retry();
    play();
    expect([graded[1].best, game.videos, game.tour]).toEqual([true, { 'video-2': 'S' }, null]);
    run(1.1);
    game.confirm();
    expect([game.phase, game.bonus]).toEqual(['title', null]);
    expect(setup({ store }).game.videos).toEqual({ 'video-2': 'S' });
  });

  it('goes back there from the pause screen, with nothing to skip to', () => {
    const store = memory();
    store.setItem('rouge-racer:videos', '{"video-1":"C"}');
    const { game, run } = setup({ store });
    game.playVideo('video-1');
    run(10);
    game.pause();
    run(0.5);
    expect(game.canSkip).toBe(false);
    game.next();
    expect(game.phase).toBe('paused');
    game.back();
    expect([game.phase, game.bonus]).toEqual(['title', null]);
  });
});
