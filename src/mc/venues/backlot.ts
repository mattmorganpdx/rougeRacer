import { both, rex, synthia } from '../beats';
import type { VenueBank } from '../types';

/** Backlot Boulevard: the stages, the four sets, the robot, the wheel, the fountain and, except at night, the dawn. */
export const backlot: readonly VenueBank[] = [
  {
    lines: {
      venueIntro: [
        both('Backlot Boulevard! Where the MAGIC gets made!', 'It is plywood, Rex. Very good plywood.'),
        both('Four sets! One road! Did anybody tell the actors?', 'A memo was sent. It was in the wrong script.'),
        both('We drive THROUGH the cowboy town! At SPEED!', 'The saloon is one inch deep. Do not stop for a drink.'),
        both('Is that robot finished?', 'It has one arm and a deadline. It is trying its best.'),
        both('I once auditioned on this lot! For a HAT!', 'You were very convincing. They cast a taller hat.'),
        synthia('Backlot Boulevard. Every door says ON AIR. They mean us.'),
      ],
      titleIdle: [
        both('Do you think they need a leading man?', 'They have a robot. It knows its lines.'),
      ],
      'countdown.grid': [
        rex('Quiet on the set! Except the ENGINES!'),
      ],
      raceStart: [
        both('And... ACTION! ACTION! I always wanted to say that!', 'You have said it nine times since breakfast.'),
      ],
      longDrift: [
        both('Hold that slide! Keep ROLLING!', 'The cameras are. So are two of the tyres.'),
      ],
      wallHit: [
        both('Into the scenery! Was that a real wall?', 'It was the only one on the lot.'),
        both('CUT! No? We keep going?', 'We always keep going. It is live.'),
      ],
      checkpoint: [
        both('That gate is lit like a film star!', 'I did my own lighting.'),
      ],
      lapComplete: [
        both('Past the giant slate! Take two!', 'There are no second takes. There are laps.'),
        both('Round the fountain and home! What a SHOT!', 'We have it from eleven angles. Nine are of the fountain.'),
        both('Cowboys, robots, prizes, PLANETS! In one lap!', 'And a catering truck. It is the best reviewed of them.'),
      ],
      finalLap: [
        both('Final scene! Give it everything!', 'Please leave the prize wheel as you found it.'),
      ],
      showtime: [
        both('Somebody get a camera on THAT!', 'All of them are. I moved them.'),
      ],
      lowTime: [
        both("We're nearly out of film!", 'And time. The time is the pressing one.'),
      ],
      timeUp: [
        both("That's a wrap! NO! I meant it the BAD way!", 'The scene will be marked as missing.'),
      ],
      'finish.win': [
        both('Print it! That one goes in the PICTURE!', 'It is the picture. The robot has been recast.'),
      ],
    },
  },
  {
    variants: ['standard', 'reverse', 'extended'],
    lines: {
      venueIntro: [
        both('Five in the MORNING, Synthia! Who races at five?', 'The light is free until seven.'),
      ],
      titleIdle: [
        both('Look at that sunrise! Is it painted?', 'That one is real. The one on stage one has more takes.'),
      ],
      'countdown.retry': [
        synthia('The sun has gone back to its mark.'),
      ],
    },
  },
  {
    variants: ['night'],
    lines: {
      venueIntro: [
        both('Everybody has gone HOME! We have the lot to ourselves!', 'The planets are on a timer. Do hurry.'),
      ],
      titleIdle: [
        both('A studio after dark! Is it haunted?', 'Only by an understudy.'),
      ],
    },
  },
  {
    variants: ['extended'],
    lines: {
      venueIntro: [
        both("There's a PIRATE SHIP! In a car park!", 'It is half a ship. The other half is a boat house.'),
        both('Round the water tank! Is that a SHARK?', 'It is a fin. Nobody has asked it about the rest.'),
      ],
    },
  },
  {
    player: 'glim',
    lines: {
      lead: [
        both('Leading lady! Leading CAR! Leading EVERYTHING!', 'Your notes will be passed to the director.'),
      ],
    },
  },
  {
    player: 'razz',
    lines: {
      raceStart: [
        both('Razz wants a bigger trailer!', 'It is being towed ahead of the field. By Razz.'),
      ],
    },
  },
  {
    player: 'cortina',
    lines: {
      'finish.podium': [
        both('Cortina is doing an acceptance speech!', 'It was written before the start. It thanks a duke.'),
      ],
    },
  },
];
