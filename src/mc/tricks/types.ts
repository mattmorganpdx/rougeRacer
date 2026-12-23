import type { McBeat, TrickCategory } from '../types';

/** What is said when this trick is aimed at the player, three beats or more for each, one of them with a reply. `{rival}` is the culprit. By the rules in `lines.ts`. */
export type TrickBank = Record<TrickCategory, McBeat[]>;
