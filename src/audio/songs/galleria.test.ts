import { describe, expect, it } from 'vitest';
import { STINGER_NAMES, stingersFor } from '../stingers';
import { galleria } from './galleria';

const G_MAJOR = new Set([7, 9, 11, 0, 2, 4, 6]);
const [C, C_SHARP] = [0, 1];
const steps = Array.from({ length: galleria.steps }, (_, step) => ({ step, notes: galleria.notesAt(step) }));

describe('Everything Must Go', () => {
  it('is about a lap long and quicker than the seaside', () => {
    expect(galleria.bpm).toBeGreaterThan(135);
    expect(galleria.steps * galleria.stepSeconds).toBeGreaterThan(48);
    expect(galleria.steps * galleria.stepSeconds).toBeLessThan(58);
  });

  it('stays in G major, raising C to C# only over A7', () => {
    for (const { step, notes } of steps) {
      const overA7 = galleria.chordAt(step).tones.some((t) => t % 12 === C_SHARP);
      for (const n of notes.filter((p) => p.midi > 0 && p.voice !== 'tom')) {
        const pc = n.midi % 12;
        expect(overA7 ? pc === C_SHARP || (G_MAJOR.has(pc) && pc !== C) : G_MAJOR.has(pc), `${n.voice} ${n.midi} at step ${step}`).toBe(true);
      }
    }
  });

  it('claps on two and four all the way through, Showtime or not', () => {
    for (const { step, notes } of steps.filter((s) => s.step % 8 === 4)) {
      expect(notes.some((n) => n.voice === 'clap' && n.layer === 'base'), `step ${step}`).toBe(true);
    }
  });

  it('has a win fanfare that ends on its own chord', () => {
    const { win } = stingersFor(galleria.key);
    expect(STINGER_NAMES).toContain('win');
    const last = Math.max(...win.notes.map((n) => n.at));
    for (const n of win.notes.filter((p) => p.at === last)) expect([7, 11, 2]).toContain(n.midi % 12);
  });
});
