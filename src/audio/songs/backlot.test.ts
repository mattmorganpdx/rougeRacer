import { describe, expect, it } from 'vitest';
import { type SongNote, STEPS_PER_BAR } from '../song';
import { backlot } from './backlot';

const notes = Array.from({ length: backlot.steps }, (_, step) => backlot.notesAt(step).map((n) => ({ step, ...n }))).flat();
const pitched = notes.filter((n: SongNote) => n.midi > 0 && n.voice !== 'tom');
const section = (step: number) => Math.floor(step / (8 * STEPS_PER_BAR));

describe('Roll Titles', () => {
  it('is quick, and about a lap long', () => {
    expect(backlot.bpm).toBeGreaterThan(130);
    expect(backlot.steps * backlot.stepSeconds).toBeGreaterThan(50);
    expect(backlot.steps * backlot.stepSeconds).toBeLessThan(65);
  });

  it('is in F, and goes up to B flat for the titles', () => {
    const outside = (tonic: number) => {
      const scale = new Set([0, 2, 4, 5, 7, 9, 11].map((n) => (n + tonic) % 12));
      return [0, 1, 2, 3].map((k) => {
        const here = pitched.filter((n) => section(n.step) === k);
        return here.filter((n) => !scale.has(n.midi % 12)).length / here.length;
      });
    };
    const [F, Bb] = [outside(5), outside(10)];
    for (const k of [0, 2]) expect(F[k], `section ${k}`).toBeLessThan(Bb[k]);
    for (const k of [1, 3]) expect(Bb[k], `section ${k}`).toBeLessThan(F[k]);
  });

  it('has horns stabbing chords under the tune in every bar', () => {
    const horns = notes.filter((n) => n.voice === 'brass');
    expect(new Set(horns.map((n) => Math.floor(n.step / STEPS_PER_BAR))).size).toBe(32);
    for (const n of horns) {
      expect(n.layer).toBe('base');
      expect(n.steps).toBeLessThan(4);
      expect(backlot.chordAt(n.step).tones.map((t) => t % 12)).toContain(n.midi % 12);
    }
  });
});
