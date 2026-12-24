import { describe, expect, it } from 'vitest';
import { speakingTime } from '../audio/voices/plan';
import { EventBus } from '../core/events';
import { PROFILES } from '../dev/bot';
import { playtest } from '../dev/playtest';
import { findDriver, rivalsOf } from '../race/roster';
import { venueTrack } from '../track/tracks';
import { Commentary, lineDuration, RULES } from './commentary';
import { linesFor, loadLines } from './lines';
import { seeded } from './seeded';
import { type SpokenLine, type TimedEvent, transcribe } from './transcript';
import type { McBeat, McCategory, McLine } from './types';

await loadLines();

const DT = 1 / 60;
const track = venueTrack('neon-boardwalk');
const race = [{ t: 0, type: 'gridReset', payload: { player: 'glim' } }, ...playtest(track, findDriver('glim')!, PROFILES.sloppy, rivalsOf('glim')).events] as TimedEvent[];
const call = (seed: number, speaking?: (line: McLine) => number, events = race, tail = 40) =>
  transcribe(events, { random: seeded(seed), total: 9, venue: 'neon-boardwalk', variant: 'standard', speaking }, tail);
const SEEDS = [1, 2, 3, 4, 5];
/** Without the second line of an exchange. */
const beats = (spoken: readonly SpokenLine[]) => spoken.filter((s, i) => s.category !== spoken[i - 1]?.category || s.t > spoken[i - 1].t + spoken[i - 1].duration + 2 * DT);

describe('captions that are read out', () => {
  it('are timed as ever when nobody is heard', () => {
    for (const seed of SEEDS) {
      const silent = call(seed);
      expect(call(seed, () => 0)).toEqual(silent);
      for (const { who, text, duration } of silent) expect([true, false].map((last) => lineDuration({ who, text }, last))).toContain(duration);
    }
  });

  it('stay until the line has been said, unless something more urgent comes up', () => {
    for (const seed of SEEDS) {
      const spoken = call(seed, speakingTime);
      spoken.forEach((s, i) => {
        if (s.category !== 'countdown') expect(s.duration, s.text).toBeGreaterThanOrEqual(speakingTime(s));
        if (!s.cut && i < spoken.length - 1) expect(spoken[i + 1].t - s.t, s.text).toBeGreaterThan(s.duration - 2 * DT);
      });
    }
  });

  it('do not fall behind the race: what is old news by the time there is room for it is dropped', () => {
    const LANDMARKS = { checkpoint: 'checkpoint', lapComplete: 'lap', bestLap: 'lap', showtime: 'showtimeStart', glamFull: 'glamFull', contact: 'contact', finish: 'raceFinish' } as const satisfies Partial<Record<McCategory, TimedEvent['type']>>;
    let seen = 0;
    for (const seed of SEEDS) {
      const spoken = call(seed, speakingTime);
      for (const { category, t } of beats(spoken)) {
        const type = (LANDMARKS as Partial<Record<McCategory, TimedEvent['type']>>)[category];
        if (!type) continue;
        seen++;
        const late = Math.min(...race.filter((e) => e.type === type && e.t <= t + DT).map((e) => t - e.t));
        expect(late, category).toBeLessThanOrEqual(RULES[category].ttl + 2 * DT);
      }
      // Not a lot less of it either.
      expect(beats(spoken).length).toBeGreaterThan(beats(call(seed)).length * 0.6);
    }
    expect(seen).toBeGreaterThan(50);
  }, 30_000);

  it('leave out the reply if there is news', () => {
    const line: McLine = { who: 'rex', text: 'Ready? Steady? I am not!' };
    const reply: McLine = { who: 'synthia', text: 'He never is.' };
    const news: McLine = { who: 'synthia', text: 'Through.' };
    const say = (speaking?: (line: McLine) => number) => {
      const bus = new EventBus();
      const said: string[] = [];
      const lines = { ...linesFor('glim'), lapComplete: [[line, reply] as McBeat], checkpoint: [[news]] };
      const mc = new Commentary(bus, { lines, speaking });
      mc.onCaption((c) => c && said.push(c.text));
      bus.emit('phase', { phase: 'racing', previous: 'countdown' });
      bus.emit('lap', { lap: 1, lapTime: 60, best: false, fastest: false, final: false });
      const step = (seconds: number) => {
        for (let t = 0; t < seconds; t += DT) mc.update(DT);
      };
      // Just before the first line ends.
      step((speaking?.(line) ?? lineDuration(line, false)) - 0.5);
      bus.emit('checkpoint', { index: 0, bonus: 20 });
      step(8);
      return said;
    };
    expect(say(speakingTime)).toEqual([line.text, news.text]);
    expect(say()[1]).toBe(reply.text);
  });

  it('get through everything there is to say after the flag, in the same order, and then stop', () => {
    const over: TimedEvent[] = [
      { t: 0, type: 'gridReset', payload: { player: 'glim' } },
      { t: 0, type: 'phase', payload: { phase: 'racing', previous: 'countdown' } },
      { t: 5, type: 'raceFinish', payload: { totalTime: 190, bestLap: 62, record: true, position: 2, total: 9 } },
      { t: 5, type: 'phase', payload: { phase: 'results', previous: 'racing' } },
      { t: 5, type: 'unlock', payload: { driver: 'glim', livery: 'tour' } },
      { t: 5, type: 'stopFinished', payload: { points: 20, standingsBefore: 3, standingsAfter: 2 } },
    ];
    for (let seed = 0; seed < 20; seed++) {
      const said = (speaking?: (line: McLine) => number) => call(seed, speaking, over, 60);
      expect([...new Set(said(speakingTime).map((s) => s.category))]).toEqual(['finish', 'newRecord', 'unlock', 'standings']);
      // Replies and all: there is no hurry any more.
      expect(said(speakingTime).map((s) => s.text)).toEqual(said().map((s) => s.text));
      const last = call(seed, speakingTime, over, 60).at(-1)!;
      expect(last.cut).toBe(false);
      expect(last.t + last.duration).toBeLessThan(5 + 40);
    }
  });

  it('make way for GO, and let a line go that is not heard any more', () => {
    const bus = new EventBus();
    const mc = new Commentary(bus, { random: seeded(3), speaking: () => 6 });
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'venue' });
    bus.emit('countdown', { n: 3 });
    expect(mc.current?.duration).toBeCloseTo(3, 6);
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('raceStart', {});
    expect(mc.current).toMatchObject({ category: 'raceStart', duration: 6 });
    bus.emit('phase', { phase: 'paused', previous: 'racing' });
    expect(mc.current!.duration).toBeLessThan(3);
  });
});
