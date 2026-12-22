import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { CAST, luminance, signature } from './cast';
import { holder } from './field';
import { howToEarn, nextLivery } from './livery';
import { PORTRAITS, portrait } from './portraits';
import { nameSize, neighbour, pips } from './select';

describe('neighbour', () => {
  it('goes along the whole cast and round again, either way', () => {
    for (const step of [1, -1]) {
      const seen = [ROSTER[0].id];
      while (seen.length < ROSTER.length) seen.push(neighbour(ROSTER, seen.at(-1)!, step));
      expect(new Set(seen).size).toBe(ROSTER.length);
      expect(neighbour(ROSTER, seen.at(-1)!, step)).toBe(ROSTER[0].id);
    }
  });
});

describe('the liveries', () => {
  it('go round in both directions, locked ones included', () => {
    const { liveries } = ROSTER[0];
    expect(nextLivery(liveries, 'house', 1)).toBe('tour');
    expect(nextLivery(liveries, 'encore', 1)).toBe('house');
    expect(nextLivery(liveries, 'house', -1)).toBe('encore');
  });

  it('say what they take', () => {
    expect(howToEarn('tour', { name: 'Kit' })).toBe('FINISH A RACE AS KIT');
    expect(howToEarn('encore', { name: 'Kit' })).toBe('WIN A RACE AS KIT');
    expect(howToEarn('house', { name: 'Kit' })).toBe('');
  });
});

describe('pips', () => {
  it('lights one segment per point, from the left', () => {
    expect(pips(1)).toEqual([true, false, false, false, false]);
    expect(pips(4)).toEqual([true, true, true, true, false]);
    for (const { car } of ROSTER) {
      for (const rating of Object.values(car.ratings)) expect(pips(rating).filter(Boolean)).toHaveLength(rating);
    }
  });
});

describe('nameSize', () => {
  it('shrinks long names and does not let short ones run away', () => {
    expect(nameSize('KIT')).toBe(nameSize('GLIM'));
    expect(nameSize('CORTINA')).toBeLessThan(nameSize('MOXIE'));
  });
});

describe('the cast', () => {
  it.each(ROSTER.map((d) => d.id))('%s has an instrument, a bio that fits and a portrait', (id) => {
    const { instrument, bio } = CAST[id];
    expect(instrument).toMatch(/^[A-Z ]+$/);
    expect(bio.length).toBeGreaterThan(20);
    expect(bio.length).toBeLessThanOrEqual(72);
    expect(PORTRAITS[id].length).toBeGreaterThan(20);
    expect(portrait(id)).not.toMatch(/NaN|undefined/);
  });

  it('has nobody in it who is not in the roster, and no two alike', () => {
    const ids = ROSTER.map((d) => d.id).sort();
    expect(Object.keys(CAST).sort()).toEqual(ids);
    expect(Object.keys(PORTRAITS).sort()).toEqual(ids);
    expect(new Set(ids.map((id) => CAST[id].bio)).size).toBe(ids.length);
    expect(new Set(ids.map((id) => portrait(id))).size).toBe(ids.length);
  });

  it('draws an empty frame for a stranger', () => {
    expect(portrait('nobody')).toContain('<svg');
  });
});

describe('signature', () => {
  it('is the car, or its trim when the car is too dark or too pale to stand out', () => {
    expect(signature({ body: 0xff3fa4, accent: 0x2ff3ff })).toBe(0xff3fa4);
    expect(signature({ body: 0x100820, accent: 0xb6ff3c })).toBe(0xb6ff3c);
    expect(signature({ body: 0xffffff, accent: 0xb0308c })).toBe(0xb0308c);
  });

  it('shows up against the ink for everyone', () => {
    for (const { name, colors } of ROSTER.flatMap((d) => d.liveries)) expect(luminance(signature(colors)), name).toBeGreaterThan(0.08);
  });
});

describe('holder', () => {
  it('names whoever set the record, if anyone did', () => {
    expect(holder(ROSTER, 'moxie')).toBe('MOXIE');
    expect(holder(ROSTER, null)).toBe('');
    expect(holder(ROSTER, 'somebody-retired')).toBe('');
  });
});
