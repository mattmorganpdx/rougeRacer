import type { Theme } from './types';

/** By `TrackDef.theme`. Each is a file of its own in the build, fetched when it is wanted. */
const FETCH: Readonly<Record<string, () => Promise<Theme>>> = {
  boardwalk: () => import('./boardwalk').then((m) => m.boardwalk),
  galleria: () => import('./galleria').then((m) => m.galleria),
  laserpeak: () => import('./laserpeak').then((m) => m.laserpeak),
  backlot: () => import('./backlot').then((m) => m.backlot),
  dreamscape: () => import('./dreamscape').then((m) => m.dreamscape),
};
const RETRY_MS = 2000;

export const THEME_IDS: readonly string[] = Object.keys(FETCH);

const here = new Map<string, Theme>();
const coming = new Map<string, Promise<Theme>>();

/** The theme, if it has arrived. */
export const themeNow = (id: string): Theme | undefined => here.get(id);

/** Fetches a theme, once however often it is asked for, and keeps at it while the network is down. */
export function loadTheme(id: string): Promise<Theme> {
  const theme = coming.get(id) ?? insist(id);
  coming.set(id, theme);
  return theme;
}

async function insist(id: string): Promise<Theme> {
  if (!FETCH[id]) throw new Error(`No theme "${id}"`);
  for (;;) {
    try {
      const theme = await FETCH[id]();
      here.set(id, theme);
      return theme;
    } catch (e) {
      console.warn(`The ${id} theme did not load; trying again`, e);
      await new Promise((again) => setTimeout(again, RETRY_MS));
    }
  }
}
