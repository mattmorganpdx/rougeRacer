import { describe, expect, it } from 'vitest';
import { findDriver, ROSTER, rivalsOf } from '../race/roster';
import { lineDuration } from './commentary';
import { fillLine, LINES, linesFor, MAX_LINE_LENGTH } from './lines';
import { BAND_LINES } from './lines-bands';
import { PLAYER_LINES } from './lines-players';
import { PRESENCE_LINES } from './lines-presence';
import type { McBank, McBeat, McLine, McSlot } from './types';

const IDS = ROSTER.map((d) => d.id);
/** The longest name, place, speed and livery that can come up. */
const longest = (line: McLine): McLine => ({
  ...line,
  text: fillLine(line.text, { rival: 'cortina', place: 7, speed: 60, driver: 'cortina', livery: 'Sixteen lettersx' }),
});
const entries = (bank: McBank) => Object.entries(bank) as [McSlot, McBeat[]][];
/** The sets that can come up with this player: nobody is their own rival. */
const reachable = (player: string, field: boolean) =>
  entries(linesFor(player, field)).filter(([slot]) => slot.split('.')[1] !== player);

/** What each driver is owed lines of their own for. */
const MOMENTS: McSlot[] = [
  'countdown.pick', 'raceStart', 'firstDrift', 'showtime', 'lead', 'finish.win', 'finish.podium', 'lastPlace', 'timeUp',
];

describe('line bank', () => {
  const banks: McBank[] = [LINES, ...Object.values(BAND_LINES), ...Object.values(PLAYER_LINES), ...Object.values(PRESENCE_LINES)];
  const written = banks.flatMap((bank) => entries(bank));
  const lines = written.flatMap(([, beats]) => beats.flat());

  describe.each(IDS)('with %s as the player', (id) => {
    it('has at least three beats in every set a race in the field can reach, some with a reply', () => {
      for (const [slot, beats] of reachable(id, true)) {
        expect(beats.length, slot).toBeGreaterThanOrEqual(3);
        if (!slot.startsWith('countdown')) expect(beats.some((b) => b.length === 2), slot).toBe(true);
      }
    });

    it('has something for every set alone on the road', () => {
      for (const [slot, beats] of reachable(id, false)) expect(beats.length, slot).toBeGreaterThanOrEqual(2);
    });

    it('has three or more of their own for each big moment', () => {
      for (const slot of MOMENTS) expect(PLAYER_LINES[id][slot]?.length ?? 0, slot).toBeGreaterThanOrEqual(3);
    });

    it('shares their start and time-up lines with the sets the field uses', () => {
      const all = linesFor(id, true);
      expect(all['raceStart.field']).toEqual(expect.arrayContaining(PLAYER_LINES[id].raceStart!));
      for (const slot of ['timeUp.podium', 'timeUp.midfield', 'timeUp.last'] as const) {
        expect(all[slot]).toEqual(expect.arrayContaining(PLAYER_LINES[id].timeUp!));
      }
    });

    it('takes the side of the Lumigrams, and tells a bandmate from the opposition', () => {
      const { band } = findDriver(id)!;
      const all = linesFor(id, true);
      const heard = new Set(Object.values(all).flat());
      for (const [side, bank] of Object.entries(BAND_LINES)) {
        for (const beat of Object.values(bank).flat()) expect(heard.has(beat), beat[0].text).toBe(side === band);
      }
      for (const rival of rivalsOf(id)) {
        expect(all[`overtake.${rival.id}` as McSlot]).toEqual(
          expect.arrayContaining(BAND_LINES[band][`overtake.${rival.band}`] ?? []),
        );
      }
    });

    it('never uses the lines of another player', () => {
      const heard = new Set(Object.values(linesFor(id, true)).flat());
      for (const other of IDS.filter((o) => o !== id)) {
        for (const beat of Object.values(PLAYER_LINES[other]).flat()) expect(heard.has(beat), beat[0].text).toBe(false);
      }
    });

    it('only has Rex miss Jess when Glim is in the race', () => {
      const gags = Object.values(PRESENCE_LINES.glim).flat();
      const heard = (field: boolean) => new Set(Object.values(linesFor(id, field)).flat());
      for (const beat of gags) {
        expect(heard(true).has(beat)).toBe(true);
        expect(heard(false).has(beat)).toBe(id === 'glim');
      }
    });
  });

  it('keeps talk of Glim and Jess to where it can be true', () => {
    const elsewhere = [LINES, ...Object.values(BAND_LINES), ...IDS.filter((id) => id !== 'glim').map((id) => PLAYER_LINES[id])];
    for (const [slot, beats] of elsewhere.flatMap(entries)) {
      // Off the track Rex talks about her whoever is racing, and she has sets of her own as a rival.
      if (slot === 'titleIdle' || slot.endsWith('.glim')) continue;
      for (const { text } of beats.flat()) expect(text, slot).not.toMatch(/\b(glim|jess)\b/i);
    }
  });

  it('never calls the player "she" where it could be anyone', () => {
    const she = ['titleIdle', ...ROSTER.map((d) => `.${d.id}`)];
    for (const [slot, beats] of [LINES, ...Object.values(BAND_LINES)].flatMap(entries)) {
      if (she.some((s) => slot.endsWith(s))) continue;
      for (const { text } of beats.flat()) expect(text, slot).not.toMatch(/\b(she|her|hers|herself|he's a|his car)\b/i);
    }
  });

  it('keeps SYNTHIA serene: no exclamation marks and no contractions', () => {
    for (const { who, text } of lines) if (who === 'synthia') expect(text).not.toMatch(/!|n't\b|'(re|ll|ve|m)\b/);
  });

  it('keeps every line short enough to read at speed', () => {
    expect(lines.map(longest).filter((l) => l.text.length > MAX_LINE_LENGTH)).toEqual([]);
  });

  it('never writes the same line twice', () => {
    const seen = new Set<string>();
    expect(lines.map((l) => l.text).filter((t) => seen.size === seen.add(t).size)).toEqual([]);
  });

  it('fits every countdown beat inside the three-second lights', () => {
    const long = written
      .filter(([slot]) => slot.startsWith('countdown'))
      .flatMap(([, beats]) => beats)
      .filter((beat) => beat.reduce((sum, l, i) => sum + lineDuration(l, i === beat.length - 1), 0) >= 3);
    expect(long).toEqual([]);
  });

  it('names whoever the sets about one rival are about', () => {
    for (const { id, name, band } of ROSTER) {
      const slots = [`overtake.${id}`, `overtaken.${id}`, ...(band === 'misfires' ? [`contact.${id}`] : [])];
      for (const slot of slots) {
        const beats = LINES[slot as McSlot];
        expect(beats, slot).toBeDefined();
        const named = beats.filter((b) => b.some((l) => l.text.toUpperCase().includes(name.toUpperCase())));
        expect(named.length, slot).toBeGreaterThanOrEqual(beats.length - 1);
      }
    }
  });

  it('counts the field as it is, whoever is picked: the lines have it in words', () => {
    // "Nine cars", "eight ahead", "four Misfires, four bandmates", "five Lumigrams, three Misfires". A different
    // field needs different lines.
    for (const { id, band } of ROSTER) {
      const count = (b: string) => rivalsOf(id).filter((d) => d.band === b).length;
      expect([count('lumigrams'), count('misfires')]).toEqual(band === 'misfires' ? [5, 3] : [4, 4]);
    }
  });

  it('fits every livery there is into the lines about a new one', () => {
    for (const { id, liveries } of ROSTER) {
      for (const { name } of liveries) {
        for (const { text } of LINES.unlock.flat()) expect(fillLine(text, { driver: id, livery: name }).length).toBeLessThanOrEqual(MAX_LINE_LENGTH);
      }
    }
  });

  it('only uses the facts each kind of line is given', () => {
    const allowed = (slot: string): string[] => {
      if (slot === 'unlock') return ['driver', 'livery'];
      if (slot.startsWith('contact')) return ['rival', 'speed'];
      if (slot.startsWith('rivalWin')) return ['rival'];
      if (slot === 'rivalHome' || slot === 'leadLost.misfires' || /^overtaken?\./.test(slot)) return ['rival', 'place'];
      if (/^(overtake|overtaken|topThree|lead|leadLost|lastPlace|newRecord\.beaten)$|^(finish|timeUp)\./.test(slot)) return ['place'];
      return [];
    };
    for (const [slot, beats] of written) {
      const used = beats.flat().flatMap((l) => [...l.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
      expect(allowed(slot), slot).toEqual(expect.arrayContaining(used));
    }
  });
});
