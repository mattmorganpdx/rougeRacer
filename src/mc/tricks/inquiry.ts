import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const inquiry: TrickBank = {
  trickWarn: [
    both("It's Derek Payola! With a STEWARD! And a PEN!", 'They want time off your clock. Give them a show.'),
    both("An inquiry? Into WHAT? Into being FIRST?", 'Go sideways. A steward who claps cannot write.'),
    synthia('The leader is under inquiry. Slide, and they may forget why.'),
  ],
  trickHit: [
    both('FINED! They kept our SECONDS! For WHAT?', 'For excessive leading. I have asked for the form.'),
    synthia('Seconds deducted. The pen was gold-plated.'),
    rex("That steward has a new WATCH! And it's got OUR time!"),
  ],
  trickDodged: [
    both("He's CLAPPING! The steward is clapping!", 'He has dropped the pen. Inquiry closed.'),
    synthia('No case to answer. The panel has asked for an encore.'),
    rex("You can't fine THAT! That was GORGEOUS!"),
  ],
};
