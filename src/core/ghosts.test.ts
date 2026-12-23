import { describe, expect, it } from 'vitest';
import type { CarInput } from '../car/types';
import { PROFILES } from '../dev/bot';
import { memoryStore, tapedGame, type TapedOptions } from '../dev/taped';
import { type GhostRun, SIM_VERSION, toCode } from '../race/ghost/ghost';
import { packFrames } from '../race/ghost/tape';
import { GhostBook } from '../race/ghost/book';
import { ROSTER } from '../race/roster';
import { gridSlot } from '../race/racers';
import { venueTrack } from '../track/tracks';
import { STEP } from './loop';
import { GhostRunner } from './ghost-runner';

const track = venueTrack('neon-boardwalk');
const fast = { ...PROFILES.clean, seed: 3 };
const slow = PROFILES.sloppy;

function runOf(options: TapedOptions, profile = PROFILES.clean): GhostRun {
  const taped = tapedGame(options);
  taped.race(profile);
  const book = new GhostBook(taped.store);
  return book.open(book.entries.find((e) => e.bestRace)!.id)!;
}
const staffRun = runOf({ mode: 'timeAttack', driver: 'kit' }, slow);
const aceRun = runOf({ mode: 'timeAttack', driver: 'kit' }, PROFILES.clean);
const staff = { 'neon-boardwalk': { 'neon-boardwalk': [toCode(staffRun), toCode(aceRun)] as const } };
const seconds = (run: GhostRun) => run.steps / 60;

describe('Time Attack', () => {
  it('has nobody on the road, no tricks, and the player where they would be in a full field', () => {
    const { game, track } = tapedGame({ mode: 'timeAttack', staff, tricks: false });
    expect(game.racers).toHaveLength(1);
    game.toggleTricks();
    expect(game.tricksOn).toBe(false);
    game.start();
    expect(game.car.progress).toBe(-gridSlot(track, 8, 9).back);
    expect(game.player.position).toBe(1);
    expect(game.gadget).toBeNull();
    // Unlike Free Race, to which it all comes back.
    game.pause();
    game.update(1, { throttle: 0, brake: 0, steer: 0, showtime: false });
    game.quit();
    expect(game.racers).toHaveLength(9);
    expect(game.mode).toBe('free');
  });

  it('starts with the staff to beat, then the harder one is there, and the player goes for their own best', () => {
    const { game, race, heard, rest, store } = tapedGame({ mode: 'timeAttack', staff });
    const [ready, results] = [heard('ghostReady'), heard('ghostResult')];
    expect(game.ghosts.map((g) => g.key)).toEqual(['staff']);
    expect(game.ghostPick?.kind).toBe('staff');
    race(fast);
    expect(ready).toEqual([{ kind: 'staff', driver: 'kit', seconds: seconds(staffRun) }]);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ kind: 'staff', driver: 'kit', unlocked: true });
    expect(results[0].seconds).toBeCloseTo(game.lastResult!.totalTime - seconds(staffRun), 6);
    expect(game.lastGhost).toBe(results[0]);
    expect(game.ghosts.map((g) => g.key)).toEqual(['staff', 'ace', 'race', 'lap'].filter((k) => k !== 'lap' || game.ghosts.some((g) => g.kind === 'lap')));
    expect(game.ghostPick?.kind).toBe('race');
    rest();
    game.retry();
    expect(ready.at(-1)?.kind).toBe('race');
    // On the next visit as well.
    const again = tapedGame({ mode: 'timeAttack', staff, store });
    expect(again.game.ghosts.map((g) => g.kind)).toContain('ace');
    expect(again.game.ghostPick?.kind).toBe('race');
  }, 30_000);

  it('takes the time at every gate, to the step', () => {
    const { game, desk, race, heard } = tapedGame({ mode: 'timeAttack', staff });
    desk.choose('staff');
    const splits = heard('split');
    const [checkpoints, laps] = [heard('checkpoint'), heard('lap')];
    race(PROFILES.clean);
    const each = track.def.checkpoints.length + 1;
    expect(splits).toHaveLength(each * 3);
    expect(splits.map((s) => s.gate)).toEqual(Array.from({ length: each * 3 }, (_, i) => i % each));
    expect(splits.map((s) => s.final)).toEqual(splits.map((_, i) => i === splits.length - 1));
    expect(splits.at(-1)!.seconds).toBeCloseTo(game.lastGhost!.seconds, 9);
    expect([checkpoints.length, laps.length]).toEqual([each * 3 - 1, 3]);
    // Kit's own race, driven again: level all the way.
    const same = tapedGame({ mode: 'timeAttack', staff, driver: 'kit' });
    same.desk.choose('staff');
    const level = same.heard('split');
    same.race(slow);
    expect(level.map((s) => s.seconds)).toEqual(level.map(() => 0));
    expect(same.game.lastGhost).toMatchObject({ seconds: 0, unlocked: false });
  }, 30_000);

  it('has a ghost of a lap start over every time the player does', () => {
    const { game, desk, race, heard } = tapedGame({ mode: 'timeAttack' });
    race(fast);
    const lap = Math.min(...game.race.lapTimes);
    const own = game.ghosts.find((g) => g.kind === 'lap')!;
    expect(own.steps! / 60).toBeCloseTo(lap, 6);
    desk.choose('lap');
    game.back();
    const splits = heard('split');
    for (let i = 0; i < 70; i++) game.update(STEP, { throttle: 0, brake: 0, steer: 0, showtime: false });
    game.retry();
    race(fast);
    const each = track.def.checkpoints.length + 1;
    // The same race again: its first lap level with the first, and each of the others as far off the best as it was.
    expect(splits.slice(0, each).map((s) => s.seconds)).toEqual(Array(each).fill(0));
    game.race.lapTimes.slice(1).forEach((time, i) => expect(splits[each * (i + 2) - 1].seconds).toBeCloseTo(time - lap, 6));
    expect(game.lastGhost).toBeNull();
  }, 30_000);
});

describe('a ghost on the road', () => {
  /** Steps it to the end and says how far it ever was from where the run went. */
  const follow = (run: GhostRun) => {
    const [ghost, real] = [new GhostRunner(run, track, ROSTER), new GhostRunner(staffRun, track, ROSTER)];
    let off = 0;
    while (!real.gone) {
      ghost.update();
      real.update();
      off = Math.max(off, Math.hypot(ghost.car.x - real.car.x, ghost.car.z - real.car.z));
    }
    expect(ghost.gone).toBe(true);
    return { off, driving: ghost.driving };
  };

  it('is driven again, to where it was', () => {
    expect(follow(staffRun)).toEqual({ off: 0, driving: true });
  });

  it('goes by its trail if it is from another version, and is marked for it', () => {
    const old = { ...staffRun, sim: SIM_VERSION + 1 };
    const { off, driving } = follow(old);
    expect(driving).toBe(false);
    expect(off).toBeLessThan(2.5);
    const taped = tapedGame({ mode: 'timeAttack', staff: { 'neon-boardwalk': { 'neon-boardwalk': [toCode(old), toCode(aceRun)] } } });
    expect(taped.game.ghosts[0].old).toBe(true);
    const splits = taped.heard('split');
    taped.race(fast);
    expect(splits).toHaveLength((track.def.checkpoints.length + 1) * 3);
    expect(taped.game.lastGhost?.seconds).toBeLessThan(0);
  }, 30_000);

  it('changes over to its trail as soon as it leaves it', () => {
    const list = Array.from({ length: staffRun.steps }, (): CarInput => ({ throttle: 1, brake: 0, steer: 0.3, showtime: false }));
    const { off, driving } = follow({ ...staffRun, frames: packFrames(list) });
    expect(driving).toBe(false);
    expect(off).toBeLessThan(6);
  });
});

describe('races that are kept', () => {
  it('are those of Free Race and Time Attack, with what they were driven in and with', () => {
    const store = memoryStore();
    const free = tapedGame({ store, transmission: 'manual' });
    free.race(fast, { helped: true });
    expect(free.game.lastResult).toMatchObject({ helped: true });
    expect(free.game.records).toMatchObject({ bestTotalHelped: true, bestTotalManual: true, unaided: { bestTotal: null, bestLap: null } });
    expect(free.game.ghosts.map(({ kind, manual, helped }) => ({ kind, manual, helped }))[0]).toEqual({ kind: 'race', manual: true, helped: true });

    const alone = tapedGame({ store, mode: 'timeAttack' });
    alone.desk.choose('none');
    alone.race(slow);
    // Slower, but all their own.
    const { records, lastResult } = alone.game;
    expect(records.bestTotalHelped).toBe(true);
    expect(records.unaided.bestTotal).toBe(lastResult!.totalTime);
    expect(lastResult).toMatchObject({ totalRecord: false, unaidedRecord: true, helped: false });
    expect(alone.game.ghosts.filter((g) => g.kind === 'race').map((g) => g.helped)).toEqual([true, false]);

    alone.game.forgetRecords();
    expect(alone.game.ghosts).toEqual([]);
    expect(alone.game.records).toMatchObject({ bestTotal: null, unaided: { bestTotal: null } });
  }, 30_000);

  it('marks everything from the step on which there was help', () => {
    const { game, race } = tapedGame({ mode: 'timeAttack' });
    race(fast, { until: 4500 });
    expect(game.records).toMatchObject({ bestLapHelped: false });
    const first = game.records.bestLap;
    const go = { throttle: 1, brake: 0, steer: 0, showtime: false };
    game.update(STEP, go, true);
    game.update(STEP, go);
    expect(game.records.unaided.bestLap).toBe(first);
    while (game.phase === 'racing') game.update(STEP, go);
    expect(game.lastResult!.helped).toBe(true);
  });
});

describe('sending a ghost', () => {
  it('there and back: checked, listed, picked, raced against and thrown out', async () => {
    const from = tapedGame({ driver: 'squall', variant: 'reverse' });
    from.race(PROFILES.clean);
    const code = from.desk.codeOf(from.game.ghosts[0], from.track)!;
    const to = tapedGame({ mode: 'timeAttack', variant: 'reverse' });
    expect(await to.desk.take(`\n${code} `)).toMatchObject({ venue: { id: 'neon-boardwalk' }, variant: 'reverse', driver: { id: 'squall' }, exact: true });
    expect(to.game.ghostPick).toMatchObject({ kind: 'shared', driver: 'squall' });
    to.game.start();
    expect(to.game.ghost?.driver.id).toBe('squall');
    to.desk.discard(to.game.ghostPick!);
    expect(to.game.ghosts).toEqual([]);
  }, 30_000);

  it('refuses what is damaged, unknown, from another road or untrue, and marks what cannot be driven again', async () => {
    const { desk } = tapedGame({ mode: 'timeAttack' });
    const problem = async (run: Partial<GhostRun>) => desk.take(toCode({ ...staffRun, ...run }));
    expect(await desk.take('hello')).toEqual({ problem: 'corrupt' });
    expect(await desk.take(toCode(staffRun).slice(0, -5))).toEqual({ problem: 'corrupt' });
    expect(await problem({ track: 'moon-base' })).toEqual({ problem: 'track' });
    expect(await problem({ layout: '2999m x3' })).toEqual({ problem: 'layout' });
    expect(await problem({ driver: 'nobody' })).toEqual({ problem: 'driver' });
    expect(await problem({ gates: staffRun.gates.map((g) => Math.round(g * 0.9)) })).toEqual({ problem: 'false' });
    expect(await problem({ sim: SIM_VERSION + 1 })).toMatchObject({ exact: false });
    expect(await problem({ frames: aceRun.frames })).toMatchObject({ exact: false });
  }, 30_000);
});
