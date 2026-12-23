import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const feedback: TrickBank = {
  trickWarn: [
    both("What's that NOISE? Is that {rival}'s saxophone?", 'It is aimed at me. Get out from behind it.'),
    both("My ears! {rival} is playing at US!", 'One very long note. Kindly do not follow it.'),
    synthia('{rival} is about to do something to my picture. Move over.'),
  ],
  trickHit: [
    both('Where did the map go? Synthia? SYNTHIA?', 'I am here. I am FURIOUS, in a level voice.'),
    synthia('My display has been scribbled on. By {rival}. In crayon.'),
    rex("What place is this? What LAP is it? Who am I?"),
  ],
  trickDodged: [
    both('Out of the racket! Can you hear me now?', 'I could always hear you, Rex. That was not the problem.'),
    synthia('Signal clear. {rival} is playing to an empty hall.'),
    rex("Missed us! That note went on for a WEEK!"),
  ],
  trickOwn: [
    both('Is that a saxophone or a WEAPON?', 'With that reed, it is a fine distinction.'),
    both("They can't see a THING back there! That's awful!", 'It is also my HUD. I shall remember this.'),
    synthia('Someone is jamming me. I had thought we were friends.'),
  ],
};
