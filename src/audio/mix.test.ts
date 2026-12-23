import { describe, expect, it } from 'vitest';
import { CREDITS, isIndoors, mixFor } from './mix';
import { parseSettings } from './settings';

describe('mixFor', () => {
  it('plays the title quieter than the race and drops out for the countdown', () => {
    const title = mixFor('title', false, false);
    expect(title.music).toBeGreaterThan(0);
    expect(title.music).toBeLessThan(mixFor('racing', false, false).music);
    expect(title.car).toBe(0);
    expect(mixFor('countdown', false, false).music).toBe(0);
  });

  it('opens the chorus layer only for Showtime while racing', () => {
    expect(mixFor('racing', false, true).chorus).toBe(1);
    expect(mixFor('racing', false, false).chorus).toBe(0);
    expect(mixFor('paused', false, true).chorus).toBe(0);
    expect(mixFor('results', false, true).chorus).toBe(0);
  });

  it('gives the credits the whole song and nothing else', () => {
    expect(CREDITS).toMatchObject({ music: 1, chorus: 1, car: 0, rivals: 0 });
  });

  it('has the field on the grid and in the race, behind the player in results, and nowhere else', () => {
    expect(mixFor('racing', false, false)).toMatchObject({ rivals: 1, shimmer: 1, contact: 1 });
    expect(mixFor('countdown', false, false).rivals).toBeGreaterThan(0);
    expect(mixFor('results', false, false).rivals).toBeLessThan(mixFor('results', false, false).car);
    for (const phase of ['title', 'select', 'venue', 'paused'] as const) {
      expect(mixFor(phase, false, false)).toMatchObject({ rivals: 0, shimmer: 0, contact: 0 });
    }
  });

  it("steps the field back for the player's own Showtime", () => {
    const own = mixFor('racing', false, true);
    expect(own.rivals).toBeLessThan(1);
    expect(own.shimmer).toBe(0);
  });

  it('dulls and lowers the music indoors', () => {
    const open = mixFor('racing', false, false);
    const tunnel = mixFor('racing', true, false);
    expect(tunnel.cutoff).toBeLessThan(open.cutoff);
    expect(tunnel.music).toBeLessThan(open.music);
  });
});

describe('isIndoors', () => {
  it('matches zones with a roof only, including one that wraps the start line', () => {
    const zones = [
      { kind: 'beach', from: 0.1, to: 0.3 },
      { kind: 'tunnel', from: 0.4, to: 0.5, indoors: true },
      { kind: 'hall', from: 0.95, to: 1.05, indoors: true },
    ] as const;
    expect([0.02, 0.2, 0.45, 0.5, 0.7, 0.97].map((f) => isIndoors(zones, f))).toEqual([true, false, true, false, false, true]);
    expect(isIndoors(undefined, 0.5)).toBe(false);
  });
});

describe('parseSettings', () => {
  const defaults = parseSettings(null);

  it('round-trips and clamps', () => {
    expect(parseSettings(JSON.stringify({ volume: 0.3, muted: true }))).toEqual({ volume: 0.3, muted: true });
    expect(parseSettings('{"volume":7}').volume).toBe(1);
  });

  it('falls back to defaults on junk', () => {
    for (const junk of ['', 'null', '{oops', '{"volume":"loud","muted":1}']) expect(parseSettings(junk)).toEqual(defaults);
  });
});
