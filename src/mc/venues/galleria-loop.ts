import { both, rex, synthia } from '../beats';
import type { VenueBank } from '../types';

/** Galleria Loop: the mall, its fountain and its car park, at midday or after closing time. */
export const galleriaLoop: readonly VenueBank[] = [
  {
    lines: {
      venueIntro: [
        both('Galleria Loop! We are racing through a SHOPPING MALL!', 'The doors were measured. Twice, at my request.'),
        both('Round the fountain! Do NOT throw coins!', 'I have wished for a clean race. It cost me a penny.'),
        both('I got my first tour jacket at this mall!', 'It is still on your account, Rex.'),
        synthia('Galleria Loop. Two floors of retail. One lane of regret.'),
        both('Up the car park, over the roof, and down again!', 'Please take a ticket. Please do not hit the machine.'),
      ],
      titleIdle: [
        both('I lost my car in that car park once!', 'Row G. It has been there since spring.'),
        rex('Smell that? Pretzels and burning rubber!'),
      ],
      'countdown.grid': [
        rex('Doors are open! Bargains! Nobody PUSH!'),
      ],
      'countdown.retry': [
        synthia('No receipt needed. Try again.'),
      ],
      raceStart: [
        both("And they're off to the SALES!", 'Everything must go. Some of it sideways.'),
      ],
      firstDrift: [
        both('Sideways! Like a shopping trolley!', 'The trolley blames its wheel. I await your reason.'),
      ],
      longDrift: [
        both('That drift had more LEVELS than the car park!', 'The fountain flamingos gave it a nine.'),
      ],
      wallHit: [
        both('Clean-up on aisle EVERYWHERE!', 'You break it, you have bought it.'),
      ],
      driftWall: [
        synthia('That wall has been there since the grand opening.'),
      ],
      checkpoint: [
        both('Time on the clock! Keep SHOPPING!', 'Your parking has been validated.'),
      ],
      lowTime: [
        both('The shutters are coming down! HURRY!', 'Please make your way to the nearest finish line.'),
      ],
      lapComplete: [
        both('Under the marquee! My name is on it! Is it?', 'It says "Rialto". It is the name of the carpet shop.'),
        both('In one door of the mall and out the other!', 'And not one of them stopped for a pretzel.'),
      ],
      finalLap: [
        both('Last lap! Closing time!', 'Please take all personal belongings to the line.'),
      ],
      showtime: [
        both('SHOWTIME! Every shop window is LIT!', 'I have borrowed the televisions. All ninety.'),
      ],
      bestLap: [
        both('Fastest trip to the mall EVER!', 'Nobody has ever left with so little.'),
      ],
      timeUp: [
        both('The mall is closed! The mall is CLOSED!', 'It reopens at ten. Do bring more time.'),
      ],
    },
  },
  {
    variants: ['standard', 'reverse', 'extended'],
    lines: {
      titleIdle: [
        both('Not one cloud! Perfect day to be INDOORS!', 'It is always midday at the mall. I checked.'),
      ],
      raceStart: [
        rex('Bright sun, hot tarmac, forty per cent OFF!'),
      ],
    },
  },
  {
    variants: ['night'],
    lines: {
      venueIntro: [
        both('The mall! After CLOSING! I have goosebumps!', 'The mannequins have been asked not to move.'),
      ],
      titleIdle: [
        both('Who left all the neon on?', 'I did. The moths were consulted.'),
      ],
    },
  },
  {
    variants: ['extended'],
    lines: {
      venueIntro: [
        both('The LONG way! Round the crazy golf!', 'Par is one lap. Mind the volcano.'),
      ],
      lapComplete: [
        both('Past the volcano, and it did not even erupt!', 'It is on a timer. Next lap, perhaps.'),
      ],
    },
  },
  {
    player: 'azure',
    lines: {
      lead: [
        both('Azure leads! Past the guitar shop! NOT stopping!', 'Slowing by two per cent. It was a nice guitar.'),
      ],
    },
  },
  {
    player: 'shay',
    lines: {
      raceStart: [
        both("Shay's away! Shay KNOWS this mall!", 'Three window displays have been corrected already.'),
      ],
    },
  },
  {
    player: 'kit',
    lines: {
      longDrift: [
        both('Round and round like a shop door! Is Kit okay?', 'She is a delicate shade of mint.'),
      ],
    },
  },
  {
    player: 'razz',
    lines: {
      lead: [
        both('Razz in front! She bought the LANE, probably!', 'She enquired. It was not for sale.'),
      ],
    },
  },
];
