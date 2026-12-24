import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const bouquet: TrickBank = {
  /** Only the one who did a trick to a Zinger ever hears these. */
  trickHit: [
    both('{rival} sent FLOWERS! Right onto the WINDSCREEN!', 'With full support. It is printed on the ribbon.'),
    synthia('A bouquet from {rival}. The view is now mostly tulip.'),
    rex("Aww! {rival} says THANK YOU! Wait! Where's the ROAD?"),
  ],
  trickOwn: [
    both('FLOWERS? For somebody who is CHEATING?', 'Two bunches, the same. One for each side.'),
    both('Who brings a BOUQUET to a RACE?', 'It is not a gadget, I am told. It is a gesture.'),
    synthia('Flowers, delivered at speed. The card is unsigned.'),
    rex('Do I boo a bunch of FLOWERS? They did NOTHING!'),
  ],
};
