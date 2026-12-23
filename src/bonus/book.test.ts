import { expect, it } from 'vitest';
import type { KeyValueStore } from '../race/records';
import { VideoBook } from './book';

const KEY = 'rouge-racer:videos';
const memory = (saved?: string): KeyValueStore => {
  const data = new Map(saved === undefined ? [] : [[KEY, saved]]);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

it('keeps the best grade of each stage across visits', () => {
  const store = memory();
  const book = new VideoBook(store);
  expect(book.grades).toEqual({});
  expect([book.add('one', 'B'), book.add('one', 'C'), book.add('one', 'B'), book.add('one', 'S'), book.add('two', 'C')]).toEqual([true, false, false, true, true]);
  expect(new VideoBook(store).grades).toEqual({ one: 'S', two: 'C' });
});

it('drops what makes no sense', () => {
  for (const junk of ['', 'null', '7', '{oops']) expect(new VideoBook(memory(junk)).grades).toEqual({});
  expect(new VideoBook(memory('{"one":"A","two":"Z","three":3}')).grades).toEqual({ one: 'A' });
});

it('works without a store, and with one that refuses', () => {
  const refuses: KeyValueStore = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('full'); },
  };
  for (const store of [null, refuses]) {
    const book = new VideoBook(store);
    expect(book.add('one', 'A')).toBe(true);
    expect(book.grades).toEqual({ one: 'A' });
  }
});
