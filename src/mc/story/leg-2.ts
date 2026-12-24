import { rex, rival, say, synthia, withoutZingers, withZingers } from './say';
import type { LegStory } from './types';

/** The Difficult Second Leg. The Zingers turn up, on both sides, the gadgets get bigger, and Rex arranges a dinner. */
export const legTwo: LegStory = {
  stops: [
    {
      lumigrams: [
        withZingers(rex('Who are THEY? Three of them! Not SMILING! At the SEASIDE!'), synthia('The Zingers. Art-rock. They have arrived in the middle, on purpose.')),
        withZingers(rex("I asked whose side they're on! They said BOTH!"), synthia('And sent two invoices.')),
        withoutZingers(rex('Second leg! My voice is GONE! Can you hear that it is GONE?'), synthia('I can hear every part of it.')),
        withoutZingers(rex('The Misfires have a new truck! It says NOT GADGETS on the side!'), synthia('In quotation marks.')),
        say(rex("Jess says she's never MET Glim! But she knew her shoe size!"), synthia('A lucky guess. To the nearest half.')),
      ],
      misfires: [
        withZingers(rex('The Misfires have been out-SMUGGED! By the ZINGERS!'), synthia('Three of them. Derek offered them a contract. They have framed it.')),
        withZingers(rex("They're playing BOTH sides! That's CHEATING!"), synthia('The Misfires agree. They are furious not to have thought of it.')),
        withoutZingers(rex('New leg, new gadgets! I can hear that truck CLANKING!'), synthia('Derek Payola calls it percussion.')),
        withoutZingers(rex('The stewards waved at the Misfires! With BOTH hands!'), synthia('Then somebody was holding their envelopes.')),
        say(rex('Where is JESS? She was going to help me BOO!'), synthia('Closer than you think. She usually is.')),
      ],
      zingers: [
        say(rex("The other two are here! That's all THREE! Nobody's SMILING!"), synthia('That is them smiling.')),
        say(rex("They've signed with US! And with the MISFIRES! On one PAGE!"), synthia('In different inks. It was very tasteful.')),
        say(rex("They asked Glim for Jess's number! She KNEW it!"), synthia('A remarkable memory. Let us say no more.')),
      ],
    },
    {
      lumigrams: [
        say(rex('The stewards got new JACKETS! With a tiny Misfire LOGO!'), synthia('It is very small. So is their field of vision.')),
        withZingers(rex('The Zingers warned me about a gadget! How NICE of them!'), synthia('They also sold the Misfires the batteries.')),
        withoutZingers(rex('I found a gadget in OUR van! I have BURIED it!'), synthia('That was our toaster.')),
      ],
      misfires: [
        say(rex("Have you SEEN the gadget bill? It's longer than the set list!"), synthia("The band is paying it. There is a line for Derek's lunch.")),
        say(rex('But Derek told them it was all FREE!'), synthia('Derek told them it was freeing. The contract is quite poetic.')),
      ],
      zingers: [
        say(rex('WHO told the Misfires where we keep our spare fuses?'), synthia('The same band who told us where they keep their crates.')),
        say(rex('So are they helping US or the MISFIRES?'), synthia('They describe it as a duet. Both of you are backing vocals.')),
      ],
    },
    {
      lumigrams: [
        say(rex("Gearweasel's been PROMOTED! It says so on the crates!"), synthia('Head of Accidents. There is a small ceremony, in the drain.')),
        say(rex('My list is forty things long! Same hair clips! Same walk! Same MUG!'), synthia('And what do you conclude, Rex?'), rex("That they should MEET! They'd get on SO well!")),
      ],
      misfires: [
        say(rex('Even the Misfires are checking under their OWN cars now!'), synthia('Gearweasel has not been paid. It is wise to look.')),
        say(rex("I should be DELIGHTED! Why am I worried about a MISFIRE?"), synthia('It is called a conscience. I have turned it up a little.')),
        say(rex("I'm making a LIST! Glim and Jess have the same MUG!"), synthia('There are many mugs, Rex. Do keep going.')),
      ],
      zingers: [
        say(rex('The stewards tried to bribe a ZINGER! It went the wrong WAY!'), synthia('They now own a very large painting, and no money.')),
        say(rex("They've written a song about my list! The one about Glim and Jess!"), synthia('Nine minutes. The answer is in the chorus.'), rex('I went for SNACKS in the chorus!')),
      ],
    },
    {
      lumigrams: [
        say(rex("I've got it on TAPE! Derek Payola! An envelope! A STEWARD!"), synthia('You left the lens cap on. The audio, however, is exquisite.')),
        say(rex('And I invited them BOTH to dinner! Glim AND Jess! One table!'), synthia('I shall prepare two entrances, and one soup.')),
      ],
      misfires: [
        say(rex('Derek Payola has been BETTING! On EVERYBODY ELSE!'), synthia('Against the Misfires. It was in the small print. I enlarged it.')),
        say(rex('Somebody should TELL them! Not ME! But SOMEBODY!'), synthia('We are on the air, Rex. Somebody just did.')),
      ],
      zingers: [
        say(rex('Derek Payola says the Zingers are MISFIRES now!'), synthia('And you say they are ours. They sent you both the same birthday card.')),
        say(rex("One day they'll have to pick a SIDE!"), synthia('They have. The outside. They say it has the better view.')),
      ],
    },
  ],
  any: [
    say(rex("Second leg! I've lost a glove, a hat and my VOICE!"), synthia('The voice came back. I was not consulted.')),
    say(rex('The gadgets are getting BIGGER! Is nobody CHECKING them?'), synthia('They are checked hourly. For batteries.')),
  ],
  rivals: {
    glim: [
      say(rival("You're good. I had to redo my hair twice."), synthia('I counted three. The third was for luck.')),
      say(rival('If anybody asks, I was never at the garage.'), rex('Which garage? WHOSE garage? Why would I ASK?')),
    ],
    kit: [
      say(rival("Verse two is about you in my mirror. It's a sad verse."), synthia('I have checked the metre. And the mirror.')),
      say(rival("My sister says I brake too late. My sister isn't HERE."), synthia('Let us leave that where it is.')),
    ],
    azure: [
      say(rival('I rebuilt a gearbox this afternoon. To relax.'), synthia('Azure has a very specific idea of relaxing.')),
      say(rival("Try the brake. It's the pedal that still looks new."), rex('OOF! Is there a spanner for THAT?')),
    ],
    shay: [
      say(rival("I hemmed three jackets on the way here. I'm rested."), rex("One of those was MINE! It's PERFECT!")),
      say(rival("You drive like a straight line. Own it. Or don't."), synthia('A critique. I would frame it.')),
    ],
    rev: [
      say(rival('New girl, second leg, still here. You noticed, right?'), rex('We noticed! The FLOOR noticed!')),
      say(rival("I don't do quiet laps."), synthia('The seismographs concur.')),
    ],
    razz: [
      say(rival('I bought the company that makes your tyres. Enjoy them.'), synthia('She did. The receipt came on a cushion.')),
      say(rival('Losing is for people without lawyers.'), rex('Can she DO that? Synthia? Can she DO that?')),
    ],
    moxie: [
      say(rival('Page thirty is blank. Do you know what that MEANS?'), synthia('That the printer jammed.')),
      say(rival('Go on, report me. I know all their birthdays.'), rex('So do I! I sent CARDS! Nobody wrote BACK!')),
    ],
    squall: [
      say(rival("If I pass you, could you pretend you don't mind?"), synthia('That is the kindest threat I have on file.')),
      say(rival("They gave me a button. I don't know what it does. Sorry."), rex("DON'T press it! Squall! Put the button DOWN!")),
    ],
    cortina: [
      say(rival('The Duchess is never overtaken. Merely admired from the front.'), synthia('An unusual angle to be admired from.')),
      say(rival('I shall play the anthem when I win. My anthem.'), rex('On the SAX? Is it long? How LONG is it?')),
    ],
    ruckus: [
      say(rival('I am not blocking anybody. I am a point of view.'), synthia('It is a hearse, Rex, and it is parked across the argument.')),
      say(rival('Are you leading? How unfortunate for you.'), rex('Why is he WHISPERING? It makes it so much WORSE!')),
    ],
    velour: [
      say(rival('My laps are all the same. Yours have ideas.'), synthia('I compared her last two. I thought the tape had stuck.')),
      say(rival('I press one button a night. Tonight it is yours.'), rex('WHAT button? Nobody PANIC! What BUTTON?')),
    ],
    fugue: [
      say(rival('I have never touched a steering wheel. You should try it.'), rex("Then who's DRIVING? Fugue! Who is DRIVING?")),
      say(rival("You didn't hear me arrive. Nobody does."), synthia('I did. I had filed it under draughts.')),
    ],
    any: [
      say(rival("Still here? Good. It's no fun without you."), synthia('A compliment, lightly armed.')),
      say(rival("I've had your name taken off the dressing room. For now."), rex("Doors are MY job! And I'd NEVER!")),
    ],
  },
};
