import { expect, it } from 'vitest';
import type { KeyValueStore } from '../race/records';
import { MOST_TIMING, Options } from './options';

const memory = (saved: string | null = null): KeyValueStore => ({ getItem: () => saved, setItem: (_, v) => void (saved = v) });

it('goes by what the browser says until the player says otherwise, and remembers that', () => {
  const store = memory();
  expect([new Options(store).reducedFlashing, new Options(store, true).reducedFlashing]).toEqual([false, true]);
  const options = new Options(store, true);
  options.toggleFlashing();
  options.adjustTiming(30);
  options.adjustTiming(-10);
  expect(new Options(store, true)).toMatchObject({ reducedFlashing: false, timing: 20 });
});

it('keeps the timing within reason and drops junk', () => {
  const options = new Options();
  options.adjustTiming(10_000);
  expect(options.timing).toBe(MOST_TIMING);
  for (const junk of ['', 'null', '{oops', '{"timing":9999,"reducedFlashing":"yes"}']) expect(new Options(memory(junk))).toMatchObject({ timing: 0, reducedFlashing: false });
});
