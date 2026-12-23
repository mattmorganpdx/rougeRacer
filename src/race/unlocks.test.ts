import { describe, expect, it } from 'vitest';
import { ROSTER } from './roster';
import { featFor, isEarned, UNLOCKS, type UnlockRule } from './unlocks';

describe('unlock rules', () => {
  it('are for liveries and drivers there are, once each', () => {
    const liveries = ROSTER[0].liveries.map((l) => l.id as string);
    const drivers = ROSTER.map((d) => d.id);
    for (const { kind, id } of UNLOCKS) expect(kind === 'livery' ? liveries : drivers, `${kind} ${id}`).toContain(id);
    expect(new Set(UNLOCKS.map(({ kind, id }) => `${kind} ${id}`)).size).toBe(UNLOCKS.length);
  });

  it('leave a livery and somebody to drive from the start', () => {
    expect(featFor('livery', 'house')).toBeNull();
    expect(ROSTER.filter((d) => featFor('driver', d.id) === null).length).toBeGreaterThan(0);
  });

  it('give what the feats earn and nothing else', () => {
    expect(isEarned('livery', 'house', [])).toBe(true);
    expect(isEarned('livery', 'tour', ['finish'])).toBe(true);
    expect(isEarned('livery', 'encore', ['finish'])).toBe(false);
    expect(isEarned('livery', 'gold', ['finish', 'win', 'tourFinish'])).toBe(false);
    expect(isEarned('livery', 'gold', ['tourFinish', 'tourWin'])).toBe(true);
  });

  it('tell a driver from a livery of the same name', () => {
    const rules: UnlockRule[] = [{ kind: 'driver', id: 'gold', feat: 'tourFinish' }];
    expect(isEarned('driver', 'gold', [], rules)).toBe(false);
    expect(isEarned('driver', 'gold', ['tourFinish'], rules)).toBe(true);
    expect(isEarned('livery', 'gold', [], rules)).toBe(true);
  });
});
