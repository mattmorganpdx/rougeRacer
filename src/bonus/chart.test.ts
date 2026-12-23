import { describe, expect, it } from 'vitest';
import { VIDEO_SONGS } from '../audio/songs/videos';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import { stopsOf } from '../race/tour';
import { makeChart, reach } from './chart';
import { BEAT_LENGTH, makeRibbon } from './ribbon';
import { STAGES } from './stages';

const all = Object.values(STAGES).map((def) => [def.id, def, VIDEO_SONGS[def.song]] as const);

describe.each(all)('the chart of %s', (_, def, song) => {
  const chart = makeChart(def, song);
  const { gates, holds, secondsPerBeat } = chart;

  it('is the same every time, and another one for another seed or song', () => {
    expect(makeChart(def, song)).toEqual(chart);
    expect(makeChart({ ...def, seed: def.seed + 2 }, song).gates).not.toEqual(gates);
    const deaf = { ...song, notesAt: () => [] };
    expect(makeChart(def, deaf).gates).not.toEqual(gates);
  });

  it('is about 75 seconds long, all of it in beats', () => {
    expect(chart.beats * secondsPerBeat).toBeGreaterThan(70);
    expect(chart.beats * secondsPerBeat).toBeLessThan(80);
    for (const { beat } of gates) expect(Number.isInteger(beat)).toBe(true);
  });

  // For other seeds as well, so that this holds because of how charts are made.
  it.each([def.seed, 11, 12, 13, 14, 15])('has every gate on the road and within reach of the one before, with seed %i', (seed) => {
    const { gates, holds } = makeChart({ ...def, seed }, song);
    const edge = (def.lanes - 1) / 2;
    gates.forEach((gate, i) => {
      expect(Math.abs(gate.lane)).toBeLessThanOrEqual(edge);
      const bend = [...holds].reverse().find((h) => h.to <= gate.beat);
      const before = i > 0 && gates[i - 1].beat > (bend?.to ?? -1) ? gates[i - 1] : { beat: bend?.to ?? 0, lane: 0 };
      const seconds = (gate.beat - before.beat) * secondsPerBeat;
      expect(seconds, `gate ${i}`).toBeGreaterThan(0.3);
      expect(Math.abs(gate.lane - before.lane), `gate ${i}`).toBeLessThanOrEqual(reach(seconds));
    });
  });

  it('uses every lane, and never one of them for more than three gates running', () => {
    expect(new Set(gates.map((g) => g.lane)).size).toBe(def.lanes);
    for (let i = 3; i < gates.length; i++) expect(new Set(gates.slice(i - 3, i + 1).map((g) => g.lane)).size).toBeGreaterThan(1);
  });

  it('leaves the bends clear of gates, and bends both ways', () => {
    for (const { from, to } of holds) expect(gates.filter((g) => g.beat >= from && g.beat <= to)).toEqual([]);
    expect(new Set(holds.map((h) => h.side)).size).toBe(2);
  });
});

it('refuses a stage that does not fit its song', () => {
  const def = STAGES['video-1'];
  expect(() => makeChart({ ...def, parts: {} }, VIDEO_SONGS[def.song])).toThrow(/fade in/);
  expect(() => makeChart({ ...def, drop: 'applause' }, VIDEO_SONGS[def.song])).toThrow(/applause/);
});

it('has a stage for every break of the tour, with a song each', () => {
  expect(stopsOf(GLAMOUR_PRIX).flatMap((s) => s.bonus ?? [])).toEqual(Object.keys(STAGES));
  for (const { song, title } of Object.values(STAGES)) expect(title).toBe(VIDEO_SONGS[song].title);
  expect(new Set(Object.values(STAGES).map((s) => s.song)).size).toBe(Object.keys(STAGES).length);
});

describe.each(all)('the road of %s', (_, def, song) => {
  const chart = makeChart(def, song);
  const ribbon = makeRibbon(def, song, chart);
  const heading = (beat: number) => {
    const { tangent } = ribbon.sampleAt(ribbon.sAt(beat));
    return Math.atan2(tangent.x, tangent.z);
  };

  it('has the same length for every beat', () => {
    expect(ribbon.sAt(5) - ribbon.sAt(4)).toBe(BEAT_LENGTH);
    expect(ribbon.sAt(chart.beats) + 400).toBeLessThan(ribbon.length);
  });

  it('bends the way it says, and hardly at all elsewhere', () => {
    for (const { from, to, side } of chart.holds) expect((heading(from) - heading(to)) * side).toBeGreaterThan(0.6);
    for (const { beat } of chart.gates) expect(Math.abs(heading(beat + 0.5) - heading(beat - 0.5))).toBeLessThan(0.05);
  });

  it('stays above the water and never comes near itself', () => {
    const { samples } = ribbon;
    expect(Math.min(...samples.map((s) => s.pos.y))).toBeGreaterThan(6);
    for (let i = 0; i < samples.length; i += 20) {
      for (let j = i + 60; j < samples.length; j += 20) expect(Math.hypot(samples[i].pos.x - samples[j].pos.x, samples[i].pos.z - samples[j].pos.z)).toBeGreaterThan(60);
    }
  });
});
