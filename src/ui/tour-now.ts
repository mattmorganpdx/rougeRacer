import { insist } from '../core/insist';

/** Fetches the screens of the tour. Nobody needs them before their first race. */
export const loadTourScreens = (): Promise<typeof import('./tour-screens')> => insist('tour', () => import('./tour-screens'));
