import { expect, it } from 'vitest';
import { boardwalk } from './boardwalk';
import { laserpeak } from './laserpeak';

it('is slower than the boardwalk, and about a lap long', () => {
  expect(laserpeak.bpm).toBeLessThan(boardwalk.bpm - 15);
  expect(laserpeak.steps * laserpeak.stepSeconds).toBeGreaterThan(65);
  expect(laserpeak.steps * laserpeak.stepSeconds).toBeLessThan(85);
});

it('stays in F sharp minor, raising E only over the C sharp seventh', () => {
  const scale = new Set([6, 8, 9, 11, 1, 2, 4]);
  for (let step = 0; step < laserpeak.steps; step++) {
    const raised = laserpeak.chordAt(step).tones.some((t) => t % 12 === 5);
    for (const { voice, midi } of laserpeak.notesAt(step)) {
      if (!midi || voice === 'tom') continue;
      const pc = midi % 12;
      expect(raised ? pc === 5 || (scale.has(pc) && pc !== 4) : scale.has(pc), `${voice} ${midi} at step ${step}`).toBe(true);
    }
  }
});
