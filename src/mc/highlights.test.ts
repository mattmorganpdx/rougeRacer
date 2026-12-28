import { beforeEach, describe, expect, it } from 'vitest';
import { speakingTime } from '../audio/voices/plan';
import { EventBus } from '../core/events';
import type { CommentaryOption } from '../core/options';
import { type CommentaryJob, listen, record } from '../dev/commentary-run';
import { venues, venueTrack } from '../track/tracks';
import { Commentary } from './commentary';
import { TUNING } from './highlights';
import { loadLines } from './lines';
import { seeded } from './seeded';
import type { McCaption, McCategory } from './types';

await loadLines();

const DT = 1 / 60;

describe('Highlights', () => {
  let bus: EventBus;
  let mc: Commentary;
  let detail: CommentaryOption;
  let now: number;
  let heard: (McCaption & { t: number })[];
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      mc.update(DT);
      now += DT;
    }
  };
  const categories = () => heard.map((c) => c.category).filter((c, i, a) => c !== a[i - 1]);
  const gate = () => bus.emit('checkpoint', { index: 0, bonus: 20 });
  const wall = () => bus.emit('wallHit', { speed: 12 });
  const place = (position: number, previous: number, rival = 'kit') => bus.emit('position', { position, previous, total: 9, rival });
  /** From the end of whatever is being said. */
  const untilQuiet = () => {
    while (mc.current) run(DT);
  };

  beforeEach(() => {
    bus = new EventBus();
    detail = 'highlights';
    now = 0;
    mc = new Commentary(bus, { random: seeded(5), total: 9, speaking: speakingTime, detail: () => detail });
    heard = [];
    mc.onCaption((c) => c && heard.push({ ...c, t: now }));
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'venue' });
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
  });

  it('keeps quiet after a remark, and then gets to what has happened meanwhile', () => {
    place(5, 6);
    run(1.1);
    expect(categories()).toEqual(['overtake']);
    untilQuiet();
    const over = now;
    run(1);
    wall();
    run(TUNING.quiet - 1.5);
    expect(categories()).toEqual(['overtake']);
    run(10);
    expect(categories()).toEqual(['overtake', 'wallHit']);
    expect(heard.at(-1)!.t - over).toBeGreaterThanOrEqual(TUNING.quiet - DT);
  });

  it('leaves only a breath before a gate, and lets nothing but a warning cut in', () => {
    wall();
    run(1);
    gate();
    expect(mc.current?.category).toBe('wallHit');
    untilQuiet();
    const over = now;
    run(6);
    expect(categories()).toEqual(['wallHit', 'checkpoint']);
    expect(heard.at(-1)!.t - over).toBeCloseTo(TUNING.breath, 1);
    run(15);
    gate();
    run(0.5);
    bus.emit('trick', { id: 'slick', by: 'squall', target: 'glim', phase: 'warn', at: 100 });
    expect(mc.current?.category).toBe('trickWarn');
  });

  it('has filler only after a long silence', () => {
    gate();
    untilQuiet();
    run(TUNING.fillerAfter - 3);
    bus.emit('showtimeStart', {});
    run(5);
    expect(categories()).toEqual(['checkpoint']);
    bus.emit('showtimeStart', {});
    expect(mc.current?.category).toBe('showtime');
  });

  it('does not go on about walls and bumps, and puts places won in a row together', () => {
    for (let t = 0; t < TUNING.repeatAfter.knock - 5; t += 5) {
      wall();
      bus.emit('contact', { a: 'glim', b: 'razz', speed: 10, by: 'razz' });
      run(5);
    }
    expect(categories()).toEqual(['wallHit']);
    run(10);
    heard = [];
    place(7, 8);
    run(6);
    place(6, 7, 'rev');
    run(2);
    place(5, 6, 'shay');
    run(30);
    expect([...new Set(heard.map((c) => c.slot))]).toEqual(['overtake.kit', 'overtake.shay']);
  });

  it('calls the lap for the gate on the line, a record always, and then the last lap', () => {
    gate();
    run(5);
    bus.emit('lap', { lap: 2, lapTime: 60, best: true, fastest: true, final: false });
    gate();
    run(20);
    expect(categories()).toEqual(['checkpoint', 'bestLap', 'finalLap']);
  });

  it('is mostly one line at a time', () => {
    let remarks = 0;
    for (let i = 0; i < 100; i++) {
      place(i % 2 ? 6 : 7, i % 2 ? 7 : 6);
      run(30);
      remarks++;
    }
    const replies = heard.length - remarks;
    expect(replies / remarks).toBeGreaterThan(TUNING.replyChance / 2);
    expect(replies / remarks).toBeLessThan(TUNING.replyChance * 1.6);
  });

  it('leaves the end of a race as it was', () => {
    const ending = (as: CommentaryOption) => {
      detail = as;
      mc = new Commentary((bus = new EventBus()), { random: seeded(5), total: 9, speaking: speakingTime, detail: () => detail });
      const said: string[] = [];
      mc.onCaption((c) => c && said.push(c.text));
      bus.emit('gridReset', { player: 'glim' });
      bus.emit('phase', { phase: 'racing', previous: 'countdown' });
      bus.emit('raceFinish', { totalTime: 190, bestLap: 62, record: true, position: 2, total: 9 });
      bus.emit('phase', { phase: 'results', previous: 'racing' });
      bus.emit('unlock', { driver: 'glim', livery: 'tour' });
      run(40);
      return said;
    };
    expect(ending('highlights')).toEqual(ending('full'));
    expect(ending('full').length).toBeGreaterThan(3);
  });

  it('is nothing at all in a race with the commentary off, which can be done in the middle of a line', () => {
    gate();
    run(0.5);
    detail = 'off';
    bus.emit('optionsChanged', { changed: ['commentary'] });
    expect(mc.current).toBeNull();
    heard = [];
    gate();
    place(1, 2);
    run(10);
    bus.emit('raceFinish', { totalTime: 190, bestLap: 62, record: true, position: 1, total: 9 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('unlock', { driver: 'glim', livery: 'tour' });
    run(20);
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'results' });
    bus.emit('countdown', { n: 3 });
    run(3);
    bus.emit('phase', { phase: 'bonus', previous: 'results' });
    bus.emit('bonusStart', { stage: 'video-1', again: false });
    run(3);
    expect(heard).toEqual([]);
    bus.emit('phase', { phase: 'venue', previous: 'results' });
    bus.emit('venueSelected', { venue: 'neon-boardwalk', variant: 'standard', track: venueTrack('neon-boardwalk') });
    run(3);
    expect(categories()).toEqual(['venueIntro']);
  });
});

/** What #83 asked for, over fewer races than `scripts/commentary.mjs` has, so with some room. */
describe('a race called in Highlights', () => {
  const NEVER_LOST: readonly McCategory[] = ['checkpoint', 'finalLap', 'bestLap', 'lapComplete', 'lead', 'leadLost', 'overtake', 'overtaken', 'rivalWin'];

  it.each(venues.map((v) => v.id))('has the MCs talk for about a third of it at %s, and leaves out nothing that matters', (venue) => {
    const runs = ['glim', 'razz', 'ruckus'].flatMap((driver, i) => {
      const job: CommentaryJob = { venue, variant: 'standard', driver, profile: i % 2 ? 'sloppy' : 'clean', seed: i, tricks: false, voices: true, detail: 'highlights', calls: 5 };
      const events = record(job);
      return Array.from({ length: job.calls }, (_, call) => listen(events, job, call));
    });
    const share = runs.reduce((sum, r) => sum + r.talk / r.race, 0) / runs.length;
    expect(share).toBeGreaterThan(0.23);
    expect(share).toBeLessThan(0.37);
    for (const { stretch, fates } of runs) {
      expect(stretch).toBeLessThan(8.5);
      for (const category of NEVER_LOST) expect(fates[category]?.old ?? 0, category).toBeLessThanOrEqual(category.startsWith('over') ? 1 : 0);
      // Those in the middle of the lap; the one on the line comes with the lap.
      expect(fates.checkpoint.said).toBeGreaterThanOrEqual(fates.checkpoint.repeat ?? 0);
    }
  }, 60_000);
});
