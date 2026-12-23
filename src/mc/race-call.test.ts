import { describe, expect, it } from 'vitest';
import type { GameEvents } from '../core/events';
import { ROSTER } from '../race/roster';
import { loadPlayerLines } from './lines';
import { seeded } from './seeded';
import { type TimedEvent, transcribe } from './transcript';

await loadPlayerLines();

const at = <K extends keyof GameEvents>(t: number, type: K, payload: GameEvents[K]) => ({ t, type, payload }) as TimedEvent;
const place = (t: number, position: number, previous: number, rival: string | null) =>
  at(t, 'position', { position, previous, total: 9, rival });
const gate = (t: number, index: number) => at(t, 'checkpoint', { index, bonus: 21 });

/**
 * Ninth to third: six passes, two contacts, a place lost to Razz and won back. Times are seconds from GO. It was written
 * for Glim; as anyone else, she takes that driver's part in it.
 */
const scriptedRace = (player: string): TimedEvent[] => {
  const as = (id: string) => (id === player ? 'glim' : id);
  return [
    at(-3, 'gridReset', { player }),
    at(-3, 'phase', { phase: 'countdown', previous: 'select' }),
    at(-3, 'countdown', { n: 3 }),
    at(0, 'phase', { phase: 'racing', previous: 'countdown' }),
    at(0, 'raceStart', {}),
    at(7, 'driftStart', {}),
    at(8.4, 'driftEnd', { duration: 1.4 }),
    place(14, 8, 9, as('kit')),
    gate(20, 0),
    at(27, 'contact', { a: player, b: as('squall'), speed: 7.2, by: as('squall') }),
    place(27.4, 7, 8, as('squall')),
    at(38, 'glamFull', {}),
    at(40, 'showtimeStart', {}),
    place(41.5, 6, 7, as('shay')),
    place(42.6, 5, 6, as('cortina')),
    at(43, 'showtimeEnd', {}),
    gate(48, 1),
    at(66, 'lap', { lap: 1, lapTime: 66, best: false, fastest: false, final: false }),
    gate(66, 2),
    place(78, 4, 5, as('rev')),
    gate(85, 0),
    at(96, 'contact', { a: player, b: as('moxie'), speed: 9.4, by: player }),
    place(103, 3, 4, as('moxie')),
    gate(108, 1),
    at(113, 'glamFull', {}),
    at(115, 'showtimeStart', {}),
    at(118, 'showtimeEnd', {}),
    at(128, 'lap', { lap: 2, lapTime: 62, best: true, fastest: true, final: false }),
    gate(128, 2),
    at(141, 'wallHit', { speed: 13 }),
    place(147, 4, 3, as('razz')),
    gate(152, 0),
    place(163, 3, 4, as('razz')),
    gate(171, 1),
    at(184, 'racerFinish', { id: as('azure'), position: 1, time: 184 }),
    at(190, 'racerFinish', { id: player, position: 3, time: 190 }),
    at(190, 'lap', { lap: 3, lapTime: 62, best: false, fastest: false, final: true }),
    at(190, 'raceFinish', { totalTime: 190, bestLap: 62, record: false, position: 3, total: 9 }),
    at(190, 'phase', { phase: 'results', previous: 'racing' }),
  ];
};

describe.each(ROSTER.map((d) => d.id))('a whole race as %s', (player) => {
  const calls = Array.from({ length: 20 }, (_, seed) => transcribe(scriptedRace(player), { total: 9, random: seeded(seed) }));

  it('calls every pass, bump and landmark in the scripted race, whatever lines come up', () => {
    for (const spoken of calls) {
      const said = spoken.map((l) => l.category).filter((c, i, a) => c !== a[i - 1]);
      expect(said).toEqual([
        'countdown', 'raceStart', 'firstDrift', 'overtake', 'checkpoint', 'contact', 'overtake', 'glamFull', 'showtime',
        'overtake', 'checkpoint', 'lapComplete', 'overtake', 'checkpoint', 'contact', 'topThree', 'checkpoint', 'glamFull',
        'showtime', 'bestLap', 'finalLap', 'wallHit', 'overtaken', 'checkpoint', 'overtake', 'checkpoint', 'rivalWin',
        'finish',
      ]);
    }
  });

  it('never repeats a line, and leaves some silence', () => {
    for (const spoken of calls) {
      const texts = spoken.map((l) => l.text);
      expect(new Set(texts).size).toBe(texts.length);
      const talking = spoken.reduce((sum, l) => sum + l.duration, 0);
      expect(talking / 190).toBeLessThan(0.7);
    }
  });
});
