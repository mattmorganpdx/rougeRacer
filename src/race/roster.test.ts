import { describe, expect, it } from 'vitest';
import { comet } from '../car/specs';
import { findDriver, rivalsOf, ROSTER } from './roster';

describe('roster', () => {
  it('has nine different drivers in nine different cars, Glim in the Comet', () => {
    for (const key of [(d) => d.id, (d) => d.name, (d) => d.spec.id, (d) => d.car.name, (d) => d.car.body, (d) => d.grid] as ((d: (typeof ROSTER)[number]) => unknown)[]) {
      expect(new Set(ROSTER.map(key)).size).toBe(9);
    }
    expect(ROSTER.filter((d) => d.band === 'misfires')).toHaveLength(4);
    expect(findDriver('glim')?.spec).toBe(comet);
  });

  it('is in band order, for showing', () => {
    expect(ROSTER.map((d) => d.band)).toEqual([...Array(5).fill('lumigrams'), ...Array(4).fill('misfires')]);
  });

  it('lines rivals up by grid place, whatever order the roster is in', () => {
    expect(rivalsOf('glim').map((d) => d.id)).toEqual(['razz', 'azure', 'moxie', 'rev', 'cortina', 'shay', 'squall', 'kit']);
    expect(rivalsOf('razz', [...ROSTER].reverse()).map((d) => d.id)[0]).toBe('glim');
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
