import type { DriverDef } from '../race/roster';
import { both, rex, synthia } from './beats';
import type { McBank } from './types';

/** By the band of the player, for a field with no Zinger in it. That is always all nine of the others, so these may count them. */
export const CLASSIC_LINES: Readonly<Record<DriverDef['band'], McBank>> = {
  lumigrams: {
    'countdown.grid': [
      rex('Five Lumigrams, four Misfires, one dry mouth!'),
      rex('Nine cars! Four of them are Misfires! Boo!'),
      synthia('Four Misfires, four bandmates, and you. At the back.'),
      synthia('On the grid: two bands, nine cars, one grudge.'),
    ],
  },
  misfires: {
    'countdown.grid': [
      rex('Five Lumigrams! Three Misfires! And... you.'),
      rex('Five heroes! Four villains! I counted TWICE!'),
      synthia('Five Lumigrams ahead. Rex has winked at each one.'),
      synthia('Two bands, nine cars. I have separated the vans.'),
    ],
  },
  zingers: {},
};

/**
 * With at least one Zinger in the race, the player included, whoever that is. All three bands are there, but not always in
 * the same numbers.
 */
export const ZINGERS_THERE: McBank = {
  'countdown.grid': [
    rex('THREE bands! I only packed TWO flags!'),
    rex('Do I boo the Zingers? Somebody TELL me!'),
    synthia('Three bands. One uses chords I had ruled out.'),
  ],
  'raceStart.field': [
    both('The Zingers shook hands with EVERYBODY!', 'They have promised both sides their full support.'),
    both('Go! And who are the Zingers with TODAY?', 'Whoever asks. There has been a queue.'),
  ],
  lapComplete: [
    both('I have DECIDED! I like the Zingers! No! Yes! No!', 'I will leave the box unticked.'),
    synthia('One lap. A Zinger hummed a fifth I cannot place.'),
  ],
  checkpoint: [
    both('Those Zingers! So SMUG! Is that a real scarf?', 'It is conceptual. The smugness is real.'),
  ],
};
