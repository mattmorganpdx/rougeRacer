import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const coneSpill: TrickBank = {
  trickWarn: [
    rex("What's that on {rival}'s boot? Are those CONES?"),
    synthia('{rival} is carrying cones. Not for long.'),
    both('Something is rattling on {rival}!', 'Traffic cones. Do change lanes.'),
  ],
  trickHit: [
    both('Straight through the CONES! {rival} did that!', 'Nine cones. One is now a hat.'),
    both('Who leaves cones on a RACETRACK?', '{rival}. I have it on every camera.'),
    synthia('Cones: struck. Speed: donated to {rival}.'),
  ],
  trickDodged: [
    both('Round the cones! Take THAT, {rival}!', 'The cones will try somebody else.'),
    rex('Missed every cone! {rival} is FUMING!'),
    synthia('All cones left standing. {rival} will want them back.'),
  ],
};
