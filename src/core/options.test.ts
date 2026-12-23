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
  options.cycleStory();
  expect(new Options(store, true)).toMatchObject({ reducedFlashing: false, timing: 20, story: 'all' });
});

it('keeps the timing within reason and drops junk', () => {
  const options = new Options();
  options.adjustTiming(10_000);
  expect(options.timing).toBe(MOST_TIMING);
  for (const junk of ['', 'null', '{oops', '{"timing":9999,"reducedFlashing":"yes","story":"some"}']) expect(new Options(memory(junk))).toMatchObject({ timing: 0, reducedFlashing: false, story: 'new' });
});

it('goes round the choices of story', () => {
  const options = new Options();
  const seen = [options.story];
  for (let i = 0; i < 3; i++) {
    options.cycleStory();
    seen.push(options.story);
  }
  expect(seen).toEqual(['new', 'all', 'off', 'new']);
});
