import { describe, expect, it } from 'vitest';
import { atNight, compose, midiToHz, noteToMidi, pitchClass, type Song, type SongNote, STEPS_PER_BAR } from './song';
import { SONGS, songFor } from './songs';
import { VIDEO_SONGS } from './songs/videos';
import { boardwalk } from './songs/boardwalk';

const allSteps = (song: Song) => Array.from({ length: song.steps }, (_, step) => ({ step, notes: song.notesAt(step) }));
const voiced = (song: Song, pick: (n: SongNote) => boolean) => allSteps(song).flatMap(({ step, notes }) => notes.filter(pick).map((n) => ({ step, ...n })));
const isPitched = (n: SongNote) => n.midi > 0 && n.voice !== 'tom';
const leadOf = (song: Song) => voiced(song, (n) => n.voice === 'lead');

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

/** What the game counts on in any song. */
describe.each(Object.entries({ ...SONGS, ...VIDEO_SONGS }))('the song %s', (_, song) => {
  it('is long enough not to wear thin, and loops in both directions', () => {
    expect(song.steps * song.stepSeconds).toBeGreaterThan(40);
    expect(song.stepSeconds).toBeCloseTo(15 / song.bpm);
    expect(song.notesAt(song.steps + 5)).toEqual(song.notesAt(5));
    expect(song.notesAt(-1)).toEqual(song.notesAt(song.steps - 1));
  });

  it('keeps the lead monophonic', () => {
    let freeAt = 0;
    for (const n of leadOf(song)) {
      expect(n.step, `lead note at step ${n.step}`).toBeGreaterThanOrEqual(freeAt);
      freeAt = n.step + n.steps;
    }
  });

  it('lands the lead on a chord tone on beats 1 and 3', () => {
    for (const n of leadOf(song).filter((p) => p.step % 8 === 0)) {
      const c = song.chordAt(n.step);
      expect([c.bass, ...c.tones].map((t) => t % 12), `lead ${n.midi} at step ${n.step}`).toContain(n.midi % 12);
    }
  });

  it('gives a 3 s Showtime a melody wherever it starts', () => {
    const window = Math.floor(3 / song.stepSeconds);
    for (let from = 0; from < song.steps; from++) {
      let leads = 0;
      for (let i = 0; i < window; i++) leads += song.notesAt(from + i).filter((n) => n.voice === 'lead' && n.layer === 'chorus').length;
      expect(leads, `from step ${from}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('is the same song at night, a little lower', () => {
    const night = atNight(song);
    const shift = -2;
    expect(night.steps).toBe(song.steps);
    expect((pitchClass(night.key.tonic) - pitchClass(song.key.tonic) + 12) % 12).toBe(12 + shift);
    const pitches = (s: Song) => voiced(s, isPitched).map((n) => n.midi);
    expect(pitches(night)).toEqual(pitches(song).map((m) => m + shift));
    expect(night.chordAt(40).bass).toBe(song.chordAt(40).bass + shift);
  });
});

describe('songFor', () => {
  it('gives the same object for the same track, and says so when there is no such song', () => {
    expect(songFor({ song: 'boardwalk' })).toBe(boardwalk);
    expect(songFor({ song: 'boardwalk', night: true })).toBe(songFor({ song: 'boardwalk', night: true }));
    expect(songFor({ song: 'boardwalk', night: true })).not.toBe(boardwalk);
    expect(() => songFor({ song: 'humming' })).toThrow(/humming/);
  });
});

describe('Neon Tide', () => {
  it('is about a lap long at 124 bpm', () => {
    expect(boardwalk.bpm).toBe(124);
    expect(boardwalk.steps * boardwalk.stepSeconds).toBeGreaterThan(55);
    expect(boardwalk.steps * boardwalk.stepSeconds).toBeLessThan(70);
  });

  it('stays in D minor, raising C to C# only over A7', () => {
    const scale = new Set([2, 4, 5, 7, 9, 10, 0]);
    for (const n of voiced(boardwalk, isPitched)) {
      const pc = n.midi % 12;
      const overA7 = boardwalk.chordAt(n.step).tones.some((t) => t % 12 === 1);
      const ok = overA7 ? pc === 1 || (scale.has(pc) && pc !== 0) : scale.has(pc);
      expect(ok, `${n.voice} ${n.midi} at step ${n.step}`).toBe(true);
    }
  });
});

describe('compose', () => {
  const steps = allSteps(boardwalk);

  it('starts one pad chord per bar', () => {
    const pads = steps.filter(({ notes }) => notes.some((n) => n.voice === 'pad'));
    expect(pads.map((p) => p.step)).toEqual(Array.from({ length: 32 }, (_, i) => i * STEPS_PER_BAR));
  });

  it('puts the lead and extra percussion, and nothing else, in the chorus layer', () => {
    const voices = new Set(voiced(boardwalk, (n) => n.layer === 'chorus').map((n) => n.voice));
    expect([...voices].sort()).toEqual(['clap', 'lead', 'tambourine']);
  });

  it('plays the tom fill only in the last bar of a section', () => {
    const bars = new Set(voiced(boardwalk, (n) => n.voice === 'tom').map((n) => Math.floor(n.step / 16) + 1));
    expect([...bars]).toEqual([8, 24, 32]);
  });

  it('refuses a pattern that is not a bar long', () => {
    expect(() => compose({ title: 'Short', key: { tonic: 'C', mode: 'major' }, bpm: 120, sections: [], clap: '', tambourine: '' })).not.toThrow();
    const section = {
      name: 'a', chords: [boardwalk.chordAt(0)], lead: ['0:C5:4'], bass: 'R', arp: '0', kick: 'X', snare: 'X', hat: 'x', openHat: '.', fill: { snare: '.', tom: '.' },
    };
    expect(() => compose({ title: 'Short', key: { tonic: 'C', mode: 'major' }, bpm: 120, sections: [section], clap: '', tambourine: '' })).toThrow(/Short, a/);
  });
});
