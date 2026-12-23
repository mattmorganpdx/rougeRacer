import type { KeyValueStore } from '../records';

/** Where the ghosts are listed, oldest first, and what each is kept under. */
export const GHOSTS_KEY = 'rouge-racer:ghosts';
export const ghostKey = (id: number): string => `rouge-racer:ghost:${id}`;

export const remove = (store: KeyValueStore, key: string): void => (store.removeItem ? store.removeItem(key) : store.setItem(key, ''));

/** Throws the oldest ghost out. False if there is none left. */
export function evictOldest(store: KeyValueStore, keep?: number): boolean {
  try {
    const list = JSON.parse(store.getItem(GHOSTS_KEY) ?? '[]') as { id: number }[];
    const at = list.findIndex(({ id }) => id !== keep);
    if (at < 0) return false;
    remove(store, ghostKey(list[at].id));
    store.setItem(GHOSTS_KEY, JSON.stringify(list.filter((_, i) => i !== at)));
    return true;
  } catch {
    return false;
  }
}

/** The same store, in which everything else comes before the ghosts: when it is full, they make room. */
export const roomy = (store: KeyValueStore | null): KeyValueStore | null =>
  store && {
    getItem: (key) => store.getItem(key),
    removeItem: (key) => remove(store, key),
    setItem(key, value) {
      for (;;) {
        try {
          return store.setItem(key, value);
        } catch (full) {
          if (!evictOldest(store)) throw full;
        }
      }
    },
  };
