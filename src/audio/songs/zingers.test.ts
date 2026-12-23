import { describe, expect, it } from 'vitest';
import { GLAMOUR_PRIX } from '../../race/glamour-prix';
import { stopsOf } from '../../race/tour';
import { songFor, SONGS } from '.';
import { LOOP, zingers } from './zingers';

const steps = Array.from({ length: zingers.steps }, (_, step) => ({ step, notes: zingers.notesAt(step) }));

describe('Both Sides of It', () => {
  it('is about a lap long', () => {
    expect(zingers.steps * zingers.stepSeconds).toBeGreaterThan(55);
    expect(zingers.steps * zingers.stepSeconds).toBeLessThan(65);
  });

  it('keeps out of the way of the bar with its loop, Showtime or not', () => {
    for (const { step, notes } of steps) {
      expect(notes.some((n) => n.voice === 'tambourine' && n.layer === 'base'), `step ${step}`).toBe(step % LOOP === 0);
    }
  });

  it('has chords that nobody else would put in E minor', () => {
    const scale = new Set([4, 6, 7, 9, 11, 0, 2]);
    const strange = steps.filter(({ step }) => step % 16 === 0 && zingers.chordAt(step).tones.some((t) => !scale.has(t % 12)));
    expect(strange.length).toBeGreaterThan(8);
    expect(strange.length).toBeLessThan(zingers.steps / 16 / 2 + 6);
  });

  it('is there for every stop that asks for a song', () => {
    const asked = stopsOf(GLAMOUR_PRIX).flatMap((s) => s.song ?? []);
    expect(asked).toEqual(['zingers']);
    for (const id of asked) {
      expect(SONGS).toHaveProperty(id);
      expect(songFor({ song: id, night: true }).title).toBe(zingers.title);
    }
  });
});
