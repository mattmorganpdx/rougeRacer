import { describe, expect, it } from 'vitest';
import { openStore } from './store';

/** A browser's, with room for so many entries. */
function storage(room: number, saved: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(saved));
  return {
    get length() {
      return data.size;
    },
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (!data.has(key) && data.size >= room) throw new DOMException('full', 'QuotaExceededError');
      data.set(key, value);
    },
    removeItem: (key: string) => void data.delete(key),
  } as Storage;
}

describe('openStore', () => {
  it('uses what the browser has, and leaves nothing behind in it', () => {
    const own = storage(10);
    expect(openStore(() => own)).toEqual({ store: own, lasts: true });
    expect(own.length).toBe(0);
  });

  it.each([
    ['blocked', () => { throw new DOMException('no', 'SecurityError'); }],
    ['one that takes nothing', () => storage(0)],
  ])('keeps things for the session if it is %s', (_, open) => {
    const { store, lasts } = openStore(open);
    expect(lasts).toBe(false);
    expect(store.getItem('a')).toBeNull();
    store.setItem('a', '1');
    expect(store.getItem('a')).toBe('1');
  });

  it('still reads one that is full', () => {
    const { store, lasts } = openStore(() => storage(1, { best: '61' }));
    expect(lasts).toBe(true);
    expect(store.getItem('best')).toBe('61');
  });
});
