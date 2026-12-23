import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from './records';
import { VenueLog } from './venue-log';

const memory = (saved: Record<string, string> = {}): KeyValueStore => {
  const data = new Map(Object.entries(saved));
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
};

describe('VenueLog', () => {
  it('remembers what was done on each track, and never forgets a win', () => {
    const store = memory();
    const log = new VenueLog(['a', 'a:night'], store);
    expect(log.marks).toEqual({});
    log.add('a', ['finish', 'win']);
    log.add('a:night', ['finish']);
    log.add('a', ['finish']);
    expect(log.marks).toEqual({ a: ['finish', 'win'], 'a:night': ['finish'] });
    expect(new VenueLog(['a', 'a:night'], store).marks).toEqual(log.marks);
  });

  it('is another object only when something was added', () => {
    const log = new VenueLog(['a']);
    const { marks } = log;
    log.add('a', ['finish']);
    expect(log.marks).not.toBe(marks);
    const after = log.marks;
    log.add('a', ['finish']);
    expect(log.marks).toBe(after);
  });

  it('takes a race time from an older save as a finish, whatever the layout was', () => {
    const store = memory({
      'rouge-racer:records:a': '{"layout":"1m x9","bestLap":58.2,"bestTotal":179.4}',
      'rouge-racer:records:b': '{"layout":"3077m x3","bestLap":58.2,"bestTotal":null}',
      'rouge-racer:records:c': 'nonsense',
    });
    expect(new VenueLog(['a', 'b', 'c', 'd'], store).marks).toEqual({ a: ['finish'] });
  });

  it('carries over what was kept under the old name, until there is something under the new one', () => {
    const store = memory({ 'rouge-racer:tour': '{"a":["finish","win"]}' });
    const log = new VenueLog(['a', 'b'], store);
    expect(log.marks).toEqual({ a: ['finish', 'win'] });
    log.add('b', ['finish']);
    expect(new VenueLog(['a', 'b'], store).marks).toEqual({ a: ['finish', 'win'], b: ['finish'] });
  });

  it('works without a store that works, and with nonsense in it', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const log = new VenueLog(['a'], { getItem: blocked, setItem: blocked });
    log.add('a', ['finish']);
    expect(log.marks).toEqual({ a: ['finish'] });
    for (const saved of ['nonsense', 'null', '7', '{"a":"win"}', '{"a":["gold"]}']) expect(new VenueLog(['a'], memory({ 'rouge-racer:venue-log': saved })).marks, saved).toEqual({});
  });
});
