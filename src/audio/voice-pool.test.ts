import { describe, expect, it } from 'vitest';
import { type Candidate, RELEASE, VoicePool } from './voice-pool';

const cars = (distances: Record<string, number>): Candidate[] => Object.entries(distances).map(([id, distance]) => ({ id, distance }));
const owners = (slots: readonly { owner: string | null; open: boolean }[]) => slots.filter((s) => s.open).map((s) => s.owner);

describe('VoicePool', () => {
  it('gives its voices to the nearest in range', () => {
    const pool = new VoicePool(3, 70);
    expect(owners(pool.update(0, cars({ a: 40, b: 10, c: 90, d: 30, e: 20 }))).sort()).toEqual(['b', 'd', 'e']);
    expect(owners(new VoicePool(3, 70).update(0, cars({ a: 40, c: 90 })))).toEqual(['a']);
    expect(owners(new VoicePool(3, 70).update(0, []))).toEqual([]);
  });

  it('keeps each car on its own voice while the order among them changes', () => {
    const pool = new VoicePool(3, 70);
    const before = pool.update(0, cars({ a: 10, b: 20, c: 30 })).map((s) => s.owner);
    expect(pool.update(0.1, cars({ a: 30, b: 10, c: 20 })).map((s) => s.owner)).toEqual(before);
  });

  it('fades the old owner out before the new one comes in', () => {
    const pool = new VoicePool(1, 70);
    pool.update(0, cars({ a: 10, b: 40 }));
    const swapped = cars({ a: 40, b: 10 });
    expect(pool.update(1, swapped)[0]).toMatchObject({ owner: 'a', open: false });
    expect(pool.update(1 + RELEASE * 0.9, swapped)[0]).toMatchObject({ owner: 'a', open: false });
    expect(pool.update(1 + RELEASE, swapped)[0]).toMatchObject({ owner: 'b', open: true });
  });

  it('never hands a voice straight over, or sounds more than it has, in a shuffling pack', () => {
    const pool = new VoicePool(3, 70);
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    let last: (string | null)[] = [null, null, null];
    const openUntil = [-1, -1, -1];
    let steals = 0;
    for (let frame = 0; frame < 6000; frame++) {
      const now = frame / 60;
      const slots = pool.update(now, ids.map((id, i) => ({ id, distance: 40 + 38 * Math.sin(now * (0.3 + i * 0.17) + i) })));
      const held = slots.map((s) => s.owner).filter((o) => o !== null);
      expect(new Set(held).size).toBe(held.length);
      slots.forEach((slot, i) => {
        if (slot.owner !== null && last[i] !== null && slot.owner !== last[i]) {
          steals++;
          expect(now - openUntil[i]).toBeGreaterThanOrEqual(RELEASE);
        }
        if (slot.open) openUntil[i] = now;
      });
      last = slots.map((s) => s.owner ?? null);
    }
    expect(steals).toBeGreaterThan(20);
  });

  it('does not trade a voice back and forth between two cars side by side', () => {
    const pool = new VoicePool(1, 70);
    pool.update(0, cars({ a: 10, b: 11 }));
    for (let i = 1; i < 100; i++) {
      const slots = pool.update(i / 60, cars({ a: 10 + (i % 2), b: 11 - (i % 2) }));
      expect(owners(slots)).toEqual(['a']);
    }
  });

  it('picks a fading car back up if it is wanted again', () => {
    const pool = new VoicePool(1, 70);
    pool.update(0, cars({ a: 10 }));
    expect(owners(pool.update(1, []))).toEqual([]);
    expect(pool.update(1.05, cars({ a: 10 }))[0]).toMatchObject({ owner: 'a', open: true });
  });

  it('frees the voices of cars that are gone', () => {
    const pool = new VoicePool(2, 70);
    pool.update(0, cars({ a: 10, b: 20 }));
    pool.update(1, []);
    expect(pool.update(2, []).map((s) => s.owner)).toEqual([null, null]);
  });
});
