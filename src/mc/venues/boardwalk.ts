import { both, rex, synthia } from '../beats';
import type { VenueBank } from '../types';

/** Neon Boardwalk: the seaside, the pier, the hill and, except at night, the sunset. */
export const boardwalk: readonly VenueBank[] = [
  {
    lines: {
      venueIntro: [
        both('Neon Boardwalk! Mind the seagulls!', 'They have been briefed. They did not take notes.'),
        both('The Boardwalk! Where I met Jess! Or Glim!', 'It was a Tuesday. You have never been sure.'),
        both('There is a road THROUGH the pier! Who does that?', 'The arcade was asked. It said yes to the noise.'),
        synthia('Neon Boardwalk. Sand, sea, and a hairpin with a view.'),
      ],
      lapComplete: [
        both('Past the stage, and the crowd goes up!', 'So did your voice. One full octave.'),
      ],
      finalLap: [
        both('Last one! Leave it all on the Boardwalk!', 'Except the paint, please.'),
      ],
    },
  },
  {
    variants: ['standard', 'reverse', 'extended'],
    lines: {
      titleIdle: [
        rex('Sunset on the Boardwalk, folks. My hair can feel it.'),
      ],
      'countdown.retry': [
        synthia('I have reset the sunset. Carry on.'),
      ],
    },
  },
  {
    variants: ['night'],
    lines: {
      venueIntro: [
        both('The sun went DOWN! Did you know it could?', 'I let it. It had been holding that pose since May.'),
      ],
      titleIdle: [
        both('Look at that moon over the Boardwalk!', 'It is on loan from the lighting department.'),
      ],
    },
  },
  {
    variants: ['extended'],
    lines: {
      venueIntro: [
        both('The long way! Right round the relay station!', 'It carries my voice. Do not park on it.'),
        both('Those are BIG dishes! What are they listening to?', 'You, mostly. They have asked for a day off.'),
      ],
      lapComplete: [
        both('All the way round the mast and back to the stage!', 'Reception was excellent. So was the cornering.'),
      ],
    },
  },
  {
    player: 'glim',
    lines: {
      'bestLap.fastest': [
        rex("She's the fastest thing on the Boardwalk! In PINK!"),
      ],
    },
  },
  {
    player: 'glim',
    variants: ['standard', 'reverse', 'extended'],
    lines: {
      raceStart: [
        rex("Pink hair, orange sky, I'm already crying!"),
      ],
      lead: [
        both('Nothing ahead of her but sunset!', 'And corners. Please mention the corners.'),
      ],
    },
  },
  {
    player: 'kit',
    lines: {
      'finish.podium': [
        both("She's on the podium! She's writing a LYRIC on it!", 'Verse two is about the chicane. It is bitter.'),
      ],
    },
  },
  {
    player: 'shay',
    variants: ['standard', 'reverse', 'extended'],
    lines: {
      raceStart: [
        both("Shay's away! The car matches the SUNSET!", 'The sunset was adjusted at rehearsal.'),
      ],
    },
  },
  {
    player: 'rev',
    lines: {
      lead: [
        both('Rev leads! Look at that GRIN!', 'It is visible from the pier.'),
      ],
    },
  },
];
