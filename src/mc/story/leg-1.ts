import { rex, rival, say, synthia, withoutZingers, withZingers } from './say';
import type { LegStory } from './types';

/**
 * The Opening Night. The cones start falling, the stewards start eating, and Rex starts a list.
 *
 * For every leg: a line may name what is at the venue it is said before, and nothing of the others. The GDD gives no pronoun
 * for Azure, Shay, Moxie, Squall, Derek Payola or Gearweasel, so neither do these.
 */
export const legOne: LegStory = {
  stops: [
    {
      lumigrams: [
        say(rex('Twelve dates! Three legs! One VAN! Who packed the spare wheel?'), synthia('You did. It is holding up the merchandise table.')),
        say(rex("Jess can't make opening night! A PAPERWORK emergency!"), synthia('How sad. Glim is here, however. Slightly out of breath.')),
      ],
      misfires: [
        say(rex('Good evening to the MISFIRES. There. I was polite.'), synthia('It took three attempts. I have kept the first two.')),
        say(rex('Derek Payola sent us a note! It says HAVE A LOVELY RACE!'), synthia('Wrapped round half a banknote. The other half follows later.')),
      ],
      zingers: [
        say(rex("A Zinger? ALREADY? They're not due until leg TWO!"), synthia('Early is a statement, I am told. The other two will be fashionably late.')),
        say(rex('So whose side is that? OURS? Or the MISFIRES?'), synthia('I did ask. The answer was a photograph of a staircase.')),
      ],
    },
    {
      lumigrams: [
        say(rex("Those cones just FELL off a Misfire's car! By ACCIDENT, they said!"), synthia('Forty cones. The boot holds six.')),
        say(rex('So I told the stewards! They wrote it all DOWN!'), synthia('On the back of a thank-you card. To Derek Payola.')),
      ],
      misfires: [
        say(rex('CONES! All over the road! Off a MISFIRE!'), synthia('Filed as litter. The stewards were very understanding. Suddenly.')),
        say(rex('Hang on! Do they drop them on their own BANDMATES?'), synthia('The cones do not check for membership.')),
      ],
      zingers: [
        say(rex('CONES! What did the Zingers make of the CONES?'), synthia('They found them derivative.')),
        say(rex('Derek Payola bought a Zinger LUNCH! So I bought one too!'), synthia('Both were accepted. Neither was finished.')),
      ],
    },
    {
      lumigrams: [
        say(rex('Fruit baskets! Every steward got a FRUIT BASKET!'), synthia('I sent mine back. I have no mouth, and no price.')),
        say(rex("Glim laughs EXACTLY like Jess! I'm starting a LIST!"), synthia('Do leave room at the bottom.')),
        withZingers(rex("We got a POSTCARD! It just says WE ARE COMING! In italics!"), synthia('Three signatures. All of them illegible, on purpose.')),
      ],
      misfires: [
        say(rex("A crate for the Misfires! It's TICKING!"), synthia('From Gearweasel. The invoice is made out to the band, and not to Derek.')),
        withoutZingers(rex('Jess would know what to do! She always vanishes before a race!'), synthia('Yes. It is quite the pattern.')),
        withZingers(rex("The Misfires got a POSTCARD! It's a drawing of a SHRUG!"), synthia('Three signatures. All of them illegible, and one of them smug.')),
      ],
      zingers: [
        say(rex('We lent a Zinger our spare TYRE!'), synthia('It is in a gallery now. It is called Regret, Number Four.')),
        say(rex('Glim and Jess have the same LAUGH! The Zingers noticed TOO!'), synthia('They said it was obvious. They say that of most things.')),
      ],
    },
    {
      lumigrams: [
        say(rex("More crates for the Misfires! They're HUMMING!"), synthia('The sender is a G. Weasel. The return address is a drain.')),
        say(rex('Glim and Jess both have pink nail varnish! On the SAME THUMB!'), synthia('It must be a very popular thumb.')),
      ],
      misfires: [
        say(rex('Derek Payola shook my hand! Now my WATCH is gone!'), synthia('You bought it back at the interval. You left a tip.')),
        say(rex('I asked Glim if she knew Jess! She dropped a whole TRAY!'), synthia('It was a heavy question.')),
      ],
      zingers: [
        say(rex("Somebody told the stewards about Gearweasel's crates! Somebody HELPFUL!"), synthia('And told Gearweasel about the stewards. In the same envelope.')),
        say(rex('So one favour for US, and one for the MISFIRES?'), synthia('They call it harmony.')),
      ],
    },
  ],
  any: [
    say(rex("New faces! New cars! I've learned EVERYBODY'S name! Nearly!"), synthia('You have learned four. One of them is yours.')),
    say(rex('The stewards look very well FED this year!'), synthia('Derek Payola sees to it personally.')),
  ],
  rivals: {
    glim: [
      say(rival('See you at the front. Save me some road.'), rex("She used my MICROPHONE! I'm never WASHING it!")),
      say(rival("Lovely driving. I'd love to say I saw it up close."), synthia('Glim is being gracious. Jess would have used a diagram.')),
    ],
    kit: [
      say(rival("I'm writing a song about beating you. It's only a chorus so far."), synthia('It is catchy. I would worry.')),
      say(rival("I'm FINE. It's only carsickness if you stop."), rex('Somebody get Kit a ginger biscuit! And a BUCKET!')),
    ],
    azure: [
      say(rival("Your back left sounds loose. I'll fix it. Tomorrow."), rex('Azure can HEAR that? From over THERE?')),
      say(rival("I don't do taunts. I do tyre pressures."), synthia('That was the taunt. The pressures are excellent.')),
    ],
    shay: [
      say(rival("That colour, on that car? Brave. I'd have said no."), synthia('Shay has enclosed a swatch.')),
      say(rival("I'll be the one going past sideways. Do look up."), rex("I'll look! I ALWAYS look!")),
    ],
    rev: [
      say(rival('I won my seat in a drag race. Want to see how?'), rex('YES! I mean, be careful! I mean, YES!')),
      say(rival('Count of four and I am gone. One.'), synthia('She left on two.')),
    ],
    razz: [
      say(rival("You're standing in my light."), synthia('It is my light. I lend it.')),
      say(rival("I've sent flowers to your garage. In advance."), rex("They're WILTED! She sent them WILTED!")),
    ],
    moxie: [
      say(rival('Rule twelve says no pushing. It never says no leaning.'), synthia('I have read rule twelve. That is regrettably correct.')),
      say(rival("I'm not cheating. I just read faster than you."), rex("That's not... is that ALLOWED? Synthia?")),
    ],
    squall: [
      say(rival("Hi. Sorry. I'm your rival, apparently. Is that all right?"), rex("Squall! You don't ask PERMISSION!")),
      say(rival("I baked you something. It isn't a trick. I checked."), synthia('It is a lemon drizzle. It is only a lemon drizzle.')),
    ],
    cortina: [
      say(rival("One doesn't race. One arrives before other people."), synthia('With a parking ticket from outside a chip shop.')),
      say(rival('My great-grandfather owned a chicane.'), rex('Did he? Is that a thing people OWN?')),
    ],
    any: [
      say(rival('You and me, then. Good. I was getting bored.'), rex("It's ON! It's so ON! Is it on?")),
      say(rival("Look in your mirror later. I'll wave."), synthia('I shall make a note of the wave.')),
    ],
  },
};
