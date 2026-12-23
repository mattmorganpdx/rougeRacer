import type { KeyValueStore } from '../race/records';

const PROBE = 'rouge-racer:probe';

/** For as long as the page is open. */
function memory(): KeyValueStore {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) };
}

/**
 * Where to keep things from one visit to the next, or a stand-in that forgets them when the page closes: `lasts` says which. Browsers that block
 * site data throw at the mere mention of `localStorage`, and some private windows have one that takes nothing. One that is only full still has what
 * is in it, so that is used as it is.
 */
export function openStore(open: () => Storage): { store: KeyValueStore; lasts: boolean } {
  try {
    const storage = open();
    try {
      storage.setItem(PROBE, '1');
      storage.removeItem(PROBE);
    } catch (e) {
      if (storage.length === 0) throw e;
    }
    return { store: storage, lasts: true };
  } catch {
    return { store: memory(), lasts: false };
  }
}
