import { both, rex, synthia } from './beats';
import type { McBank } from './types';

/**
 * By driver id: lines that hold whenever that driver is in the race, as the player or as a rival, whoever else is
 * driving. Glim's are Rex wondering where Jess has got to; without Glim on the road there is no joke.
 * The Zingers have theirs because they are not always there.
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
  // Moxie sits some stops of a tour out.
  moxie: {
    'raceStart.field': [
      both("Go! Moxie's been reading the rules! Bad sign!", 'Page nine now has a hole in it.'),
    ],
  },
  ruckus: {
    'countdown.grid': [
      rex("Ruckus is here! I'm against it! No! I'm FOR it!"),
      synthia('Ruckus has asked which car to be against tonight.'),
    ],
    lapComplete: [
      both('Has Ruckus EVER smiled?', 'Once. There was a retraction.'),
    ],
    finalLap: [
      both('Ruckus is against this lap! And the LAST one!', 'It is his whole philosophy. It fits on a badge.'),
    ],
    finish: [
      both('Ruckus is giving INTERVIEWS! I cannot HEAR them!', 'That is the interview.'),
    ],
  },
  velour: {
    'countdown.grid': [
      rex("Velour's here! She's tuning the TRAFFIC LIGHTS!"),
      synthia('Velour is counting along with me. We are in time.'),
    ],
    longDrift: [
      both('Velour is counting this drift OUT LOUD!', 'She has reached nine. She disapproves of nine.'),
    ],
    checkpoint: [
      both('I can hear a CLICK! Is that YOU?', 'It is Velour. She has left it on for everyone.'),
    ],
  },
  fugue: {
    'countdown.grid': [
      rex('Fugue is on the grid! Or slightly ABOVE it!'),
      synthia('Fugue has parked. No one saw it happen.'),
    ],
    checkpoint: [
      both('The gate went WOOO! Why did it go WOOO?', 'Fugue is out there. Everything I draw hums back.'),
    ],
    lowTime: [
      both('It has gone COLD in here! Is that the CLOCK?', 'That is Fugue. The clock is a separate worry.'),
    ],
  },
};
