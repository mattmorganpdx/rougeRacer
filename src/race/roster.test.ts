import { describe, expect, it } from 'vitest';
import { comet } from '../car/specs';
import { FIELD_SIZE, findDriver, rivalsOf, ROSTER } from './roster';

describe('roster', () => {
  it('has twelve different drivers in twelve different cars, Glim in the Comet', () => {
    for (const key of [(d) => d.id, (d) => d.name, (d) => d.spec.id, (d) => d.car.name, (d) => d.car.body, (d) => d.grid] as ((d: (typeof ROSTER)[number]) => unknown)[]) {
      expect(new Set(ROSTER.map(key)).size).toBe(12);
    }
    expect(ROSTER.filter((d) => d.band === 'misfires')).toHaveLength(4);
    expect(findDriver('glim')?.spec).toBe(comet);
  });

  it('is in band order, for showing', () => {
    expect(ROSTER.map((d) => d.band)).toEqual([...Array(5).fill('lumigrams'), ...Array(4).fill('misfires'), ...Array(3).fill('zingers')]);
  });

  it('lines rivals up by grid place, whatever order the roster is in', () => {
    expect(rivalsOf('glim').map((d) => d.id)).toEqual(['razz', 'azure', 'moxie', 'rev', 'cortina', 'shay', 'squall', 'kit']);
    expect(rivalsOf('razz', [...ROSTER].reverse()).map((d) => d.id)[0]).toBe('glim');
  });

  it('only has the Zingers in Free Race when one of them is the player, and then with as many of either band', () => {
    for (const { id, band } of ROSTER) {
      const count = (b: string) => rivalsOf(id).filter((d) => d.band === b).length;
      expect(rivalsOf(id)).toHaveLength(FIELD_SIZE - 1);
      if (band === 'zingers') expect(['lumigrams', 'misfires', 'zingers'].map(count), id).toEqual([3, 3, 2]);
      else expect(count('zingers'), id).toBe(0);
    }
  });
});

/** OKLab, scaled so that black to white is 100: equal distances look about equally different. */
function oklab(color: number): number[] {
  const [r, g, b] = [16, 8, 0].map((shift) => {
    const c = ((color >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ].map((v) => v * 100);
}

const apart = (a: number, b: number) => Math.hypot(...oklab(a).map((v, i) => v - oklab(b)[i]));

describe('liveries', () => {
  it('has four for everyone, starting with the one on the roster, each with a name of its own that fits', () => {
    for (const { colors, liveries } of ROSTER) {
      expect(liveries.map((l) => l.id)).toEqual(['house', 'tour', 'encore', 'gold']);
      expect(liveries[0].colors).toBe(colors);
    }
    const names = ROSTER.flatMap((d) => d.liveries.map((l) => l.name));
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name.length, name).toBeLessThanOrEqual(16);
  });

  it('never makes the player harder to tell from a rival than two rivals are from each other', () => {
    const bodies = ROSTER.map((d) => d.colors.body);
    const closest = Math.min(...bodies.flatMap((a, i) => bodies.slice(i + 1).map((b) => apart(a, b))));
    expect(closest).toBeGreaterThan(14);
    for (const { id, liveries } of ROSTER) {
      for (const { name, colors } of liveries.slice(1)) {
        // On tour it can be any of them.
        for (const rival of ROSTER.filter((d) => d.id !== id)) expect(apart(colors.body, rival.colors.body), `${name} and ${rival.name}`).toBeGreaterThanOrEqual(closest);
      }
    }
  });

  it('is a change: from the others of the same car, and between the colours of one', () => {
    for (const { liveries } of ROSTER) {
      const pairs = liveries.flatMap((a, i) => liveries.slice(i + 1).map((b) => [a, b]));
      for (const [a, b] of pairs) expect(apart(a.colors.body, b.colors.body), `${a.name} and ${b.name}`).toBeGreaterThan(14);
      for (const { name, colors } of liveries.slice(1)) {
        for (const other of [colors.accent, colors.third!]) expect(apart(colors.body, other), name).toBeGreaterThan(14);
      }
    }
  });
});

/** Anyone can be the player, so only data keyed by driver may name one. */
describe('modules that have to work with any player', () => {
  const sources = import.meta.glob<string>(['../{ai,audio,core,mc,render,ui}/*.ts', '../main.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
  const names = ROSTER.map((d) => d.id).join('|');

  it('never compare an id with a name', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(60);
    const special = new RegExp(`(===?|!==?|case|findDriver\\() *['"](${names})['"]`);
    for (const [file, code] of Object.entries(sources)) expect(code, file).not.toMatch(special);
  });
});
