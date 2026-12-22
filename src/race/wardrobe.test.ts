import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from './records';
import { findDriver, ROSTER } from './roster';
import { featsOf, Wardrobe } from './wardrobe';

const glim = findDriver('glim')!;
const kit = findDriver('kit')!;

function memory(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('featsOf', () => {
  it('counts a win as a finish too, and a solo race as no win', () => {
    expect(featsOf({ position: 1, total: 9 })).toEqual(['finish', 'win']);
    expect(featsOf({ position: 2, total: 9 })).toEqual(['finish']);
    expect(featsOf({ position: 1, total: 1 })).toEqual(['finish']);
  });
});

describe('Wardrobe', () => {
  const ids = (liveries: { id: string }[]) => liveries.map((l) => l.id);

  it('hands each livery over once, to the driver who earned it', () => {
    const wardrobe = new Wardrobe(ROSTER);
    expect(ids(wardrobe.award(glim, ['finish']))).toEqual(['tour']);
    expect(ids(wardrobe.award(glim, ['finish']))).toEqual([]);
    expect(ids(wardrobe.award(glim, ['finish', 'win']))).toEqual(['encore']);
    expect(wardrobe.isUnlocked(glim, 'encore')).toBe(true);
    expect(wardrobe.isUnlocked(kit, 'tour')).toBe(false);
    expect(ids(wardrobe.award(kit, ['finish', 'win']))).toEqual(['tour', 'encore']);
  });

  it('lets nobody go out in a livery they have not earned', () => {
    const wardrobe = new Wardrobe(ROSTER);
    expect(wardrobe.wear(glim, 'encore')).toBe(false);
    expect(wardrobe.worn(glim)).toBe('house');
    wardrobe.award(glim, ['finish', 'win']);
    expect(wardrobe.worn(glim)).toBe('house');
    expect(wardrobe.wear(glim, 'encore')).toBe(true);
    expect(wardrobe.wear(glim, 'encore')).toBe(false);
    expect(wardrobe.worn(glim)).toBe('encore');
    expect(wardrobe.worn(kit)).toBe('house');
  });

  it('dresses a driver in the colours, as the same object every time, and leaves the roster alone', () => {
    const wardrobe = new Wardrobe(ROSTER);
    const dressed = wardrobe.dress(glim, 'tour');
    expect(dressed).toEqual({ ...glim, colors: glim.liveries[1].colors });
    expect(wardrobe.dress(glim, 'tour')).toBe(dressed);
    expect(wardrobe.dress(glim, 'house')).toBe(glim);
  });

  it('remembers what was earned and what was worn', () => {
    const store = memory();
    const before = new Wardrobe(ROSTER, store);
    before.award(glim, ['finish', 'win']);
    before.wear(glim, 'tour');
    before.award(kit, ['finish']);
    const after = new Wardrobe(ROSTER, store);
    expect([after.worn(glim), after.worn(kit)]).toEqual(['tour', 'house']);
    expect([after.isUnlocked(glim, 'encore'), after.isUnlocked(kit, 'tour'), after.isUnlocked(kit, 'encore')]).toEqual([true, true, false]);
  });

  it.each([
    'not json',
    'null',
    '7',
    '[]',
    '"glim"',
    '{"glim":null}',
    '{"glim":{"unlocked":7,"worn":{}}}',
    '{"glim":{"unlocked":{"tour":true},"worn":"tour"}}',
    '{"glim":{"unlocked":["sequins",null],"worn":"sequins"}}',
    '{"glim":{"worn":"encore"}}',
  ])('starts from the house livery on a save of %s', (saved) => {
    const store = memory();
    store.setItem('rouge-racer:liveries', saved);
    const wardrobe = new Wardrobe(ROSTER, store);
    expect(wardrobe.worn(glim)).toBe('house');
    expect(wardrobe.isUnlocked(glim, 'house')).toBe(true);
    expect(wardrobe.isUnlocked(glim, 'tour')).toBe(false);
    expect(wardrobe.award(glim, ['finish'])).toHaveLength(1);
  });

  it('keeps the good parts of a save that is wrong in others', () => {
    const store = memory();
    store.setItem('rouge-racer:liveries', '{"glim":{"unlocked":["encore","sequins"],"worn":"encore"},"kit":3}');
    const wardrobe = new Wardrobe(ROSTER, store);
    expect(wardrobe.worn(glim)).toBe('encore');
    expect(wardrobe.isUnlocked(glim, 'tour')).toBe(false);
    expect(wardrobe.worn(kit)).toBe('house');
  });

  it('works without a store that works', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const wardrobe = new Wardrobe(ROSTER, { getItem: blocked, setItem: blocked });
    expect(wardrobe.award(glim, ['finish'])).toHaveLength(1);
    expect(wardrobe.wear(glim, 'tour')).toBe(true);
    expect(wardrobe.worn(glim)).toBe('tour');
  });
});
