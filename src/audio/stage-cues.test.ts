import { describe, expect, it } from 'vitest';
import { LAYERS } from '../bonus';
import { mixFor } from './mix';
import { rewindme } from './songs/rewindme';
import { softfocus } from './songs/softfocus';
import { bandFor, gateStinger, hasTune, heldNote } from './stage-cues';

describe('the band of a bonus stage', () => {
  it('starts with the drums, grows by a layer at a time, and ends with the whole of the song', () => {
    const sizes = Array.from({ length: LAYERS }, (_, n) => bandFor(n).size);
    expect([...bandFor(0)]).toEqual(['kick', 'hat']);
    for (let n = 1; n < LAYERS; n++) expect(sizes[n]).toBeGreaterThan(sizes[n - 1]);
    for (const song of [softfocus, rewindme]) {
      const voices = Array.from({ length: song.steps }, (_, step) => song.notesAt(step)).flat().filter((n) => n.layer === 'base').map((n) => n.voice);
      for (const voice of voices) expect(bandFor(LAYERS).has(voice), voice).toBe(true);
    }
  });

  it('has the tune last, and all of it only for Showtime', () => {
    expect(Array.from({ length: LAYERS + 1 }, (_, n) => hasTune(n)).indexOf(true)).toBe(LAYERS);
    const chorus = (showtime: boolean, tune: boolean) => mixFor('bonus', false, showtime, tune).chorus;
    expect([chorus(false, false), chorus(true, false), chorus(true, true)]).toEqual([0, 1, 1]);
    expect(chorus(false, true)).toBeGreaterThan(0);
    expect(chorus(false, true)).toBeLessThan(1);
  });
});

it('plays gates and held notes out of the chord they are on', () => {
  for (const song of [softfocus, rewindme]) {
    for (let step = 0; step < song.steps; step += 7) {
      const classes = song.chordAt(step).tones.map((t) => t % 12);
      for (const lane of [-2, -1, 0, 1, 2]) for (const { midi } of gateStinger(song, step, lane, 'perfect').notes) expect(classes).toContain(midi % 12);
      expect(classes).toContain(heldNote(song, step) % 12);
    }
  }
});
