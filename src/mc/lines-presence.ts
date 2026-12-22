import { both, rex, synthia } from './beats';
import type { McBank } from './types';

/**
 * By driver id: lines that hold whenever that driver is in the race, as the player or as a rival, whoever else is
 * driving. Glim's are Rex wondering where Jess has got to; without Glim on the road there is no joke.
 */
export const PRESENCE_LINES: Readonly<Record<string, McBank>> = {
  glim: {
    countdown: [
      rex("Jess, if you're watching, this one's big!"),
    ],
    'countdown.grid': [
      rex("Jess said she'd be here! Her seat's EMPTY!"),
      synthia('Glim is on the grid. Jess is, broadly, elsewhere.'),
    ],
    raceStart: [
      both('Jess should be seeing this!', 'She has a very good view.'),
    ],
    'raceStart.field': [
      both("Glim's here and Jess isn't! Every single TIME!", 'A scheduling matter.'),
    ],
    longDrift: [
      both("I've had relationships shorter than this drift!", 'You have two at the moment.'),
    ],
    lowTime: [
      both('Jess would know what to say right now!', 'She would say: drive faster.'),
    ],
    lapComplete: [
      both('Has anyone seen Jess? I saved her a chair!', 'She has a seat. It came with a harness.'),
    ],
    finish: [
      both("Where's Jess? She missed the whole thing!", 'She missed nothing, Rex.'),
    ],
    'finish.midfield': [
      both("Jess missed it! I'll have to act it all out!", 'Do. She enjoys how you play Glim.'),
    ],
    'timeUp.last': [
      rex("I'm telling Jess the television broke!"),
    ],
  },
};
