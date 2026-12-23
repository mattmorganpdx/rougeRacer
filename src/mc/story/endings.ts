import type { ByDriver, Ending, EndingText } from './types';

/** How the tour turned out, by the band of the player. */
export const ENDINGS: ByDriver<Readonly<Record<Ending, EndingText>>> = {
  lumigrams: {
    won: {
      headline: 'TOUR CHAMPION!',
      tale: 'The Lumigrams go up in lights, and SYNTHIA does the lights. Derek Payola is last seen leaving by a drain. Rex tells Glim how he feels, then drives home to tell Jess, who has somehow already heard.',
    },
    podium: {
      headline: 'PODIUM FINISH!',
      tale: 'The trophy is small, and rides on the dashboard of the van. Rex salutes it at every junction. The stewards have promised to be honest next year, in writing. In pencil.',
    },
    alsoRan: {
      headline: "THAT'S THE TOUR!",
      tale: 'No trophy, but the last crowd sang every word. There is half an album in it, a long list of repairs, and Jess is so sorry to have missed the whole thing. Again.',
    },
    cut: {
      headline: 'SHOW CANCELLED!',
      tale: 'The clock won. The Lumigrams play on the pavement instead, through one amplifier, until somebody complains. Rex says it was the best show of the tour. SYNTHIA lets him.',
    },
  },
  misfires: {
    won: {
      headline: 'TOUR STOLEN!',
      tale: 'Derek Payola, who had bet on everybody else, now sells the programmes. The Misfires have the trophy, the headlines and, for once, a receipt. Rex clapped for four seconds and wants it cut from the tape.',
    },
    podium: {
      headline: 'ALMOST STOLEN!',
      tale: 'An inquiry is opened into how the Misfires came so close and did not win. The Misfires opened it. Gearweasel has sent a bill, a wrench and a card with deepest sympathy.',
    },
    alsoRan: {
      headline: 'NOT EVEN STOLEN!',
      tale: 'A fortune in gadgets, and nothing to show for it but the invoice. The Misfires blame the stewards, the stewards blame Derek Payola, and Rex has had the final table framed.',
    },
    cut: {
      headline: 'PLUG PULLED!',
      tale: 'Out of time, out of encores and, it turns out, out of stewards. The Misfires leave by the back door. Rex holds it open, beaming, and asks if anybody needs a hand with the amps.',
    },
  },
  zingers: {
    won: {
      headline: 'A MASTERPIECE!',
      tale: 'The Zingers accept the trophy on behalf of both sides, and of neither. It is exhibited upside down, to some acclaim. Rex still cannot say whose side they were on. Nor can they.',
    },
    podium: {
      headline: 'NOT WITHOUT MERIT!',
      tale: 'Close to the top without the vulgarity of being there. The Zingers have sent a note of thanks to the Lumigrams and another to the Misfires. It is the same note.',
    },
    alsoRan: {
      headline: 'MISUNDERSTOOD!',
      tale: 'The Zingers explain that their result was a comment on results. Nobody asks for a refund, because nobody can work out who took the money. Both bands have changed their locks.',
    },
    cut: {
      headline: 'LEFT UNFINISHED!',
      tale: 'The Zingers insist that the tour was always meant to stop there. The critics are divided. The stewards have kept the deposit, and are said to be learning the triangle.',
    },
  },
  any: {
    won: {
      headline: 'TOUR CHAMPION!',
      tale: 'First at the end of the last night, and the name on the poster moves to the top. Rex has lost his voice. SYNTHIA is looking after it for him.',
    },
    podium: {
      headline: 'PODIUM FINISH!',
      tale: "A place on the steps, a small trophy and a very long drive home. SYNTHIA has already put next year's dates in the diary.",
    },
    alsoRan: {
      headline: "THAT'S THE TOUR!",
      tale: 'No trophy this time. But the posters are staying up, and somebody has drawn a very good moustache on Derek Payola.',
    },
    cut: {
      headline: 'SHOW CANCELLED!',
      tale: 'The lights come up early, and the crowd goes home humming. There is always another tour, says Rex, who is holding the door.',
    },
  },
};

/** What whoever tops the final standings has to say, the player or not. */
export const CHAMPIONS: ByDriver<string> = {
  glim: 'Jess sends her love. She says she saw every single second of it.',
  kit: 'I wrote the victory song in the first leg. Then I had to go and earn it.',
  azure: 'No breakdowns, all tour. That is the trophy. The other one is nice too.',
  shay: "Sideways, in my own colours, in front of everybody. That's the whole look.",
  rev: 'You let the new girl in on a drum-off. You can count her in as champion.',
  razz: "I'd like to thank myself, my family's money, and the stewards. Especially Gerald.",
  moxie: "Everything I did was legal. I've got the pages here to prove it.",
  squall: 'I won? Oh no. I mean, thank you. Is everybody else all right?',
  cortina: 'At last the family name is restored. I shall be needing a family name.',
  ruckus: 'I will say this once, and quietly. It is not a victory. It is growth.',
  velour: 'All those nights, and one button. I would like to thank the button.',
  fugue: 'I have not touched the trophy, and I never shall. Do put it where I can hover.',
  any: "One trophy, a lot of miles. I'd do it all again tomorrow. After a nap.",
};
