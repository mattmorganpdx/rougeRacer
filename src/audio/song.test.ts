import { describe, expect, it } from 'vitest';
import { BPM, SECTIONS, SONG_BARS, SONG_STEPS, STEPS_PER_BAR, STEP_SECONDS, chordAt, midiToHz, noteToMidi, songStep } from './song';

const allSteps = Array.from({ length: SONG_STEPS }, (_, step) => ({ step, notes: songStep(step) }));
const pitched = allSteps.flatMap(({ step, notes }) => notes.filter((n) => n.midi > 0 && n.voice !== 'tom').map((n) => ({ step, ...n })));

describe('note names', () => {
  it('parses naturals, sharps and flats', () => {
    expect(['A4', 'C#5', 'Bb3', 'C4'].map(noteToMidi)).toEqual([69, 73, 58, 60]);
    expect(() => noteToMidi('H2')).toThrow();
  });

  it('tunes A4 to 440 Hz', () => {
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(57)).toBe(220);
  });
});

describe('song data', () => {
  it('is about a lap long at 124 bpm', () => {
    expect(BPM).toBe(124);
    expect(SONG_STEPS * STEP_SECONDS).toBeGreaterThan(55);
    expect(SONG_STEPS * STEP_SECONDS).toBeLessThan(70);
  });

  it('has a full bar in every pattern and a lead line for every chord', () => {
    for (const s of SECTIONS) {
      for (const p of [s.bass, s.arp, s.kick, s.snare, s.hat, s.openHat, s.fill.snare, s.fill.tom]) {
        expect(p, s.name).toHaveLength(STEPS_PER_BAR);
      }
      expect(s.lead, s.name).toHaveLength(s.chords.length);
    }
  });

  it('keeps the lead monophonic', () => {
    let freeAt = 0;
    for (const n of pitched.filter((p) => p.voice === 'lead')) {
      expect(n.step, `lead note at step ${n.step}`).toBeGreaterThanOrEqual(freeAt);
      freeAt = n.step + n.steps;
    }
  });

  it('stays in D minor, raising C to C# only over A7', () => {
    const scale = new Set([2, 4, 5, 7, 9, 10, 0]);
    for (const n of pitched) {
      const pc = n.midi % 12;
      const overA7 = chordAt(n.step).tones.some((t) => t % 12 === 1);
      const ok = overA7 ? pc === 1 || (scale.has(pc) && pc !== 0) : scale.has(pc);
      expect(ok, `${n.voice} ${n.midi} at step ${n.step}`).toBe(true);
    }
  });

  it('lands the lead on a chord tone on beats 1 and 3', () => {
    for (const n of pitched.filter((p) => p.voice === 'lead' && p.step % 8 === 0)) {
      const c = chordAt(n.step);
      const tones = [c.bass, ...c.tones].map((t) => t % 12);
      expect(tones, `lead ${n.midi} at step ${n.step}`).toContain(n.midi % 12);
    }
  });
});

describe('songStep', () => {
  it('loops, in both directions', () => {
    expect(songStep(SONG_STEPS + 5)).toEqual(songStep(5));
    expect(songStep(-1)).toEqual(songStep(SONG_STEPS - 1));
  });

  it('starts one pad chord per bar', () => {
    const pads = allSteps.filter(({ notes }) => notes.some((n) => n.voice === 'pad'));
    expect(pads.map((p) => p.step)).toEqual(Array.from({ length: SONG_BARS }, (_, i) => i * STEPS_PER_BAR));
  });

  it('puts the lead and extra percussion, and nothing else, in the chorus layer', () => {
    const voices = new Set(allSteps.flatMap(({ notes }) => notes.filter((n) => n.layer === 'chorus').map((n) => n.voice)));
    expect([...voices].sort()).toEqual(['clap', 'lead', 'tambourine']);
  });

  it('gives a 3 s Showtime a melody wherever it starts', () => {
    const window = Math.floor(3 / STEP_SECONDS);
    for (let from = 0; from < SONG_STEPS; from++) {
      let leads = 0;
      for (let i = 0; i < window; i++) leads += songStep(from + i).filter((n) => n.voice === 'lead').length;
      expect(leads, `from step ${from}`).toBeGreaterThanOrEqual(4);
    }
  });

  it('plays the tom fill only in the last bar of a section', () => {
    const bars = new Set(allSteps.filter(({ notes }) => notes.some((n) => n.voice === 'tom')).map((s) => Math.floor(s.step / 16) + 1));
    expect([...bars]).toEqual([8, 24, 32]);
  });
});
