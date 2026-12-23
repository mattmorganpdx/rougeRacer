import { both, rex, synthia } from './beats';
import type { McBank } from './types';

/**
 * More of what comes up over and over: a tour fills the meter forty times. By the rules in `lines.ts`, so they hold anywhere and for
 * anybody.
 */
export const EXTRA_LINES: McBank = {
  glamFull: [
    both('Full! FULL! What do I DO with my HANDS?', 'Nothing. The button is not yours.'),
    both("That's a LOT of glam for one car!", 'There is no upper limit. I looked.'),
    synthia('Meter full. The curtain is yours to raise.'),
    rex('Somebody has their own WEATHER in there!'),
    synthia('Charged. I have cleared my schedule.'),
    rex('Press it! PRESS it! No rush! PRESS it!'),
  ],
  showtime: [
    both("I can see the MUSIC! It's mostly TRIANGLES!", 'That is the brass section.'),
    both('My sunglasses need SUNGLASSES!', 'A sensible precaution.'),
    synthia('Everything on. The neighbours have been informed.'),
    rex("It's like the FINALE! But in the MIDDLE!"),
    both('How many lights IS that?', 'All of them, and one I was keeping.'),
  ],
  checkpoint: [
    both('GATE! Did everybody see the GATE?', 'I was the gate, Rex.'),
    synthia('Through. I have stamped your programme.'),
    rex('More seconds! I could use some of those MYSELF!'),
    both('Is time supposed to go UP?', 'Only here. Do not tell the other clocks.'),
  ],
  driftWall: [
    both('And the wall came out of NOWHERE!', 'It has been there all week.'),
    synthia('A slide of two halves. The second was masonry.'),
  ],
  standings: [
    synthia('{place} on the tour. I have left the ink as it was.'),
    both('Same place as before! Do I clap for THAT?', 'Once, quietly. {place} is not nothing.'),
    rex('{place}! STILL {place}! I can hardly LOOK!'),
  ],
};
