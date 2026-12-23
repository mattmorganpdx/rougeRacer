import type { DriverDef } from '../race/roster';
import { both, rex, synthia } from './beats';
import type { McBank } from './types';

/**
 * By the band of the player: where Rex's bias lives. He manages the Lumigrams, so he cheers for one of them and suffers
 * through a good race by a Misfire. SYNTHIA backs nobody, and lets him know that she can hear it.
 *
 * True for anyone in the band, so never "she" or the player's name. The pools (`overtake.misfires` and so on) join the set of
 * every rival in that band.
 */
export const BAND_LINES: Readonly<Record<DriverDef['band'], McBank>> = {
  lumigrams: {
    'countdown.grid': [
      rex('Nine cars! Four of them are Misfires! Boo!'),
      rex('Boo the Misfires now, folks, beat the rush!'),
      synthia('Four Misfires, four bandmates, and you. At the back.'),
    ],
    'countdown.retry': [
      rex('Fresh start! Same Misfires, sadly!'),
    ],
    'raceStart.field': [
      both("They're off! Hiss at the red one, that's Razz!", 'The red one owns the paint company.'),
      both("Go! Moxie's been reading the rules! Bad sign!", 'Page nine now has a hole in it.'),
    ],
    driftWall: [
      both('No! It was going so well!', 'It was. Then it was a wall.'),
    ],
    wallHit: [
      rex('Ooh! I felt that in my shoulder pads!'),
    ],
    checkpoint: [
      both('Checkpoint! Somebody hug me!', 'I am made of light, Rex.'),
      rex('Through the gate and still gorgeous!'),
    ],
    lowTime: [
      rex("I've got nine fingernails left! Eight!"),
    ],
    'bestLap.fastest': [
      both('Quickest one today! The QUICKEST!', 'He is correct. I have noted the date.'),
      both('Fastest lap! Put it on a poster!', 'In a large typeface. It has earned one.'),
    ],
    newRecord: [
      both('New record! NEW RECORD! Call my mother!', 'Your mother is already on line two.'),
    ],

    'overtake.lumigrams': [
      both('Past {rival}! Is it still friendly?', 'The loser carries the amps. So, no.'),
      both('{rival} got passed by a BANDMATE!', 'It will be mentioned at rehearsal. Every rehearsal.'),
      both('Sorry, {rival}! All in the family!', 'The van will be very quiet tonight.'),
      synthia('{rival} has been passed. The set list is under review.'),
    ],
    'overtake.misfires': [
      both("Past {rival}! That's one for the GOOD guys!", 'Rex keeps a tally. It is inside his jacket.'),
      both("{rival} is BEHIND! Wave! No! Don't wave!", 'Several thousand people have now waved.'),
    ],
    'overtaken.misfires': [
      both('{rival} went by! Boo! Everybody! BOO!', 'I have turned the crowd up. And you down.'),
    ],
    'overtaken.lumigrams': [
      both('{rival} goes by and toots the horn!', 'Two notes. Both of them smug.'),
      both('{rival} sneaks past! With a WINK! I saw it!', 'Revenge for the last sandwich, I believe.'),
      both("It's fine! {rival} is one of OURS! Is it fine?", 'It is fine for {rival}.'),
    ],
    overtaken: [
      rex('Hey! HEY! One at a time, please!'),
    ],
    'overtaken.razz': [
      both('No! Not Razz! Anyone but Razz!', 'She has sent a thank-you card. It is an invoice.'),
    ],
    'overtaken.squall': [
      both("Passed by Squall! I can't even be angry!", 'You may be mildly disappointed.'),
    ],
    'overtaken.shay': [
      rex("Shay's past! That was gorgeous! I mean, oh no!"),
    ],

    topThree: [
      both("Top three! That's a podium! That's STAIRS!", 'The {place} step, at present. Do not run.'),
      both('Top three! I can smell the champagne!', 'That is your fourth coffee.'),
    ],
    lead: [
      rex("P1! P1! What's the P for? PERFECT!"),
      both('First! FIRST! Somebody tell the stage crew!', 'They know. I have changed the running order.'),
    ],
    leadLost: [
      both('The lead is GONE! It was right there!', 'It is still right there. Slightly further up.'),
      both('That was OURS! We were keeping it WARM!', 'It is still warm. Do hurry.'),
    ],
    'leadLost.misfires': [
      both('A MISFIRE leads! Cut the feed! Cut the feed!', 'Derek Payola has paid for the next minute.'),
    ],
    lastPlace: [
      both("Dead last? That's fine! That's a comeback!", 'That is the first half of one.'),
      rex("Last! I'm not worried! Who's worried? Me! I am!"),
    ],

    contact: [
      synthia('Contact with {rival}, {speed}. Still speaking, I think.'),
    ],
    trickWarn: [
      both('LOOK OUT! {rival}! Look out, look OUT!', 'You may let go of the desk, Rex.'),
    ],
    trickHit: [
      both('CHEAT! CHEAT! {rival} is a CHEAT!', 'It is on the business card.'),
      both("That's IT! Hold my jacket! No, don't, it's satin!", '{rival} is doing two hundred. Sit down, Rex.'),
    ],
    trickDodged: [
      both('HA! HA HA! In your FACE, {rival}!', 'Beautifully avoided. The driving, not the tone.'),
      rex("Glam BEATS gadgets! Put that on a T-SHIRT!"),
    ],
    'contact.misfires': [
      both('{rival}! Keep your paint to YOURSELF!', 'It has been shared, at {speed}. A poor match.'),
    ],
    'contact.own': [
      both('Say sorry to {rival}! Out the WINDOW!', 'At {speed}, it will need a megaphone.'),
    ],
    'contact.own.misfires': [
      both("Oops! {rival}! Oops! I'm SO... hee!", 'Contact at {speed}. That was not an oops.'),
    ],
    'contact.moxie': [
      both("I'm coming down there, Moxie! I'm not! But STILL!", 'Wise. {speed}, and Moxie was relaxed.'),
    ],

    rivalWin: [
      both("{rival} WINS! That's our band! That's... oh.", 'You may be happy and sad. I have two sliders.'),
      both('{rival} WINS! Group hug! Where IS everybody?', 'Some of the group are still driving.'),
    ],
    'finish.win': [
      both('First place! FIRST! What a drive!', 'The headline slot is yours. Do bring the car.'),
    ],
    'finish.podium': [
      both('So close! Next time, the whole cake!', 'Today, {place}. A respectable slice.'),
      rex("That's a trophy! A smaller trophy! Still SHINY!"),
    ],
    'finish.last': [
      both("Last! Come here! I've got a blanket!", 'It is a flag, Rex. But a kind thought.'),
    ],
    timeUp: [
      both("It's fine! I'm fine! Are you fine?", 'He is not fine. Please try again.'),
    ],
    'timeUp.podium': [
      both("That was a podium! I'd bought the FRAME!", 'I hope you kept the receipt.'),
    ],
    'timeUp.midfield': [
      rex("Out of time in {place}! And I'm out of tissues!"),
    ],
    'timeUp.last': [
      both('Out of time AND last? Do something, Synthia!', 'I could dim the scoreboard.'),
      both("They're only numbers! Two numbers! Both bad!", 'I have rounded them, out of kindness.'),
    ],
  },

  misfires: {
    'countdown.grid': [
      rex('Five Lumigrams! Three Misfires! And... you.'),
      rex("I'm impartial! Go Lumi... go EVERYBODY!"),
      synthia('Five Lumigrams ahead. Rex has winked at each one.'),
    ],
    'countdown.retry': [
      rex('Another go? For a MISFIRE? Fine! FINE!'),
      synthia('Once more. The stewards have been topped up.'),
    ],
    'raceStart.field': [
      both('Come on, Lumi... LADIES AND GENTLEMEN!', 'A narrow escape, Rex.'),
      both('A Misfire at the BACK! Where they belong!', 'I shall note that as impartial.'),
      both('Lumigrams, RUN! I mean, drive! I mean, hello!', 'Hello, Rex.'),
    ],
    longDrift: [
      both("It's a good slide! I don't WANT it to be good!", 'The angle does not know who is driving.'),
      rex('Still sliding! Boo! Boo, but... wow! Boo!'),
    ],
    driftWall: [
      both('Lovely sli... WALL! Ha! I mean, oh no! Ha!', 'You laughed twice, Rex.'),
      both('Into the wall! Who put that there? THANK YOU!', 'It was the council.'),
      synthia('The drift has ended. Rex is biting his sleeve.'),
    ],
    wallHit: [
      both('WALL! Ha ha! Is everybody... ha! Okay?', 'Your concern is touching. And audible.'),
      both('Right into the barrier! What a LOVELY barrier!', 'I will pass that on to the barrier.'),
      rex('Ooh, that must have hurt! Show it AGAIN!'),
    ],
    checkpoint: [
      both('Through the gate. More time. Hooray. Ahem.', 'That hooray was four seconds late.'),
      both('Synthia, could the gate be... smaller?', 'It could. It will not be.'),
      rex('Checkpoint! Fine! Take the seconds! TAKE them!'),
    ],
    trickWarn: [
      both('{rival} is up to something! Should I SAY? I said!', 'That was very sporting. It hurt, I could tell.'),
    ],
    trickHit: [
      both('A Misfire got TRICKED! HA! By {rival}! HA!', 'You are standing on the desk, Rex.'),
      both("Oh dear! What a shame! Somebody play it AGAIN!", 'From three angles. I know what you like.'),
    ],
    trickDodged: [
      both('Missed? It MISSED? Oh. Oh, well DONE. I suppose.', 'It takes one to know one.'),
    ],
    trickOwn: [
      rex("BOO! I'm allowed to boo! It's in my CONTRACT!"),
      both('Did the stewards see that? They SAW that!', 'They saw an envelope. They are counting it.'),
    ],
    lowTime: [
      both("Time's nearly up! What a... what a PITY!", 'You are counting along, Rex.'),
      both('Tick tock! Sorry! That was the headset!', 'It was not the headset.'),
    ],
    lapComplete: [
      rex("That's a lap. For the villains. I'm FINE."),
      both('Round again! Do we HAVE to let them?', 'It is in the format, Rex.'),
    ],
    bestLap: [
      both('A best lap. For a Misfire. I clapped. ONCE.', 'I amplified it. You are welcome.'),
    ],
    'bestLap.fastest': [
      both('Fastest lap? That clock needs a new battery!', 'I am the clock, Rex.'),
      both('Fastest lap goes to a... to a... I need water.', 'To a Misfire. I have poured you some.'),
    ],
    finalLap: [
      both('Last lap! One more and I can stop smiling!', 'You may stop now. It was frightening people.'),
    ],
    glamFull: [
      both('A Misfire with a full METER! Hide!', 'Under the desk is traditional.'),
    ],
    showtime: [
      both('Why do MISFIRES get the pretty lights?', 'I do not pick sides. I pick colours.'),
    ],
    newRecord: [
      both('A record? For a MISFIRE? Write it in PENCIL!', 'It is in ink. I have excellent handwriting.'),
    ],
    'newRecord.beaten': [
      both('A personal best! And only {place}! Oh, LOVELY!', 'The improvement was real. So is your smile.'),
    ],

    overtake: [
      both('NO! Not all of them! Stop PASSING people!', 'It is a race, Rex. Now {place}.'),
      rex('A Misfire past everybody! I felt every single one!'),
    ],
    'overtake.lumigrams': [
      both('Not {rival}! Leave {rival} ALONE!', 'It was a clean pass. I am sorry, Rex.'),
      both('A fine pass on {rival}. Very fine. Ow.', 'Your professionalism is visible from here. Barely.'),
      both('A Misfire got {rival}! I MANAGE {rival}!', 'Then you will have notes.'),
      synthia('{rival} passed. Rex has turned his chair around.'),
    ],
    'overtake.misfires': [
      both('Past {rival}! There was SHOUTING! Both windows!', 'I have translated it as hello.'),
      both('{rival} got passed by a MISFIRE! Popcorn!', 'There were gestures. I blurred four.'),
      both("They can't STAND each other! It's wonderful!", 'They share a bus. With a line down the middle.'),
      synthia('{rival} passed, with a sneer. The sneer was returned.'),
    ],
    'overtaken.lumigrams': [
      both('{rival} goes by! YES! I mean, noted! YES!', 'Noted twice.'),
      both("THAT'S how you pass a Misfire, {rival}!", 'You are the neutral commentator, Rex.'),
      both("{rival}'s through! Did I cheer? I didn't cheer!", 'The cheer registered at one hundred and two.'),
      rex('Go on, {rival}! GO ON! Sorry! Wrong headset!'),
    ],
    'overtaken.misfires': [
      both('{rival} cut in on a BANDMATE! No shame!', 'There is a clause about it. It is encouraged.'),
      both('{rival} went by LAUGHING! At a bandmate!', 'Team spirit, as the Misfires understand it.'),
      both("A Misfire got a Misfire! I can't LOSE!", 'And yet one of them is ahead.'),
      synthia('{rival} is by. The band meeting will need a referee.'),
    ],

    topThree: [
      both('Top three! That is... a number! Of places!', 'It is {place}. You may say well done.'),
      both("That's the podium! Get your BOOTS off it!", 'It wipes clean.'),
      synthia('Now {place}. Rex is hiding the trophies in his coat.'),
    ],
    lead: [
      both('A Misfire leads. The weather is also nice.', 'Say the first part louder, Rex.'),
      both("The LEAD? I'm smiling! This is SMILING!", 'There are too many teeth in it.'),
      synthia('First place. Rex has asked me to check the sums.'),
    ],
    leadLost: [
      both('The lead is GONE! Oh, tragedy! Woo!', 'That woo is on the recording.'),
      both("The lead's slipped away! I'm beside myself!", 'Both of you look delighted.'),
    ],
    'leadLost.misfires': [
      both('{rival} robbed a MISFIRE! Who do I boo?', 'You have two hands. Boo in stereo.'),
    ],
    lastPlace: [
      both('LAST! Oh, what a... pfff... what a shame!', 'There is a cushion for laughing into.'),
      both('A Misfire in LAST! Nobody touch ANYTHING!', 'I have adjusted nothing. This is all natural.'),
    ],

    contact: [
      both('{rival} BUMPED a Misfire! I saw nothing!', 'There was contact at {speed}. You saw it all.'),
      both("Careful, {rival}! You'll catch something!", 'At {speed}, mostly paint.'),
      rex('Nice one, {rival}! I mean, NAUGHTY! Nice, though!'),
    ],
    'contact.misfires': [
      both('Misfire on Misfire! Somebody ring a BELL!', 'Round one. {speed}.'),
      both('{rival} and a bandmate! Do they LIKE each other?', 'Only in the photographs. {speed}.'),
      synthia('Contact with {rival}, {speed}. The insults were quicker.'),
    ],
    'contact.own': [
      both('Leave {rival} alone! I know where you PARK!', 'It is reserved parking. {speed}.'),
      both('That was {rival}! Stewards! STEWARDS!', 'They are at lunch. With Derek Payola. {speed}.'),
      both('RIGHT into {rival}! On purpose! I KNOW it!', 'At {speed}, I could not say. I could guess.'),
    ],
    'contact.own.misfires': [
      both('Straight into {rival}! Same BAND! Do carry on!', 'Impact at {speed}. That was the band meeting.'),
      rex('{rival} got it from a BANDMATE! Ha! Encore!'),
    ],

    rivalWin: [
      both('{rival} WINS! YES! A Lumigram! YES! Ahem. Yes.', 'Beautifully contained, Rex.'),
      both('{rival} beat the Misfires! Drinks are on ME!', 'You are holding a juice carton.'),
      rex("That's MY band! {rival}! I carry those AMPS!"),
    ],
    'rivalWin.misfires': [
      both("{rival} won! Well, at least it wasn't... no.", 'There is no good ending to that sentence.'),
    ],
    'finish.win': [
      both("A Misfire wins. And I'm happy for... somebody.", 'He will name them when he has found them.'),
      both("The headline slot! For a MISFIRE! I'm fine!", 'He has been under the desk since the last corner.'),
      both('Well... driven. There! I said it! Can I go?', 'You must let go of the trophy first, Rex.'),
    ],
    'finish.podium': [
      both('A podium. How... nice. For the podium.', 'It is {place} place. Rex will do the clapping.'),
      both('Not first! NOT first! Oh, hard luck! Hard LUCK!', 'You are skipping, Rex.'),
      rex("A trophy for a Misfire! It's a SMALL one! Good!"),
    ],
    'finish.midfield': [
      both('Nowhere near the podium! Oh, what a DAY!', 'Classified {place}. He means it kindly. He does not.'),
      both('A Misfire in the MIDDLE! I can live with that!', 'You are humming, Rex.'),
      rex("No trophy tonight! I'll be brave about it!"),
    ],
    'finish.last': [
      both('LAST! Strike up the BAND! The OTHER band!', 'They are all here. They finished some time ago.'),
      both("Dead last! I'm so sorry! I'm so HAPPY!", 'Both of those went out on air.'),
      rex('LAST! Would you sign this? For my WALL?'),
    ],
    timeUp: [
      both('Time! Oh no! Oh dear! Is there CAKE?', 'There is cake, Rex.'),
    ],
    'timeUp.podium': [
      both('On for a podium! And then NOT! Ha... hm.', 'Stopped in {place}. Do put the kazoo away.'),
    ],
    'timeUp.midfield': [
      rex('Out of time in {place}! What rotten, ROTTEN luck!'),
    ],
    'timeUp.last': [
      both("Last AND late! It's my BIRTHDAY!", 'It is not. He says this every time.'),
    ],
  },
};
