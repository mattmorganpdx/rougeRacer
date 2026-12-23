import type { TrickId } from '../../race/tricks';
import { both, rex, synthia } from '../beats';
import type { McBeat, TrickCategory } from '../types';
import { bouquet } from './bouquet';
import { coneSpill } from './cone-spill';
import { feedback } from './feedback';
import { inquiry } from './inquiry';
import { loophole } from './loophole';
import { slick } from './slick';
import { spotlight } from './spotlight';
import { synthiaEncore } from './synthia-encore';
import type { TrickBank } from './types';

const BANKS: Readonly<Record<TrickId, TrickBank>> = {
  'cone-spill': coneSpill,
  spotlight,
  loophole,
  slick,
  feedback,
  inquiry,
  'synthia-encore': synthiaEncore,
  bouquet,
};

/** True of any trick. Only used for one without lines of its own. */
const ANY: Record<TrickCategory, McBeat[]> = {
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
  trickOwn: [
    both('That was on PURPOSE! I SAW that!', 'Everybody saw it. It was announced.'),
    synthia('A gadget has been used. The manual was not.'),
    rex("I'm telling! I don't know WHO, but I'm TELLING!"),
  ],
};

/** By slot: `trickWarn` and so on for the general ones, `trickWarn.<trick>` for each trick's own. */
export const TRICK_LINES = Object.fromEntries([
  ...Object.entries(ANY),
  ...Object.entries(BANKS).flatMap(([id, bank]) => Object.entries(bank).map(([category, beats]) => [`${category}.${id}`, beats])),
]) as Record<TrickCategory | `${TrickCategory}.${TrickId}`, McBeat[]>;
