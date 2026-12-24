import { expect, it } from 'vitest';
import { type Lesson, tipFor } from './coach';

const at = (more: Partial<Lesson>): string | null =>
  tipFor({ elapsed: 10, speed: 40, gas: true, touch: false, slidAt: null, gateAt: null, full: false, shone: false, ...more })?.text ?? null;

it('teaches one thing at a time, and nothing that has been learned', () => {
  expect(at({ elapsed: 1, speed: 0 })).toBeNull();
  expect(at({ elapsed: 2, speed: 0 })).toBe('TO GO');
  expect(at({ elapsed: 2, speed: 0, gas: false })).toBeNull();
  expect(at({})).toMatch(/^TO DRIFT: LIFT OFF/);
  expect(at({ touch: true })).toMatch(/^TO DRIFT: TAP THE BRAKE/);
  expect(at({ elapsed: 90 })).toBeNull();
  expect(at({ slidAt: 9 })).toMatch(/FILLS THE METER/);
  expect(at({ slidAt: 2 })).toBeNull();
  expect(at({ slidAt: 9, gateAt: 9.5 })).toMatch(/^EVERY GATE/);
  expect(at({ slidAt: 2, full: true })).toBe('FOR SHOWTIME!');
  expect(at({ slidAt: 2, full: true, shone: true })).toBeNull();
});
