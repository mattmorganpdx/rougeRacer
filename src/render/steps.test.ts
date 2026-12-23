import { describe, expect, it } from 'vitest';
import { finish, type Steps, work } from './steps';

/** Five steps of 2 ms, by a clock of their own. */
function job() {
  const clock = { ms: 0 };
  function* steps(): Steps<string> {
    for (let i = 0; i < 5; i++) {
      clock.ms += 2;
      yield;
    }
    return 'done';
  }
  return { steps: steps(), now: () => clock.ms, clock };
}

describe('work in steps', () => {
  it('stops when its time is up, and goes on from there', () => {
    const { steps, now, clock } = job();
    expect(work(steps, 3, now)).toBeUndefined();
    expect(clock.ms).toBe(4);
    expect(work(steps, 0, now)).toBeUndefined();
    expect(clock.ms).toBe(6);
    expect(work(steps, 100, now)).toBe('done');
  });

  it('can be finished at any point', () => {
    const { steps, now } = job();
    work(steps, 3, now);
    expect(finish(steps)).toBe('done');
  });

  it('leaves a step that waits for the next frame, unless it is in a hurry', () => {
    function* waiting(): Steps<number> {
      let asked = 0;
      while (!(yield 'wait')) asked++;
      return asked;
    }
    const steps = waiting();
    for (let i = 0; i < 3; i++) expect(work(steps, 1000)).toBeUndefined();
    expect(finish(steps)).toBe(2);
  });
});
