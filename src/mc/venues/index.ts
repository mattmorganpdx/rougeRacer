import { both } from '../beats';
import type { VenueBank } from '../types';
import { backlot } from './backlot';
import { boardwalk } from './boardwalk';
import { galleriaLoop } from './galleria-loop';
import { laserPeak } from './laser-peak';

/** By venue id. Each needs an introduction of three beats or more that holds in every variant. */
export const VENUE_LINES: Readonly<Record<string, readonly VenueBank[]>> = {
  'neon-boardwalk': boardwalk,
  'galleria-loop': galleriaLoop,
  'laser-peak': laserPeak,
  'backlot-boulevard': backlot,
};

/** For every venue. */
export const ANYWHERE: readonly VenueBank[] = [
  {
    variants: ['reverse'],
    lines: {
      venueIntro: [
        both("We're going BACKWARDS! On PURPOSE!", 'The cars face forwards. It is the road that turned.'),
        both('In reverse! Is that a different track?', 'It has the same corners. They will not recognise you.'),
      ],
    },
  },
  {
    variants: ['night'],
    lines: {
      venueIntro: [
        both("Lights on, everybody! It's a NIGHT race!", 'I have turned the darkness up. Do say if it is too loud.'),
      ],
    },
  },
];
