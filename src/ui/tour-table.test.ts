import { describe, expect, it } from 'vitest';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import { ROSTER } from '../race/roster';
import { bandStandings, recordBonus, recordStop, startTour, type StopResult, type TourState, viewTour } from '../race/tour';
import { venues } from '../track/tracks';
import { creditsFor } from './credits';
import { Reel } from './reel';
import { isSeen, markSeen } from './story-seen';
import { titleMenu } from './title';
import { gainText } from './tour-gain';
import { historyRows } from './tour-history';
import { mapOf } from './tour-map';
import { movesOf, standingsBefore, tallyFrame, tallyOf, TALLY_END } from './tour-moves';

const NINE = ['razz', 'glim', 'kit', 'azure', 'shay', 'rev', 'moxie', 'squall', 'cortina'];
const stop = (outcome: StopResult['outcome'] = 'finish', order: readonly string[] = NINE, fastest: string | null = null): StopResult => ({ outcome, order, fastest });
const swap = (a: string, b: string) => NINE.map((id) => (id === a ? b : id === b ? a : id));
const start = () => startTour(GLAMOUR_PRIX, 'glim', 'headliner');
const after = (...stops: StopResult[]) => stops.reduce(recordStop, start());
const view = (state: TourState) => viewTour(GLAMOUR_PRIX, state, ROSTER);

describe('the tour map', () => {
  it('has every date at its venue, with how it went and which is next', () => {
    const { pins, legs } = mapOf(view(after(stop(), stop('timeUp'))), venues);
    expect(pins.map((p) => [p.name, p.dates.map((d) => d.number)])).toEqual([
      ['NEON BOARDWALK', [1, 5, 12]],
      ['GALLERIA LOOP', [2, 6, 9]],
      ['LASER PEAK', [3, 7, 10]],
      ['BACKLOT BOULEVARD', [4, 8, 11]],
    ]);
    expect(legs.flatMap((l) => l.dates).slice(0, 4).map((d) => [d.score, d.mark, d.state])).toEqual([
      ['2ND', 'finish', 'done'],
      ['NO TIME', null, 'done'],
      ['', null, 'next'],
      ['', null, 'ahead'],
    ]);
  });

  it('draws the drives of the leg under way, from where the last one ended', () => {
    const roads = (stops: number) => mapOf(view(after(...Array.from({ length: stops }, () => stop()))), venues).roads.map((r) => `${r.from}${r.to} ${r.state}`);
    expect(roads(0)).toEqual(['01 ahead', '12 ahead', '23 ahead']);
    expect(roads(2)).toEqual(['01 done', '12 now', '23 ahead']);
    const second = recordBonus(after(stop(), stop(), stop(), stop()), { stage: 'video-1', points: 2, encores: 0, grade: 'A' });
    expect(mapOf(view(second), venues).roads.map((r) => `${r.from}${r.to} ${r.state}`)).toEqual(['30 now', '01 ahead', '12 ahead', '23 ahead']);
  });

  it('has a slot for each bonus stage, with its grade once it has been played', () => {
    const played = recordBonus(after(stop(), stop(), stop(), stop()), { stage: 'video-1', points: 2, encores: 0, grade: 'A' });
    expect(mapOf(view(played), venues).legs.map((l) => l.bonus)).toEqual([{ played: true, grade: 'A' }, { played: false, grade: null }, null]);
  });
});

describe('what a stop was worth', () => {
  it('says how far it moved the player, once there is somewhere to have moved from', () => {
    expect(gainText({ points: 9, standingsBefore: 4, standingsAfter: 2 }, 3)).toEqual({ points: '+9 POINTS', place: '2ND ON TOUR, UP FROM 4TH' });
    expect(gainText({ points: 1, standingsBefore: 2, standingsAfter: 3 }, 3)).toEqual({ points: '+1 POINT', place: '3RD ON TOUR, DOWN FROM 2ND' });
    expect(gainText({ points: 0, standingsBefore: 3, standingsAfter: 3 }, 3)).toEqual({ points: '+0 POINTS', place: '3RD ON TOUR' });
    expect(gainText({ points: 12, standingsBefore: 5, standingsAfter: 1 }, 1).place).toBe('1ST ON TOUR');
  });

  it('is worked out from the race before, with the bonus points there were by then', () => {
    expect(standingsBefore(view(start()), ROSTER)).toBeNull();
    const four = after(stop(), stop(), stop(), stop());
    const bonus = recordBonus(four, { stage: 'video-1', points: 3, encores: 0, grade: 'S' });
    expect(standingsBefore(view(recordStop(bonus, stop())), ROSTER)?.find((d) => d.id === 'glim')?.points).toBe(39);
    expect(standingsBefore(view(bonus), ROSTER)?.find((d) => d.id === 'glim')?.points).toBe(27);
  });

  it('shows who went up, who went down and who is new', () => {
    const tour = view(after(stop(), stop('finish', swap('razz', 'cortina'))));
    const moves = movesOf(tour, ROSTER);
    expect(moves.get('glim')).toBe(1);
    // Kit's two thirds are worth more than a win and a last.
    expect(moves.get('razz')).toBe(-2);
    expect(moves.get('cortina')).toBeGreaterThan(0);
    for (const early of [start(), after(stop())]) expect(movesOf(view(early), ROSTER).size).toBe(0);

    const arrived = recordBonus(after(stop(), stop(), stop(), stop()), { stage: 'video-1', points: 0, encores: 0, grade: null });
    expect(movesOf(view(arrived), ROSTER).get('ruckus')).toBeNull();
  });
});

describe('the tally', () => {
  const late = ['ruckus', 'glim', 'velour', 'razz', 'fugue', 'kit', 'azure', 'shay', 'rev'];
  const tours = {
    'the first stop': view(after(stop())),
    'a shuffle': view(after(stop(), stop('finish', swap('razz', 'cortina'), 'kit'))),
    'no time': view(after(stop(), stop(), stop('timeUp'))),
    'three more in the race, twelve in all': view(recordStop(recordBonus(after(stop(), stop(), stop(), stop()), { stage: 'video-1', points: 3, encores: 0, grade: 'S' }), stop('finish', late))),
  };

  it.each(Object.entries(tours))('starts at the table before and ends on the real one: %s', (_, tour) => {
    const { drivers, bands } = tallyOf(tour, ROSTER);
    for (const t of [TALLY_END, TALLY_END + 5]) {
      expect(drivers.map((r) => ({ id: r.key, ...tallyFrame(r, t) }))).toEqual(tour.standings.map(({ id, points, position }) => ({ id, points, position })));
      expect(bands.map((r) => ({ band: r.key, ...tallyFrame(r, t) }))).toEqual(tour.bands.map(({ band, points, position }) => ({ band, points, position })));
    }
    const before = standingsBefore(tour, ROSTER)!;
    for (const row of drivers) {
      const was = before.find((d) => d.id === row.key);
      if (was) expect(tallyFrame(row, 0)).toEqual({ points: was.points, position: was.position });
      else expect(tallyFrame(row, 0).points).toBe(0);
    }
    expect(bandStandings(before).every((b) => bands.some((r) => r.key === b.band && r.from.points === b.points))).toBe(true);
    // Nobody shares a row, before or after.
    for (const side of ['from', 'to'] as const) expect(new Set(drivers.map((r) => r[side].position)).size).toBe(drivers.length);
  });

  it('counts first and moves then', () => {
    const { drivers } = tallyOf(tours['a shuffle'], ROSTER);
    const row = drivers.find((r) => r.from.position !== r.to.position && r.to.points !== r.from.points)!;
    expect(tallyFrame(row, 1.9)).toEqual({ points: row.to.points, position: row.from.position });
  });
});

describe('a reel', () => {
  const line = (text: string) => ({ who: 'rex' as const, text });
  const reel = () => new Reel([{ lines: [line('x'.repeat(48)), line('yy')] }, { lines: [line('z')] }]);

  it('types one line after the other', () => {
    const r = reel();
    expect(r.typed).toEqual([0, null]);
    r.update(0.5);
    expect(r.typed).toEqual([24, null]);
    r.update(5);
    expect(r.typed).toEqual([48, 2]);
  });

  it('goes on to the next exchange from anywhere, and is over after the last or when skipped', () => {
    const r = reel();
    r.next();
    expect([r.at, r.typed]).toEqual([1, [0]]);
    r.next();
    expect(r.exchange).toBeNull();
    const other = reel();
    other.skip();
    expect([other.exchange, other.typed]).toEqual([null, []]);
  });
});

describe('what has been told', () => {
  it('is remembered for this stop of this tour, and no other', () => {
    const state = start();
    expect(isSeen(state)).toBe(false);
    markSeen(state);
    expect(isSeen(state)).toBe(true);
    expect(isSeen(recordStop(state, stop()))).toBe(false);
    expect(isSeen({ ...state, seed: 1 })).toBe(false);
  });
});

describe('the credits', () => {
  it('have everybody in them, and a song for every venue', () => {
    const text = JSON.stringify(creditsFor(ROSTER[0], ROSTER, venues));
    for (const { name } of [...ROSTER, ...venues]) expect(text).toContain(name);
  });
});

describe('the title', () => {
  it('starts with the tour under way, if there is one, and otherwise with Free Race, and has the tours gone by once there are some', () => {
    expect(titleMenu(false, false).map((m) => m.action)).toEqual(['freeRace', 'newTour']);
    expect(titleMenu(true, false).map((m) => m.action)).toEqual(['resume', 'freeRace', 'newTour']);
    expect(titleMenu(false, true, true).map((m) => m.action)).toEqual(['freeRace', 'newTour', 'history', 'videos']);
  });

  it('knows the best place of each driver at each difficulty', () => {
    const rows = historyRows([
      { driver: 'kit', difficulty: 'legend', place: 4 },
      { driver: 'kit', difficulty: 'legend', place: 2 },
      { driver: 'kit', difficulty: 'openingAct', place: 1 },
    ], ROSTER);
    expect(rows).toHaveLength(ROSTER.length);
    expect(rows.find((r) => r.driver.id === 'kit')?.best).toEqual([1, null, 2]);
    expect(rows.find((r) => r.driver.id === 'glim')?.best).toEqual([null, null, null]);
  });
});
