import { describe, expect, it } from 'vitest';
import { EventBus, type GameEvents } from '../core/events';
import { buildTrack } from '../track/build';
import type { TrackDef } from '../track/types';
import { Race } from './race';
import { createRacers } from './racers';
import { type KeyValueStore, RecordBook } from './records';
import { findDriver } from './roster';

const GLIM = findDriver('glim')!;

const def: TrackDef = {
  id: 'test-oval',
  name: 'Test Oval',
  theme: '',
  song: '',
  laps: 3,
  defaultWidth: 12,
  startTime: 20,
  checkpointBonus: 15,
  checkpoints: [0.25, 0.5],
  nodes: [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 200 },
    { x: 200, y: 0, z: 200 },
    { x: 200, y: 0, z: 0 },
  ],
};
const track = buildTrack(def);

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

function setup(records = new RecordBook(track)) {
  const bus = new EventBus();
  const log: string[] = [];
  const last: Partial<GameEvents> = {};
  for (const type of ['lap', 'checkpoint', 'lowTime', 'timeUp', 'raceFinish'] as const) {
    bus.on(type, (e) => {
      log.push(type === 'checkpoint' ? `checkpoint ${(e as GameEvents['checkpoint']).index}` : type);
      Object.assign(last, { [type]: e });
    });
  }
  const racers = createRacers(track, GLIM, []);
  const race = new Race(track, bus, records, racers);
  /** Put the car at `laps` laps of progress after `dt` seconds. */
  const at = (laps: number, dt = 1) => {
    racers[0].car.progress = laps * track.length;
    race.update(dt);
  };
  const finish = (lapTime: number) => {
    for (let lap = 0; lap < def.laps; lap++) {
      at(lap + 0.26, lapTime / 4);
      at(lap + 0.51, lapTime / 4);
      at(lap + 1.001, lapTime / 2);
    }
  };
  return { race, log, last, at, finish };
}

describe('Race gates', () => {
  it('awards checkpoints in order, then the start line on non-final laps only', () => {
    const { race, log, finish } = setup();
    finish(8);
    const lap = ['checkpoint 0', 'checkpoint 1', 'lap'];
    expect(log).toEqual([...lap, 'checkpoint 2', ...lap, 'checkpoint 2', ...lap, 'raceFinish']);
    expect(race.state.finished).toBe(true);
    expect(race.state.lap).toBe(3);
  });

  it('adds the bonus to the clock', () => {
    const { race, at } = setup();
    at(0.26, 5);
    expect(race.state.clock).toBeCloseTo(20 - 5 + 15);
  });

  it('awards nothing for crossing the start line off the grid or backwards', () => {
    const { log, at } = setup();
    for (const laps of [-0.01, 0.01, -0.01, -0.3, -0.6, -1.1, 0.01]) at(laps);
    expect(log).toEqual([]);
  });

  it('does not award a gate twice when the car reverses over it', () => {
    const { log, at } = setup();
    for (const laps of [0.26, 0.24, 0.26, 0.24, 0.51, 0.2, 0.51]) at(laps);
    expect(log).toEqual(['checkpoint 0', 'checkpoint 1']);
    for (const laps of [1.01, 0.99, 0.2, 1.01]) at(laps);
    expect(log).toEqual(['checkpoint 0', 'checkpoint 1', 'lap', 'checkpoint 2']);
  });
});

describe('Race clock', () => {
  it('fails the race once when it expires', () => {
    const { race, log, at } = setup();
    for (let i = 0; i < 25; i++) at(0.1);
    expect(log).toEqual(['lowTime', 'timeUp']);
    expect(race.state).toMatchObject({ clock: 0, timedOut: true, finished: false });
    expect(race.result).toMatchObject({ outcome: 'timeUp', bestLap: null, totalRecord: false });
    at(0.3);
    expect(log).toHaveLength(2);
  });

  it('lets a gate reached on the last step save the race', () => {
    const { race, log, at } = setup();
    at(0.26, 20.5);
    expect(log).toEqual(['checkpoint 0']);
    expect(race.state.clock).toBeCloseTo(14.5);
  });

  it('warns once below ten seconds, and again only after a bonus', () => {
    const { log, last, at } = setup();
    at(0.1, 10);
    expect(log).toEqual([]);
    at(0.1, 1);
    at(0.1, 1);
    expect(log).toEqual(['lowTime']);
    expect(last.lowTime?.remaining).toBeCloseTo(9);
    at(0.26, 1);
    at(0.3, 13);
    at(0.3, 1);
    expect(log).toEqual(['lowTime', 'checkpoint 0', 'lowTime']);
  });
});

describe('Race times and records', () => {
  it('reports lap times, total and best lap', () => {
    const { race, last, at } = setup();
    at(1.001, 12);
    expect(last.lap).toEqual({ lap: 1, lapTime: 12, best: false, fastest: true, final: false });
    at(2.001, 10);
    expect(last.lap).toEqual({ lap: 2, lapTime: 10, best: true, fastest: true, final: false });
    at(3.001, 11);
    expect(last.lap).toEqual({ lap: 3, lapTime: 11, best: false, fastest: false, final: true });
    expect(last.raceFinish).toEqual({ totalTime: 33, bestLap: 10, record: true, position: 1, total: 1 });
    expect(race.result).toEqual({
      outcome: 'finish',
      totalTime: 33,
      lapTimes: [12, 10, 11],
      bestLap: 10,
      lapRecord: true,
      totalRecord: true,
      unaidedRecord: false,
      helped: false,
      position: 1,
      total: 1,
      standings: [{ id: 'glim', position: 1, finishTime: 33, gap: 0, lapsDown: 0 }],
    });
  });

  it('judges best and record against saved times', () => {
    const store = memoryStore();
    setup(new RecordBook(track, store)).finish(8);

    const slower = setup(new RecordBook(track, store));
    slower.finish(9);
    expect(slower.last.lap?.best).toBe(false);
    expect(slower.last.raceFinish).toMatchObject({ bestLap: 9, record: false });
    expect(slower.race.result).toMatchObject({ lapRecord: false, totalRecord: false });

    const faster = setup(new RecordBook(track, store));
    faster.finish(7);
    expect(faster.last.raceFinish?.record).toBe(true);
    const best = { bestLap: 7, bestTotal: 21, bestLapDriver: 'glim', bestTotalDriver: 'glim', bestLapManual: false, bestTotalManual: false };
    expect(new RecordBook(track, store).current).toEqual({ ...best, bestLapHelped: false, bestTotalHelped: false, unaided: best });
  });

  it('keeps a lap record from a race that later times out', () => {
    const records = new RecordBook(track, memoryStore());
    const { race, at } = setup(records);
    at(1.001, 9);
    at(1.1, 999);
    expect(race.result).toMatchObject({ outcome: 'timeUp', bestLap: 9, lapRecord: true, totalRecord: false });
    expect(records.current).toMatchObject({ bestLap: 9, bestTotal: null });
  });
});

describe('RecordBook', () => {
  it('remembers which gearbox a time was set with, and takes one from before that as an automatic', () => {
    const store = memoryStore();
    new RecordBook(track, store).submitLap(9, 'kit', true);
    expect(new RecordBook(track, store).current).toMatchObject({ bestLapDriver: 'kit', bestLapManual: true, bestTotalManual: false });
    new RecordBook(track, store).submitLap(8, 'kit');
    expect(new RecordBook(track, store).current.bestLapManual).toBe(false);
    const [key] = store.data.keys();
    store.data.set(key, store.data.get(key)!.replace(/,"best(Lap|Total)Manual":false/g, ''));
    expect(new RecordBook(track, store).current).toMatchObject({ bestLap: 8, bestLapManual: false });
  });

  it('keeps the best without help apart from the best there is', () => {
    const store = memoryStore();
    const book = () => new RecordBook(track, store);
    // From before this was noted: as good as without.
    book().submitLap(10, 'glim');
    const [key] = store.data.keys();
    store.data.set(key, JSON.stringify({ ...JSON.parse(store.data.get(key)!), unaided: undefined, bestLapHelped: undefined }));
    expect(book().current).toMatchObject({ bestLap: 10, bestLapHelped: false, unaided: { bestLap: 10, bestLapDriver: 'glim' } });
    expect(book().submitLap(8, 'kit', false, true)).toBe(true);
    expect(book().current).toMatchObject({ bestLap: 8, bestLapDriver: 'kit', bestLapHelped: true, unaided: { bestLap: 10, bestLapDriver: 'glim' } });
    // Not the best there is, but the best of its kind.
    expect(book().submitLap(9, 'rev', true)).toBe(false);
    expect(book().current).toMatchObject({ bestLap: 8, bestLapHelped: true, unaided: { bestLap: 9, bestLapDriver: 'rev', bestLapManual: true } });
    expect(book().submitLap(8.5, 'rev', false, true)).toBe(false);
    expect(book().submitLap(7, 'moxie')).toBe(true);
    expect(book().current).toMatchObject({ bestLap: 7, bestLapHelped: false, unaided: { bestLap: 7 } });
    expect(book().current.bestTotal).toBeNull();
  });

  it('ignores corrupt data and times from another layout', () => {
    const store = memoryStore();
    new RecordBook(track, store).submitLap(9, 'kit');
    const [key] = store.data.keys();
    const shorter = buildTrack({ ...def, nodes: def.nodes.map((n) => ({ ...n, z: n.z / 2 })) });
    expect(new RecordBook(shorter, store).current.bestLap).toBeNull();
    for (const junk of ['{', 'null', '7', store.data.get(key)!.replace(':9', ':"9"')]) {
      store.data.set(key, junk);
      expect(new RecordBook(track, store).current).toMatchObject({ bestLap: null, bestTotal: null, bestLapDriver: null });
    }
  });

  it('falls back to memory when the store throws', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const book = new RecordBook(track, { getItem: blocked, setItem: blocked });
    expect(book.submitLap(9, 'kit')).toBe(true);
    expect(book.submitLap(10, 'rev')).toBe(false);
    expect(book.current.bestLap).toBe(9);
  });
});
