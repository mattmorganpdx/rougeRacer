import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { lineDuration } from './commentary';
import { fillLine, LINES, linesFor, MAX_LINE_LENGTH, PLAYER_LINES } from './lines';
import type { McLine } from './types';

/** Slots a race only visits now and then, or shares out among several sets, get by on fewer. */
const minimumBeats = (slot: string): number => {
  if (slot.startsWith('overtake')) return 5;
  return /\.|^(lead|topThree|lastPlace|contact|rival)/.test(slot) ? 4 : 6;
};
/** The longest name, place and speed that can come up. */
const longest = (line: McLine): McLine => ({ ...line, text: fillLine(line.text, { rival: 'cortina', place: 7, speed: 60 }) });

describe('line bank', () => {
  // The bank was written for Glim; the other eight get by on what is true of anyone, plus whatever is theirs.
  const all = Object.entries(linesFor('glim'));
  const written = [LINES, ...Object.values(PLAYER_LINES)].flatMap((bank) => Object.values(bank).flat());

  it.each(all.filter(([slot]) => !slot.endsWith('.glim')))('%s has enough beats, some with a reply', (slot, beats) => {
    expect(beats.length).toBeGreaterThanOrEqual(minimumBeats(slot));
    if (!slot.startsWith('countdown')) expect(beats.some((b) => b.length === 2)).toBe(true);
    expect(beats.some((b) => b.length === 1)).toBe(true);
  });

  it('keeps every line short enough to read at speed', () => {
    const tooLong = written.flat().map(longest).filter((l) => l.text.length > MAX_LINE_LENGTH);
    expect(tooLong).toEqual([]);
  });

  it('never writes the same line twice', () => {
    const texts = written.flat().map((l) => l.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('fits every countdown beat inside the three-second lights', () => {
    for (const beat of [...LINES.countdown, ...LINES['countdown.grid'], ...LINES['countdown.retry']]) {
      const total = beat.reduce((sum, l, i) => sum + lineDuration(l, i === beat.length - 1), 0);
      expect(total).toBeLessThan(3);
    }
  });

  it.each(ROSTER.map((d) => d.id))('has a choice of lines in every set with %s as the player', (id) => {
    for (const [slot, beats] of Object.entries(linesFor(id))) expect(beats.length, slot).toBeGreaterThanOrEqual(2);
  });

  it('keeps lines that name the player to that player', () => {
    // Off the track Rex talks about her whoever is racing, and she has sets of her own as a rival.
    const general = Object.entries(LINES).filter(([slot]) => slot !== 'titleIdle' && !slot.endsWith('.glim'));
    for (const [slot, beats] of general) for (const { text } of beats.flat()) expect(text, slot).not.toMatch(/glim\b/i);
    for (const id of Object.keys(PLAYER_LINES)) expect(ROSTER.map((d) => d.id)).toContain(id);
  });

  it('has lines of its own for every rival, and names whoever they are about', () => {
    for (const { id, name, band } of ROSTER) {
      const slots = [`overtake.${id}`, `overtaken.${id}`, ...(band === 'misfires' ? [`contact.${id}`] : [])];
      for (const slot of slots) {
        const beats = linesFor('glim')[slot as keyof typeof LINES];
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
