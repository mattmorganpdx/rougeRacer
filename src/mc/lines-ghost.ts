import { both, rex, synthia } from './beats';
import type { McBeat, McSlot } from './types';

/**
 * What is said in Time Attack, where there is nobody on the road but the player and a ghost: a hologram that SYNTHIA projects of a race that has been
 * driven before. Rex has not got used to it. By the rules in `lines.ts`: true at any venue, whoever drives, and whoever the ghost is of.
 */
export const GHOST_LINES = {
  // Instead of the usual ones before a race with a ghost in it. Singles, to fit in the lights.
  'countdown.ghost': [
    synthia('One car, and one hologram of a car. That one is mine.'),
    synthia('I have projected somebody for you to chase.'),
    synthia('Do not mind the see-through one. It cannot be bumped.'),
    rex("There's a GHOST on the grid! A GHOST! In a CAR!"),
    rex('I can see the kerb THROUGH that car! Is that LEGAL?'),
  ],
  // The flag, ahead of it.
  ghostBeaten: [
    both('You beat a GHOST! Can you even DO that?', 'You can. I have the times.'),
    both("It's behind you! It's BEHIND you! In a GOOD way!", 'I shall switch it off gently.'),
    synthia('Ahead of the hologram. I will have to find a quicker one.'),
    synthia('The ghost has been seen off. It took it well.'),
    rex('Nobody has ever outrun a light show before! NOBODY!'),
  ],
  // The flag, behind it.
  ghostAhead: [
    both('The ghost got there FIRST! Who gave it a TROPHY?', 'Nobody, Rex. It would fall through.'),
    both('So close! Was it close? It FELT close!', 'I have the gap. It is smaller than your hair.'),
    synthia('The hologram was quicker. It has had practice.'),
    synthia('Behind the ghost, this time. It will wait for you.'),
    rex('Again! AGAIN! It can only do the ONE race!'),
  ],
  // The first of the staff's has been beaten, and there is a harder one.
  ghostNew: [
    both('Is that it? Is there a BIGGER ghost?', 'A quicker one. I was keeping it for somebody.'),
    synthia('You have earned a better class of ghost. It is on the bill.'),
    synthia('That was the polite one. The next has no manners.'),
  ],
} satisfies Partial<Record<McSlot, McBeat[]>>;
