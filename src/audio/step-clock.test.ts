import { describe, expect, it } from 'vitest';
import { StepClock } from './step-clock';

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
});
