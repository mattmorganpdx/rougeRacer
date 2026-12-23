import { describe, expect, it } from 'vitest';
import { rampSteer } from '../../core/input-curves';
import { STEP } from '../../core/loop';
import { holds, trailAgrees } from '../../core/ghost-runner';
import { PROFILES } from '../../dev/bot';
import { memoryStore, tapedGame, type TapedOptions } from '../../dev/taped';
import { createCar } from '../../car/physics';
import { venueTrack } from '../../track/tracks';
import type { CarInput } from '../../car/types';
import { ROSTER } from '../roster';
import { GhostBook } from './book';
import { fromCode, framesOf, type GhostRun, lapsOf, SIM_VERSION, toCode, trailOf } from './ghost';
import { ghostKey, GHOSTS_KEY, roomy } from './room';
import { type Frame, packFrames, unpackFrames } from './tape';
import { tidy } from './tidy';
import { followTrail, trailPoint } from './trail';

const track = venueTrack('neon-boardwalk');

/** A run out of a game's book, after one race. */
function recorded(options: TapedOptions = {}, profile = PROFILES.clean, hands?: (input: CarInput, i: number) => CarInput): GhostRun {
  const taped = tapedGame(options);
  taped.race(profile, hands ? { hands } : {});
  const book = new GhostBook(taped.store);
  return book.open(book.entries.find((e) => e.bestRace)!.id)!;
}
const solo = recorded({ mode: 'timeAttack' });

/** Somebody who changes their mind every now and then, on keys, with a stick, or with numbers nobody's hands could give. */
function frames(kind: 'keys' | 'stick' | 'raw', count: number, seed = 1): CarInput[] {
  let state = seed;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const list: CarInput[] = [];
  let [steer, way, throttle, brake] = [0, 0, 1, 0];
  for (let i = 0; i < count; i++) {
    if (random() < 0.08) way = Math.floor(random() * 3) - 1;
    if (random() < 0.03) [throttle, brake] = [1 - throttle, throttle];
    steer = kind === 'keys' ? rampSteer(steer, way, STEP) : steer + (way * Math.sin(i / 9) - steer) * 0.1;
    const input: CarInput = { steer, throttle: kind === 'keys' ? throttle : throttle * random(), brake, showtime: random() < 0.01, trick: random() < 0.01, shift: random() < 0.01 ? (random() < 0.5 ? 1 : -1) : 0 };
    list.push(kind === 'raw' ? input : tidy(input, list.at(-1)?.steer ?? 0));
  }
  return list;
}

describe('the tape', () => {
  it.each(['keys', 'stick', 'raw'] as const)('gives back what was put on it, to the last bit: %s', (kind) => {
    for (const count of [0, 1, 2, 700, 5000]) {
      const list = frames(kind, count, count + 3);
      expect(unpackFrames(packFrames(list), count)).toEqual(list);
    }
  });

  it('leaves keys alone, and rounds a hand by less than half a hundredth', () => {
    let steer = 0;
    for (const way of [1, 1, 1, -1, -1, 0, 1, 0, 0, -1, -1, -1, 1]) {
      const next = rampSteer(steer, way, STEP);
      expect(tidy({ throttle: 1, brake: 0, steer: next, showtime: false }, steer)).toEqual({ throttle: 1, brake: 0, steer: next, showtime: false });
      steer = next;
    }
    const by = tidy({ throttle: 0.4321, brake: 0.1234, steer: 0.61803, showtime: false }, 0.6);
    expect(Math.abs(by.steer - 0.61803)).toBeLessThan(0.005);
    expect(Math.abs(by.throttle - 0.4321)).toBeLessThan(0.01);
    expect(tidy(by, 0.6)).toEqual(by);
  });

  it('is short: a race on keys under 3 kB, and one with a stick under 9', () => {
    expect(solo.frames.length).toBeLessThan(3000);
    expect(solo.trail.length).toBeLessThan(2000);
    expect(toCode(solo).length).toBeLessThan(6000);
    const stick = recorded({ mode: 'timeAttack' }, PROFILES.clean, (input, i) => ({ ...input, steer: input.steer * (0.9 + 0.1 * Math.sin(i / 9)) }));
    expect(stick.frames.length).toBeLessThan(9000);
  });
});

describe('a trail', () => {
  it('follows the car, but for the moment it meets a wall', () => {
    const { game, race } = tapedGame({ mode: 'timeAttack' });
    const points = [trailPoint(game.car, track)];
    const there: { x: number; z: number; heading: number }[] = [];
    const update = game.update.bind(game);
    game.update = (...args) => {
      const racing = game.phase === 'racing';
      update(...args);
      if (!racing || game.phase !== 'racing') return;
      there.push({ x: game.car.x, z: game.car.z, heading: game.car.heading });
      if (there.length % 15 === 0) points.push(trailPoint(game.car, track));
    };
    race(PROFILES.clean, { until: 3000 });
    const car = createCar(track);
    const off = there.slice(0, 2980).map(({ x, z }, i) => {
      followTrail(car, points, i + 1, 3000, track);
      return Math.hypot(car.x - x, car.z - z);
    });
    expect(Math.max(...off)).toBeLessThan(1.3);
    expect(off.reduce((a, b) => a + b) / off.length).toBeLessThan(0.15);
  });
});

describe('a run', () => {
  it('makes the same race again, step for step, for three drivers in three kinds of race', () => {
    for (const [options, profile] of [
      [{ mode: 'timeAttack', driver: 'rev', transmission: 'manual' }, PROFILES.clean],
      [{ driver: 'squall', tricks: true, venue: 'galleria-loop' }, PROFILES.clean],
      [{ driver: 'velour', venue: 'laser-peak', variant: 'night' }, PROFILES.sloppy],
    ] as const) {
      const run = recorded(options, profile);
      expect(run.sim).toBe(SIM_VERSION);
      const there = venueTrack(options.driver === 'rev' ? 'neon-boardwalk' : (options as TapedOptions).venue!, (options as TapedOptions).variant);
      expect(holds(run, there, ROSTER)).toBe(true);
      expect(trailAgrees(run, there)).toBe(true);
    }
  }, 60_000);

  it('does not, if a single frame of it is another, or it says it was quicker', () => {
    const list: Frame[] = framesOf(solo);
    const other = { ...solo, frames: packFrames(list.map((f, i) => (i === 400 ? { ...f, steer: -1 } : f))) };
    expect(holds(other, track, ROSTER)).toBe(false);
    const faster = { ...solo, gates: solo.gates.map((g, i) => (i === solo.gates.length - 1 ? g - 30 : g)) };
    expect(holds(faster, track, ROSTER)).toBe(false);
    expect(trailAgrees(faster, track)).toBe(false);
  });

  it('is the same after a trip through a code, however it was folded', () => {
    const code = toCode(solo);
    expect(code).toMatch(/^RR1-[\w-]+$/);
    expect(fromCode(code)).toEqual(solo);
    expect(fromCode(` ${code.replace(/(.{60})/g, '$1\n')} \n`)).toEqual(solo);
    expect(trailOf(fromCode(code)!)).toEqual(trailOf(solo));
  });

  it('is not made of a code with anything wrong with it', () => {
    const code = toCode(solo);
    for (const bad of ['', 'hello', 'RR1-', 'RR1-AAAA', `RR2-${code.slice(4)}`, code.slice(4), code.slice(0, -1), code.slice(0, 900), `${code}A`, `${code}!`]) expect(fromCode(bad), bad.slice(0, 20)).toBeNull();
    for (let i = 4; i < code.length; i += 97) {
      const bad = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
      expect(fromCode(bad), String(i)).toBeNull();
    }
  });
});

describe('the ghost book', () => {
  const run = (steps: number, more: Partial<GhostRun> = {}): GhostRun => {
    const each = track.def.checkpoints.length + 1;
    return { ...solo, steps, gates: Array.from({ length: each * 3 }, (_, i) => Math.round((steps * (i + 1)) / (each * 3))), ...more };
  };
  const kinds = (book: GhostBook) => book.entries.map((e) => `${e.driver}${e.helped ? ' helped' : ''}${e.bestRace ? ' race' : ''}${e.bestLap ? ' lap' : ''}${e.shared ? ' shared' : ''} ${e.race ?? e.lap}`);

  it('keeps the best race and the best lap of each driver, those with help apart', () => {
    const book = new GhostBook(memoryStore());
    expect(book.add(run(9000), track)).toEqual({ race: true, lap: true });
    expect(book.add(run(9500), track)).toEqual({ race: false, lap: false });
    // Slower, but with a quick last lap.
    const gates = [...run(9200).gates.slice(0, -1), 9200].map((g, i, all) => (i >= all.length - (track.def.checkpoints.length + 1) && i < all.length - 1 ? g : g));
    gates[2 * (track.def.checkpoints.length + 1) - 1] = 6900;
    expect(book.add(run(9200, { gates }), track)).toEqual({ race: false, lap: true });
    expect(kinds(book)).toEqual(['glim race 9000', 'glim lap 9200']);
    expect(book.add(run(8000, { helped: true }), track)).toEqual({ race: true, lap: true });
    expect(book.add(run(9900, { driver: 'kit' }), track)).toEqual({ race: true, lap: true });
    expect(book.add(run(6000), track)).toEqual({ race: true, lap: true });
    expect(kinds(book)).toEqual(['glim helped race lap 8000', 'kit race lap 9900', 'glim race lap 6000']);
  });

  it('keeps a lap from a race that was not finished, and prefers one from this version', () => {
    const book = new GhostBook(memoryStore());
    const each = track.def.checkpoints.length + 1;
    expect(book.add(run(6000, { finished: false, gates: run(9000).gates.slice(0, each + 1) }), track)).toEqual({ race: false, lap: true });
    book.add(run(5000, { sim: SIM_VERSION - 1 }), track);
    expect(book.add(run(9000), track)).toEqual({ race: true, lap: true });
    expect(kinds(book)).toEqual(['glim race lap 9000']);
  });

  it('lets the one longest out of use go when the store is full, and never a record', () => {
    const kept = memoryStore();
    const LIMIT = toCode(solo).length * 3.5;
    const small = { ...kept, setItem(key: string, value: string) {
      const size = [...kept.kept].reduce((sum, [k, v]) => sum + (k === key ? 0 : v.length), value.length);
      if (size > LIMIT) throw new Error('full');
      kept.kept.set(key, value);
    } };
    const store = roomy(small)!;
    const book = new GhostBook(store);
    store.setItem('records', 'x'.repeat(200));
    for (const driver of ['glim', 'kit', 'azure']) book.add(run(9000, { driver }), track);
    book.touch(book.entries[0].id);
    book.add(run(9000, { driver: 'rev' }), track);
    expect(book.entries.map((e) => e.driver)).toEqual(['azure', 'glim', 'rev']);
    for (const e of book.entries) expect(book.open(e.id)?.driver).toBe(e.driver);
    // Something else needs the room.
    store.setItem('records', 'y'.repeat(toCode(solo).length));
    expect(store.getItem('records')?.[0]).toBe('y');
    expect(book.entries.map((e) => e.driver)).toEqual(['glim', 'rev']);
    expect([...kept.kept.keys()].filter((k) => k.startsWith('rouge-racer:ghost:'))).toHaveLength(2);
  });

  it('stays under its own limit, survives junk, and works without a store', () => {
    const store = memoryStore();
    const book = new GhostBook(store, toCode(solo).length * 2.5);
    for (const driver of ['glim', 'kit', 'azure', 'rev']) book.add(run(9000, { driver }), track);
    expect(book.entries.map((e) => e.driver)).toEqual(['azure', 'rev']);
    store.setItem(ghostKey(book.entries[0].id), 'nonsense');
    expect(book.open(book.entries[0].id)).toBeNull();
    expect(book.entries.map((e) => e.driver)).toEqual(['rev']);
    store.setItem(GHOSTS_KEY, '{"a":');
    expect(book.entries).toEqual([]);

    const blocked = () => {
      throw new Error('blocked');
    };
    for (const nowhere of [null, { getItem: blocked, setItem: blocked }]) {
      const memory = new GhostBook(nowhere);
      memory.add(run(9000), track);
      expect(memory.open(memory.entries[0].id)?.steps).toBe(9000);
    }
  });

  it('keeps three of those that others sent, and one of each', () => {
    const book = new GhostBook(memoryStore());
    book.add(run(9000), track);
    for (const steps of [8000, 8100, 8000, 8200, 8300]) book.addShared(run(steps), track);
    expect(kinds(book)).toEqual(['glim race lap 9000', 'glim shared 8000', 'glim shared 8200', 'glim shared 8300']);
    book.clear();
    expect(kinds(book)).toEqual(['glim shared 8000', 'glim shared 8200', 'glim shared 8300']);
    expect(lapsOf(run(9000), track)).toEqual([3000, 3000, 3000]);
  });
});
