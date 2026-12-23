import type { McBeat, TrickCategory } from '../types';

/**
 * What is said about this trick: three beats or more for each, one of them with a reply. The first three are for when it is aimed at
 * the player, and `{rival}` is the culprit. `trickOwn` is for when they are doing it themselves, which only one driver or band can, so
 * Rex may take that as he takes them; there is no `{rival}` in it. By the rules in `lines.ts`.
 */
export type TrickBank = Partial<Record<TrickCategory, McBeat[]>>;
