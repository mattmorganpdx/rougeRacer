import { describe, expect, it } from 'vitest';
import { boardwalk } from './songs/boardwalk';
import { StepClock } from './step-clock';

const STEP_SECONDS = boardwalk.stepSeconds;

describe('StepClock', () => {
  it('returns every step once, evenly spaced, however irregular the polling', () => {
    const clock = new StepClock(0.125, 0.25);
    clock.start(1);
    const seen = [1, 1.02, 1.2, 1.21, 1.4, 1.6].flatMap((now) => clock.due(now));
    expect(seen.map((s) => s.step)).toEqual(seen.map((_, i) => i));
    for (const { step, time } of seen) expect(time).toBeCloseTo(1 + step * 0.125);
    expect(seen.at(-1)!.time).toBeGreaterThan(1.6 + 0.25 - 0.126);
  });

  it('schedules nothing until the start is within the lookahead', () => {
    const clock = new StepClock(0.125, 0.25);
    clock.start(2);
    expect(clock.due(1.5)).toEqual([]);
    expect(clock.due(1.8)).toEqual([{ step: 0, time: 2 }]);
  });

  it('drops steps missed in a stall and stays on the beat', () => {
    const clock = new StepClock(0.125, 0.25);
    clock.start(0);
    clock.due(0);
    const after = clock.due(5.01);
    expect(after.length).toBeLessThanOrEqual(2);
    expect(after[0].time).toBeGreaterThanOrEqual(5.01);
    expect(after[0].time).toBeCloseTo(after[0].step * 0.125);
  });

  it('restarts from step 0', () => {
    const clock = new StepClock(0.125, 0.25);
    clock.start(0);
    clock.due(3);
    clock.start(4);
    expect(clock.due(4)[0]).toEqual({ step: 0, time: 4 });
  });

  it('finds the next beat to land a cue on, without disturbing the sequence', () => {
    const clock = new StepClock(0.125, 0.25);
    clock.start(1);
    clock.due(1);
    expect(clock.next(1.01, 2)).toEqual({ step: 2, time: 1.25 });
    expect(clock.next(1.01, 4)).toEqual({ step: 4, time: 1.5 });
    expect(clock.next(1.25, 2)).toEqual({ step: 2, time: 1.25 });
    expect(clock.next(0.2, 4)).toEqual({ step: 0, time: 1 });
    expect(clock.due(1.13)[0].step).toBe(2);
  });

  it('puts cues on steps the sequencer really plays, never late and never more than one interval away', () => {
    const clock = new StepClock(STEP_SECONDS, 0.2);
    clock.start(0.03);
    const played = new Map<number, number>();
    const asked: { step: number; time: number }[] = [];
    for (let now = 0; now < 120; now += 0.0301) {
      for (const { step, time } of clock.due(now)) played.set(step, time);
      const cue = clock.next(now, 2);
      expect(cue.step % 2).toBe(0);
      expect(cue.time).toBeGreaterThan(now - 1e-5);
      expect(cue.time).toBeLessThanOrEqual(now + 2 * STEP_SECONDS + 1e-5);
      asked.push(cue);
    }
    for (const { step, time } of asked.slice(0, -20)) expect(played.get(step)).toBeCloseTo(time, 6);
  });
});
