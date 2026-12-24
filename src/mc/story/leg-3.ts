import { rex, rival, say, synthia, withoutZingers, withZingers } from './say';
import type { LegStory } from './types';

/** The Farewell Leg. Everything Derek Payola has bought starts to come apart, and Rex works it out. Nearly. */
export const legThree: LegStory = {
  stops: [
    {
      lumigrams: [
        say(rex('The dinner! Glim came! Then Jess! Then Glim! Never TOGETHER!'), synthia('The soup was warm both times.')),
        say(rex("The stewards' office has a new SIGN! PAYOLA AND SONS!"), synthia('There are no sons. Derek felt it looked established.')),
      ],
      misfires: [
        say(rex('The Misfires found out! About the BETS! There was SHOUTING!'), synthia('And a chord. It may be their best song yet.')),
        say(rex('So if a Misfire wins, Derek Payola loses EVERYTHING?'), synthia('I can see that you are torn. Take your time.')),
      ],
      zingers: [
        say(rex('Both bands want their money BACK! From the ZINGERS!'), synthia('They have been offered exposure.')),
        say(rex('And they sold the stewards their OWN rulebook!'), synthia('Signed. It cost a little extra.')),
      ],
    },
    {
      lumigrams: [
        say(rex("The rulebook's GONE! There's just a MENU in the folder!"), synthia('Rule four is now the fish.')),
        withZingers(rex("The Zingers say they'll help us at the end! Can we TRUST them?"), synthia('No. But one can rely on it.')),
        withoutZingers(rex("Gearweasel's building something BIG! The manhole won't SHUT!"), synthia('I have sent a card. One should be civil to neighbours.')),
      ],
      misfires: [
        say(rex("The gadgets aren't fussy any more! They'll get ANYBODY!"), synthia('Derek is paying by the hit.')),
        say(rex('Am I... was I cheering for a MISFIRE?'), synthia('It was a small cheer. I have it in stereo.')),
      ],
      zingers: [
        say(rex("I know what you're up to! You're on BOTH sides!"), synthia('They have a sign that says so, Rex. It is backlit.')),
        say(rex("Derek's FURIOUS! I'M furious! We AGREED about something!"), synthia('The Zingers have brought everyone together. I believe that was the piece.')),
      ],
    },
    {
      lumigrams: [
        say(rex('I played the stewards my TAPE! They went very QUIET!'), synthia('One of them has returned a pineapple. It is a beginning.')),
        say(rex("I've worked it OUT! The clips! The laugh! Glim is..."), synthia('Yes, Rex?'), rex("...Jess's COUSIN!")),
      ],
      misfires: [
        say(rex("The stewards want DOUBLE! And Derek's out of CASH!"), synthia('They were offered a fruit basket. They have seen that fruit before.')),
        say(rex('Glim wished the Misfires LUCK! So did Jess! Same WORDS!'), synthia('Same handwriting. What do you make of it?'), rex('They went to the same SCHOOL!')),
      ],
      zingers: [
        say(rex("The Zingers painted Glim for me! No, it's JESS! No, it's..."), synthia('Look at the hair clips, Rex.'), rex("TWINS! They're TWINS!")),
        say(rex('I made a secret TAPE of Derek! They gave it to the STEWARDS!'), synthia('And Derek a copy. With a bow on each.')),
      ],
    },
    {
      lumigrams: [
        say(rex("Derek Payola's in the stewards' box! In a steward's HAT!"), synthia('It does not fit. Nor does the story.')),
        say(rex("Last night! After this I'm telling Jess EVERYTHING! And Glim! SEPARATELY!"), synthia('A sound plan. Do leave a minute between them, for the hair.')),
      ],
      misfires: [
        say(rex("There's Derek! Dressed as a STEWARD! With the price tag ON!"), synthia('Everything has one tonight. That is rather the trouble.')),
        say(rex("Last night! Win it HONESTLY! Just ONCE! I won't tell ANYONE!"), synthia('It would be their greatest trick. Nobody would see it coming.')),
      ],
      zingers: [
        say(rex('Tonight they HAVE to choose! One winner! One SIDE!'), synthia('They have chosen. It is themselves. It was always themselves.')),
        say(rex('Last show! Is that... is a Zinger CRYING?'), synthia('Glycerine. But beautifully placed.')),
      ],
    },
  ],
  any: [
    say(rex("The last leg! I've started saying goodbye to the CHAIRS!"), synthia('They were very moved.')),
    say(rex("The stewards are on the TAKE! I'll say it! On AIR!"), synthia('You have. They are looking at a brochure.')),
  ],
  rivals: {
    glim: [
      say(rival("Win or lose, you're on my guest list."), rex("Am I on it? I WROTE it! Am I ON it?")),
      say(rival('Last dance. Light it up, Synthia.'), synthia('With pleasure. I have been saving the good stars.')),
    ],
    kit: [
      say(rival("If I win, I'm buying a car with windows that open."), rex("It's all she's ever WANTED!")),
      say(rival("Last song of the tour. It's loud, and it's about winning."), synthia('In D. Tempo: alarming.')),
    ],
    azure: [
      say(rival('I counted every bolt on my car. Twice. Did you?'), synthia('I would advise against answering.')),
      say(rival('One more race. Then everybody gives me my tools back.'), rex("I've only got the ONE! And the other one!")),
    ],
    shay: [
      say(rival("I've sewn the winner's sash. It's in my size."), synthia('It is. I took the measurements.')),
      say(rival('Last show, so no notes. Fine. One note. Slide.'), rex("That's the BEST note! That's my FAVOURITE note!")),
    ],
    rev: [
      say(rival("The big finish. That's the drummer's job."), synthia("And afterwards, the road crew's.")),
      say(rival("Last one. I'm hitting everything. Not you. Probably."), rex('Probably? PROBABLY?')),
    ],
    razz: [
      say(rival("I've ordered the trophy cabinet. Do hurry up and lose."), synthia('It has one shelf. And a mirror.')),
      say(rival("Nobody has ever told me no. You're not going to start."), rex("I'LL start! NO! Ha! How's THAT?")),
    ],
    moxie: [
      say(rival('No rule says you have to finish ahead of me.'), synthia('Nor one that says it will be easy.')),
      say(rival('Last page. I saved the best loophole for tonight.'), rex('Somebody take that book AWAY from Moxie!')),
    ],
    squall: [
      say(rival("I'd like to win one. Just to see. Sorry."), rex("That's so SWEET! No! Stop it! Be a VILLAIN!")),
      say(rival("Whatever happens tonight, you've been lovely to bump into."), synthia('Repeatedly, by my records.')),
    ],
    cortina: [
      say(rival("I've had the family crest repainted. It's a swan. Or a goose."), synthia('It is a duck. A proud one.')),
      say(rival('Win or lose, one dines with the mayor.'), synthia('The mayor has asked for a description.')),
    ],
    ruckus: [
      say(rival('We backed you to win. And to lose. Do choose one.'), synthia('They have a receipt for each.')),
      say(rival("If it is me tonight, it isn't winning. It is growth."), rex("It's called WINNING! There's a CUP!")),
    ],
    velour: [
      say(rival('Four on the floor. You are the one who is late.'), synthia('By a sixteenth. She is quite right.')),
      say(rival('The last night is the first night again. It is a loop.'), rex("It is NOT! It's the END! I brought TISSUES!")),
    ],
    fugue: [
      say(rival("I won't bump you. I will simply have been there first."), synthia('An unsettling use of the tense.')),
      say(rival('A finale. How literal. I shall be attending ironically.'), rex("You can't WIN ironically! Can you? CAN they?")),
    ],
    any: [
      say(rival('One of us is going home disappointed. Pack.'), rex("Don't pack! NOBODY pack!")),
      say(rival('Last night. No excuses. No encores.'), synthia('Stirring. That is not quite how encores work.')),
    ],
  },
};
