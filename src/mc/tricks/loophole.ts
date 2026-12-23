import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const loophole: TrickBank = {
  trickWarn: [
    both('The WALL is opening! For {rival}! WHY?', 'A loophole. It is wide enough for two. Follow.'),
    both('Is that a DOOR? {rival} has a DOOR?', 'It does not check names. Green lane. Quickly.'),
    synthia('{rival} has found a way through. So could you.'),
  ],
  trickHit: [
    both('{rival} went through the WALL! Is that legal?', 'Between two commas on page nine, yes.'),
    synthia('The door has shut. {rival} was on the right side of it.'),
    rex("That's not a short cut! That's a CHEAT cut!"),
  ],
  trickDodged: [
    both('Right through behind {rival}! Thank you! BYE!', 'A loophole is open to all. That is its flaw.'),
    synthia('Followed through. {rival} will want a smaller door.'),
    rex("In {rival}'s OWN short cut! Oh, that is DELICIOUS!"),
  ],
  trickOwn: [
    both("You can't drive through a WALL!", 'There is a clause. There is also a hinge.'),
    both("Where's it gone? The barrier! It was RIGHT there!", 'It has been reinterpreted.'),
    synthia('A service lane. The service is entirely to oneself.'),
  ],
};
