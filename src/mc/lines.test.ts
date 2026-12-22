import { describe, expect, it } from 'vitest';
import { RIVALS, ROSTER } from '../race/roster';
import { lineDuration } from './commentary';
import { fillLine, LINES, MAX_LINE_LENGTH } from './lines';
import type { McLine } from './types';

/** Slots a race only visits now and then, or shares out among several sets, get by on fewer. */
const minimumBeats = (slot: string): number => {
  if (slot.startsWith('overtake')) return 5;
  return /\.|^(lead|topThree|lastPlace|contact|rival)/.test(slot) ? 4 : 6;
};
/** The longest name, place and speed that can come up. */
const longest = (line: McLine): McLine => ({ ...line, text: fillLine(line.text, { rival: 'cortina', place: 7, speed: 60 }) });

describe('line bank', () => {
  const all = Object.entries(LINES);

  it.each(all)('%s has enough beats, some with a reply', (slot, beats) => {
    expect(beats.length).toBeGreaterThanOrEqual(minimumBeats(slot));
    if (!slot.startsWith('countdown')) expect(beats.some((b) => b.length === 2)).toBe(true);
    expect(beats.some((b) => b.length === 1)).toBe(true);
  });

  it('keeps every line short enough to read at speed', () => {
    const tooLong = all.flatMap(([, beats]) => beats.flat()).map(longest).filter((l) => l.text.length > MAX_LINE_LENGTH);
    expect(tooLong).toEqual([]);
  });

  it('never writes the same line twice', () => {
    const texts = all.flatMap(([, beats]) => beats.flat().map((l) => l.text));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('fits every countdown beat inside the three-second lights', () => {
    for (const beat of [...LINES.countdown, ...LINES['countdown.grid'], ...LINES['countdown.retry']]) {
      const total = beat.reduce((sum, l, i) => sum + lineDuration(l, i === beat.length - 1), 0);
      expect(total).toBeLessThan(3);
    }
  });

  it('has lines of its own for every rival, and names whoever they are about', () => {
    for (const { id, name, band } of RIVALS) {
      const slots = [`overtake.${id}`, `overtaken.${id}`, ...(band === 'misfires' ? [`contact.${id}`] : [])];
      for (const slot of slots) {
        const beats = LINES[slot as keyof typeof LINES];
        expect(beats, slot).toBeDefined();
        const named = beats.filter((b) => b.some((l) => l.text.toUpperCase().includes(name.toUpperCase())));
        expect(named.length, slot).toBeGreaterThanOrEqual(beats.length - 1);
      }
    }
  });

  it('counts the field as it is: the lines have it in words', () => {
    // "Nine cars", "eight ahead", "four Misfires", "five Lumigrams". A different field needs different lines.
    expect(ROSTER).toHaveLength(9);
    expect(ROSTER.filter((d) => d.band === 'misfires')).toHaveLength(4);
  });

  it('only uses the facts each kind of line is given', () => {
    const allowed = (slot: string): string[] => {
      if (slot.startsWith('contact')) return ['rival', 'speed'];
      if (slot.startsWith('rivalWin')) return ['rival'];
      if (slot === 'rivalHome' || slot === 'leadLost.misfires') return ['rival', 'place'];
      if (/^(overtake|overtaken|topThree|leadLost|lastPlace|newRecord\.beaten)$|^(finish|timeUp)\./.test(slot)) return ['place'];
      return [];
    };
    for (const [slot, beats] of all) {
      const used = beats.flat().flatMap((l) => [...l.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
      expect(allowed(slot), slot).toEqual(expect.arrayContaining(used));
    }
  });
});
