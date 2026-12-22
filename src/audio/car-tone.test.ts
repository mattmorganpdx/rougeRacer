import { describe, expect, it } from 'vitest';
import { comet } from '../car/specs';
import { findDriver, ROSTER } from '../race/roster';
import { engineStyle, engineTone, inferThrottle, nextGear, squealLevel } from './car-tone';

describe('gears', () => {
  it('shifts up through the box as speed rises, dropping the revs each time', () => {
    let gear = 0;
    const shifts: number[] = [];
    for (let v = 0; v <= comet.maxSpeed; v += 0.1) {
      const next = nextGear(gear, v);
      if (next !== gear) {
        expect(engineTone(next, v, 1).hz).toBeLessThan(engineTone(gear, v, 1).hz);
        shifts.push(next);
        gear = next;
      }
    }
    expect(shifts).toEqual([1, 2, 3, 4]);
  });

  it('does not hunt when speed wavers round a shift point', () => {
    const gear = nextGear(0, 13.1);
    expect(gear).toBe(1);
    expect(nextGear(gear, 12.9)).toBe(1);
    expect(nextGear(gear, 9)).toBe(0);
  });

  it('jumps straight to the right gear after a big change', () => {
    expect(nextGear(0, 60)).toBe(4);
    expect(nextGear(4, 0)).toBe(0);
  });
});

describe('engineTone', () => {
  it('rises in pitch and brightness with speed inside a gear', () => {
    const slow = engineTone(3, 38, 1);
    const fast = engineTone(3, 48, 1);
    expect(fast.hz).toBeGreaterThan(slow.hz);
    expect(fast.cutoff).toBeGreaterThan(slow.cutoff);
  });

  it('is duller and quieter coasting than on the throttle at the same pitch', () => {
    const on = engineTone(3, 45, 1);
    const off = engineTone(3, 45, 0);
    expect(off.hz).toBe(on.hz);
    expect(off.cutoff).toBeLessThan(on.cutoff);
    expect(off.level).toBeLessThan(on.level);
  });

  it('follows the gears it is given, and has no more to give past the top of one', () => {
    const { gears } = comet;
    expect(engineTone(1, 25, 1, gears).hz).toBeGreaterThan(engineTone(3, 25, 1, gears).hz * 1.4);
    expect(engineTone(1, gears[1] + 10, 1, gears).hz).toBe(engineTone(1, gears[1], 1, gears).hz);
  });

  it('revs on the grid', () => {
    expect(engineTone(0, 0, 1).hz).toBeGreaterThan(engineTone(0, 0, 0).hz * 1.4);
  });
});

describe('engineStyle', () => {
  const style = (id: string) => engineStyle(findDriver(id)!.spec);

  it('makes the heavy car lower and fuller than the light one', () => {
    expect(style('moxie').pitch).toBeLessThan(style('kit').pitch * 0.85);
    expect(style('moxie').sub).toBeGreaterThan(style('kit').sub * 2);
  });

  it('gives every car a sound of their own', () => {
    const styles = ROSTER.map((r) => engineStyle(r.spec));
    expect(new Set(styles.map((s) => JSON.stringify(s))).size).toBe(ROSTER.length);
    for (const s of styles) {
      expect(s.pitch).toBeGreaterThan(0.7);
      expect(s.pitch).toBeLessThan(1.3);
      expect(s.sub).toBeGreaterThanOrEqual(0.1);
      expect(s.sub).toBeLessThanOrEqual(0.8);
    }
  });
});

describe('inferThrottle', () => {
  it('reads holding top speed as on and drag as off', () => {
    const at = (speed: number, drifting = false) => ({ speed, drifting });
    expect(inferThrottle(0, at(60))).toBe(1);
    expect(inferThrottle(10, at(20))).toBe(1);
    expect(inferThrottle(-6, at(40))).toBe(0);
    expect(inferThrottle(-6, at(40, true))).toBe(1);
    expect(inferThrottle(0, at(0))).toBe(0);
  });
});

describe('squealLevel', () => {
  const car = (speed: number, driftAngle: number, drifting = false) => ({ speed, driftAngle, drifting });

  it('is silent for grip driving, crawling and reversing', () => {
    expect(squealLevel(car(50, 0.03))).toBe(0);
    expect(squealLevel(car(2, 1.2))).toBe(0);
    expect(squealLevel(car(-10, Math.PI))).toBe(0);
  });

  it('grows with slip angle either way and with speed, up to 1', () => {
    expect(squealLevel(car(40, 0.4, true))).toBeGreaterThan(squealLevel(car(40, 0.2, true)));
    expect(squealLevel(car(20, 0.4, true))).toBeLessThan(squealLevel(car(40, 0.4, true)));
    expect(squealLevel(car(40, -0.4, true))).toBe(squealLevel(car(40, 0.4, true)));
    expect(squealLevel(car(80, 2, true))).toBe(1);
  });

  it('keeps a floor through the middle of a drift, when the angle passes through zero', () => {
    expect(squealLevel(car(40, 0, true))).toBeGreaterThan(0);
  });
});
