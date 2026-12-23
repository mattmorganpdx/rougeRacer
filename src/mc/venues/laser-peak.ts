import { both, rex, synthia } from '../beats';
import type { VenueBank } from '../types';

/** Laser Peak: the village, the hairpins, the observatory, the lake and the hole through the mountain. */
export const laserPeak: readonly VenueBank[] = [
  {
    lines: {
      venueIntro: [
        both('Laser Peak! I brought THREE scarves!', 'You are wearing them on one arm, Rex.'),
        both('Those lasers! Who is up there running them?', 'I am. I have been up there since four.'),
        both('We are racing across a LAKE! On ICE!', 'On a road, on a bank, across the ice. Breathe out.'),
        both('I took Jess skiing here! She vanished at eight!', 'And Glim played the village at nine. Small mountain.'),
        synthia('Laser Peak. Up, over, down. The lake is optional.'),
      ],
      titleIdle: [
        both('I can see my breath! It has VOLUME!', 'It is mostly hairspray. Stand back from the fondue.'),
        rex('Free cocoa for the crew! I have had nine!'),
        both('There is a guitar in the lake! A big one!', 'I carved it. It is in tune until spring.'),
      ],
      raceStart: [
        both('Out of the village! Hold on to your cocoa!', 'The chalets have been asked to hold theirs.'),
        both("They're off! Snow is falling off the ROOFS!", 'That was your voice. Please aim it uphill.'),
      ],
      checkpoint: [
        both('Through the gate! My ears just popped!', 'Those are your headphones, Rex.'),
        synthia('Checkpoint. The mountain has noticed you.'),
      ],
      longDrift: [
        both('Sideways up a MOUNTAIN! Can you DO that?', 'The mountain has not objected.'),
        both('That slide could be seen from the valley!', 'The valley has sent a postcard. It says seven.'),
      ],
      wallHit: [
        both('Into the netting! Is the wall all right?', 'It is padded. It was expecting somebody.'),
        rex('OOF! There goes the snow off the barrier!'),
      ],
      showtime: [
        both('SHOWTIME on the mountain! Look at those LASERS!', 'I have turned them all the way round to watch.'),
        both('The whole sky has gone PINK! And GREEN!', 'The green is the aurora. I am accompanying it.'),
      ],
      lapComplete: [
        both('Back through the village! The bells are ringing!', 'That is one goat. It is very committed.'),
        both('All the way round the mountain! And down again!', 'Down was the easy half. It usually helps.'),
      ],
      finalLap: [
        both('One more time over the top! My heart! My HAIR!', 'Both are rated for altitude.'),
        synthia('Last lap. The lasers and I will see you up there.'),
      ],
      lowTime: [
        both('The clock is FREEZING! No, it is still going!', 'I would not freeze it. Go faster, please.'),
      ],
      lead: [
        both('First on the mountain! Nothing ahead but snow!', 'And bends. The snow is on the outside of those.'),
      ],
      'finish.win': [
        both('KING of the mountain! QUEEN of it! ALL of it!', 'The mountain has agreed to be named after the car.'),
      ],
      timeUp: [
        both('No! So close to the cocoa!', 'I have asked them to keep it warm.'),
      ],
    },
  },
  {
    variants: ['standard', 'night', 'extended'],
    lines: {
      venueIntro: [
        both('Five hairpins UP! Then it all falls away!', 'It is called a descent. The brakes are on the left.'),
      ],
    },
  },
  {
    variants: ['reverse'],
    lines: {
      venueIntro: [
        both('Up the fast side! Down the HAIRPINS!', 'Gravity has been informed. It is looking forward to it.'),
      ],
    },
  },
  {
    variants: ['night'],
    lines: {
      venueIntro: [
        both('It was ALREADY dark! How is it DARKER?', 'It was evening. This is what evening was hiding.'),
      ],
      titleIdle: [
        rex('The moon is going down! It looks like a peach!'),
      ],
    },
  },
  {
    variants: ['extended'],
    lines: {
      venueIntro: [
        both('The snow bowl is OPEN! There is a snowman!', 'It has headphones. It has not heard about the race.'),
      ],
      lapComplete: [
        both('Did you wave at the snowman? I waved!', 'It nodded. That was the bass.'),
      ],
    },
  },
  {
    player: 'glim',
    lines: {
      'finish.podium': [
        both("She's on the podium! Jess is missing the VIEW!", 'I expect Jess has a very good view of it.'),
      ],
    },
  },
  {
    player: 'squall',
    lines: {
      raceStart: [
        both('Squall is away! Mind the ice, Squall!', 'An apology to it went out this morning.'),
      ],
    },
  },
];
