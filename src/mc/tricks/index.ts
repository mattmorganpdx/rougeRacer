import type { TrickId } from '../../race/tricks';
import { both, rex, synthia } from '../beats';
import type { McBeat, TrickCategory } from '../types';
import { coneSpill } from './cone-spill';
import type { TrickBank } from './types';

const BANKS: Readonly<Record<TrickId, TrickBank>> = {
  'cone-spill': coneSpill,
};

/** True of any trick. Only used for one without lines of its own. */
const ANY: TrickBank = {
  trickWarn: [
    rex('{rival} is up to something! I KNOW that look!'),
    both('Watch {rival}! WATCH {rival}!', 'I am. So should you.'),
    synthia('{rival} is about to be unsporting.'),
  ],
  trickHit: [
    both('That is CHEATING! {rival} is CHEATING!', 'The stewards have found something else to look at.'),
    synthia('{rival} did that. It has been written down.'),
    rex('Boo! BOO! Everybody boo at {rival}!'),
  ],
  trickDodged: [
    both("Missed! {rival} MISSED! Ha HA!", 'A great deal of planning went into that miss.'),
    synthia('Avoided. {rival} is asking for a refund.'),
    rex('Not today, {rival}! NOT TODAY!'),
  ],
};

/** By slot: `trickWarn` and so on for the general ones, `trickWarn.<trick>` for each trick's own. */
export const TRICK_LINES = Object.fromEntries([
  ...Object.entries(ANY),
  ...Object.entries(BANKS).flatMap(([id, bank]) => Object.entries(bank).map(([category, beats]) => [`${category}.${id}`, beats])),
]) as Record<TrickCategory | `${TrickCategory}.${TrickId}`, McBeat[]>;
