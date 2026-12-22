import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../core/events';
import { Commentary } from './commentary';
import { LINES } from './lines';
import type { McCaption } from './types';

const DT = 1 / 60;

function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Commentary', () => {
  let bus: EventBus;
  let mc: Commentary;
  let heard: McCaption[];

  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) mc.update(DT);
  };
  const categories = () => heard.map((c) => c.category).filter((c, i, a) => c !== a[i - 1]);
  const lap = (n: number, best = false, final = false) => bus.emit('lap', { lap: n, lapTime: 60, best, final });
  const startRace = () => {
    bus.emit('gridReset', {});
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
  };

  beforeEach(() => {
    bus = new EventBus();
    mc = new Commentary(bus, { random: seeded(7) });
    heard = [];
    mc.onCaption((c) => c && heard.push(c));
  });

  it('chats on the title screen, with pauses, and stops when the race begins', () => {
    run(2.5);
    expect(mc.current).toBeNull();
    run(1);
    expect(mc.current?.category).toBe('titleIdle');
    run(30);
    expect(heard.length).toBeGreaterThan(2);
    bus.emit('gridReset', {});
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    expect(mc.current).toBeNull();
    heard = [];
    run(30);
    expect(heard).toEqual([]);
  });

  it('calls the countdown once, then the start cuts in', () => {
    bus.emit('gridReset', {});
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    for (const n of [3, 2, 1]) {
      bus.emit('countdown', { n });
      run(1);
    }
    bus.emit('countdown', { n: 0 });
    bus.emit('raceStart', {});
    expect(categories()).toEqual(['countdown', 'raceStart']);
    expect(mc.current?.category).toBe('raceStart');
  });

  it('plays an exchange in order, keeping the first card up during the reply', () => {
    const line = { who: 'rex' as const, text: 'Ready?' };
    const reply = { who: 'synthia' as const, text: 'Always.' };
    mc = new Commentary(bus, { lines: { ...LINES, checkpoint: [[line, reply]] } });
    startRace();
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    expect(mc.current).toMatchObject(line);
    expect(mc.card('rex')).toMatchObject({ shown: 0, active: true });
    expect(mc.card('synthia')).toBeNull();
    run(1);
    expect(mc.current).toMatchObject(reply);
    expect(mc.card('rex')).toMatchObject({ text: 'Ready?', shown: 6, active: false });
    expect(mc.card('synthia')).toMatchObject({ text: 'Always.', active: true });
    run(3);
    expect(mc.current).toBeNull();
    expect(mc.card('rex')).toBeNull();
  });

  it('lets a finish cut off a checkpoint, and nothing cut off the finish', () => {
    startRace();
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    run(0.2);
    lap(3, false, true);
    bus.emit('raceFinish', { totalTime: 180, bestLap: 60, record: false, position: 1, total: 1 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('checkpoint', { index: 1, bonus: 25 });
    run(20);
    expect(categories()).toEqual(['checkpoint', 'finish']);
  });

  it('distinguishes a record finish, and still speaks if results come first', () => {
    startRace();
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('raceFinish', { totalTime: 170, bestLap: 55, record: true, position: 1, total: 1 });
    expect(mc.current?.category).toBe('newRecord');
  });

  it('makes lesser cues wait their turn, and drops chatter that went stale', () => {
    startRace();
    run(1);
    bus.emit('glamFull', {});
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    bus.emit('wallHit', { speed: 12 });
    expect(mc.current?.category).toBe('glamFull');
    run(12);
    expect(categories()).not.toContain('wallHit');
  });

  it('gives the floor to the highest-priority cue waiting', () => {
    const short = [[{ who: 'rex' as const, text: 'Hi' }]];
    mc = new Commentary(bus, { lines: { ...LINES, glamFull: short, checkpoint: short, showtime: short } });
    mc.onCaption((c) => c && heard.push(c));
    startRace();
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    run(0.3);
    bus.emit('glamFull', {});
    bus.emit('showtimeStart', {});
    run(5);
    expect(categories()).toEqual(['checkpoint', 'showtime']);
  });

  it('drops the glam-full prompt the moment Showtime fires', () => {
    startRace();
    bus.emit('glamFull', {});
    run(0.3);
    bus.emit('showtimeStart', {});
    expect(mc.current?.category).toBe('showtime');
  });

  it('calls the best lap first and then the final lap', () => {
    startRace();
    lap(1);
    expect(mc.current?.category).toBe('lapComplete');
    run(10);
    lap(2, true);
    run(12);
    expect(categories()).toEqual(['lapComplete', 'bestLap', 'finalLap']);
  });

  it('calls a first lap that beats a record from an earlier race', () => {
    startRace();
    lap(1, true);
    run(12);
    expect(categories()).toEqual(['bestLap']);
  });

  it('remarks on the first drift once a race, and on long drifts', () => {
    startRace();
    bus.emit('driftStart', {});
    run(0.4);
    expect(heard).toEqual([]);
    run(0.2);
    expect(mc.current?.category).toBe('firstDrift');
    bus.emit('driftEnd', { duration: 0.6 });
    run(15);
    bus.emit('driftStart', {});
    run(2.4);
    expect(categories()).toEqual(['firstDrift']);
    run(0.2);
    expect(categories()).toEqual(['firstDrift', 'longDrift']);
  });

  it.each([
    ['before', () => ['driftEnd', 'wallHit']],
    ['after', () => ['wallHit', 'driftEnd']],
  ])('spots a drift ended by a wall when driftEnd arrives %s the hit', (_, order) => {
    startRace();
    bus.emit('driftStart', {});
    run(0.3);
    for (const e of order()) {
      if (e === 'driftEnd') bus.emit('driftEnd', { duration: 0.3 });
      else bus.emit('wallHit', { speed: 12 });
    }
    expect(mc.current?.category).toBe('driftWall');
  });

  it('does not nag: light brushes are ignored and wall remarks share a cooldown', () => {
    startRace();
    bus.emit('wallHit', { speed: 3.5 });
    expect(mc.current).toBeNull();
    for (let i = 0; i < 80; i++) {
      bus.emit('wallHit', { speed: 12 });
      run(0.1);
    }
    expect(categories()).toEqual(['wallHit']);
    expect(new Set(heard.map((c) => c.id)).size).toBeLessThanOrEqual(2);
  });

  it('plays every beat before repeating, and never the same one twice running', () => {
    startRace();
    const firsts: string[] = [];
    mc.onCaption((c) => {
      if (c && LINES.checkpoint.some((b) => b[0].text === c.text)) firsts.push(c.text);
    });
    for (let i = 0; i < LINES.checkpoint.length * 5; i++) {
      bus.emit('checkpoint', { index: 0, bonus: 25 });
      run(8);
    }
    const n = LINES.checkpoint.length;
    expect(firsts).toHaveLength(n * 5);
    expect(new Set(firsts.slice(0, n)).size).toBe(n);
    expect(firsts.some((t, i) => t === firsts[i - 1])).toBe(false);
  });

  it('holds its place while paused, and forgets the race on restart', () => {
    startRace();
    bus.emit('raceStart', {});
    run(0.5);
    const before = mc.card(mc.current!.who);
    bus.emit('phase', { phase: 'paused', previous: 'racing' });
    run(20);
    expect(mc.card(mc.current!.who)).toEqual(before);
    bus.emit('gridReset', {});
    bus.emit('phase', { phase: 'countdown', previous: 'paused' });
    expect(mc.current).toBeNull();
    bus.emit('countdown', { n: 3 });
    expect(mc.current?.category).toBe('countdown');
  });

  it('resumes a paused countdown without starting over', () => {
    bus.emit('gridReset', {});
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    bus.emit('countdown', { n: 3 });
    run(0.5);
    const id = mc.current?.id;
    bus.emit('phase', { phase: 'paused', previous: 'countdown' });
    bus.emit('phase', { phase: 'countdown', previous: 'paused' });
    expect(mc.current?.id).toBe(id);
  });

  it('calls low time, then drops the worry when a checkpoint adds seconds', () => {
    startRace();
    bus.emit('lowTime', { remaining: 10 });
    run(0.5);
    expect(mc.current?.category).toBe('lowTime');
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    expect(mc.current?.category).toBe('checkpoint');
    bus.emit('timeUp', {});
    expect(mc.current?.category).toBe('timeUp');
  });

  it('works before any phase has been announced', () => {
    lap(1);
    expect(mc.current?.category).toBe('lapComplete');
  });

  it('is repeatable for a given seed', () => {
    const play = () => {
      const b = new EventBus();
      const c = new Commentary(b, { random: seeded(42) });
      const texts: string[] = [];
      c.onCaption((l) => l && texts.push(l.text));
      for (let i = 0; i < 60 * 60; i++) c.update(DT);
      return texts;
    };
    expect(play()).toEqual(play());
    expect(play().length).toBeGreaterThan(5);
  });
});
