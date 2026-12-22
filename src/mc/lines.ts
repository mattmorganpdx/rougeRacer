import { findDriver } from '../race/roster';
import type { McBeat, McFacts, McSlot } from './types';

export const MAX_LINE_LENGTH = 60;

const rex = (text: string): McBeat => [{ who: 'rex', text }];
const synthia = (text: string): McBeat => [{ who: 'synthia', text }];
const both = (r: string, s: string): McBeat => [
  { who: 'rex', text: r },
  { who: 'synthia', text: s },
];

const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];

/** Puts names and numbers into a line. */
export function fillLine(text: string, { rival, place, speed }: McFacts): string {
  const words: Record<string, string | undefined> = {
    rival: findDriver(rival)?.name ?? rival ?? undefined,
    place: place === undefined ? undefined : (PLACES[place - 1] ?? `number ${place}`),
    speed: speed === undefined ? undefined : `${Math.round(speed * 3.6)} km/h`,
  };
  return text.replace(/\{(\w+)\}/g, (token, key: string) => words[key] ?? token);
}

/**
 * Voice guide. Rex: feelings first, facts never, always one thought away from Jess (or Glim).
 * SYNTHIA: exact, unhurried, no exclamation marks. She knows the secret and never says it.
 *
 * These have to be true whoever the player is, so they never call the player by name, by "she" or by what they drive.
 * Lines that do go in `PLAYER_LINES`.
 *
 * `{rival}` is only filled in for `contact`, `rivalWin`, `rivalHome` and `leadLost.misfires`; `{speed}` for `contact`;
 * `{place}` for changes of place and endings (the player's), and `rivalHome` (the rival's).
 * `contact.own` lines are for when the player did the hitting. The other `contact` sets also cover the bumps that were
 * nobody's fault in particular: Rex may accuse, but SYNTHIA may not agree.
 */
export const LINES: Record<McSlot, McBeat[]> = {
  titleIdle: [
    both('Glim never does interviews. Jess says to let it go.', 'Jess gives excellent advice.'),
    both('Jess is missing the race again. Every time!', 'She is closer than you think, Rex.'),
    both('Is this mic on? Synthia, is this mic on?', 'It has been on since lunch.'),
    both('I got Glim flowers. And Jess flowers. Same flowers.', 'An efficient choice.'),
    both('Seventy thousand fans and one very nervous host!', 'Your pulse is also on the broadcast.'),
    synthia('The engine is warm. The hair is ready. Press start.'),
    synthia('I have simulated this race nine thousand times. Shall we?'),
    rex('Sunset on the Boardwalk, folks. My hair can feel it.'),
  ],
  // Singles only: these have to fit inside the three-second lights sequence.
  countdown: [
    rex('Engines up, hair up, here we go!'),
    rex('Stage lights are hot! So are my palms!'),
    rex('Nobody blink! I always blink!'),
    rex("Jess, if you're watching, this one's big!"),
    synthia('Lights in sequence. Breathe out on one.'),
    synthia('Grid clear. Crowd loud. Rex, sit down.'),
    synthia('All systems lit. Even the decorative ones.'),
  ],
  raceStart: [
    both('Listen to that crowd!', 'One hundred and nine decibels. Mostly you.'),
    both('Jess should be seeing this!', 'She has a very good view.'),
    rex('Go go go! Sorry. Professional voice. GO!'),
    synthia('Clean launch. The clock is now your rival.'),
  ],
  firstDrift: [
    both("The back end's overtaking the front end!", 'Only briefly. It has manners.'),
    both("Oh, that's a slide! That's a real slide!", 'Rex has dropped his clipboard.'),
    both("That's not the direction the car is pointing!", 'It is the direction that matters.'),
    synthia('First slide logged. Glam is accumulating.'),
    synthia('Lift, turn, throttle. Textbook. I wrote the textbook.'),
  ],
  longDrift: [
    both('Still sliding! Somebody check on the tyres!', 'The tyres have accepted this.'),
    both("I've had relationships shorter than this drift!", 'You have two at the moment.'),
    both("Hold it! Hold it! I'm holding my breath!", 'Please do not. You have a show to host.'),
    rex("That's not a corner, that's a guitar solo!"),
    synthia('Angle steady. Speed steady. Rex, unsteady.'),
  ],
  driftWall: [
    both('Beautiful, beautiful, beautiful, WALL!', 'Three out of four.'),
    both('No! It was going so well!', 'It was. Then it was a wall.'),
    both('I looked away for one second!', 'The wall did not.'),
    synthia('The drift was excellent. The wall disagreed.'),
    synthia('That exit was slightly wider than the road.'),
  ],
  wallHit: [
    both('That barrier came out of nowhere!', 'It has been there since 1961.'),
    rex('Ooh! I felt that in my shoulder pads!'),
    rex("Careful! That paint's still wet!"),
    synthia('The wall is undamaged. Thank you for asking.'),
    synthia('Contact. Some glam has fallen off.'),
    synthia('Walls: quicker to pass than to meet.'),
  ],
  checkpoint: [
    both('Checkpoint! Time on the clock!', 'You are welcome.'),
    both('Right through the middle of the gate!', 'The gate is me. It tickled.'),
    both('More time! I love more time!', 'Everyone does. Do not waste it.'),
    both('Checkpoint! Somebody hug me!', 'I am made of light, Rex.'),
    rex('Through the gate and still gorgeous!'),
    synthia('Gate cleared. Seconds added. Spend them well.'),
    synthia('I drew that gate myself. Kind of you to use it.'),
  ],
  lowTime: [
    both("The clock's gone red! Why is it red?", 'It ran out of the other colours.'),
    both("I can't look! Tell me when it's over!", 'Quite soon, at this rate.'),
    both('Jess would know what to say right now!', 'She would say: drive faster.'),
    rex("I've got nine fingernails left! Eight!"),
    synthia('Seconds are now a luxury item.'),
    synthia('Time is short. I suggest the loud pedal.'),
  ],
  lapComplete: [
    both('Past the stage, and the crowd goes up!', 'So did your voice. One full octave.'),
    rex('One more in the books! I need a bigger book!'),
    synthia('Lap recorded. The next one may be faster.'),
    synthia('Lap complete. Hair displacement: minimal.'),
  ],
  bestLap: [
    synthia('A new best. Your previous self sends regards.'),
    both('A new best lap! Where did that time COME from?', 'The corners. They had been keeping it.'),
    synthia('A new best lap. The old one has been told gently.'),
  ],
  'bestLap.fastest': [
    both('Quickest one today! The QUICKEST!', 'He is correct. I have noted the date.'),
    both('Nobody out there has gone that fast! NOBODY!', 'I have checked all nine. Nobody has.'),
    both('Fastest lap! Put it on a poster!', 'In a large typeface. It has earned one.'),
    synthia('Fastest lap of the race. I have underlined it.'),
  ],
  finalLap: [
    both('Final lap! Everything louder!', 'I have adjusted everything.'),
    both('Last one! Leave it all on the Boardwalk!', 'Except the paint, please.'),
    both("Last lap! I'm standing on my chair!", 'It is a swivel chair, Rex.'),
    synthia('One lap remains. Make it the encore.'),
    synthia('Final lap. Caution is no longer cost-effective.'),
  ],
  glamFull: [
    both("The meter's full! It's glowing at me!", 'It is glowing at everyone.'),
    both("That's maximum glam! Is that safe?", 'Nobody has ever asked before.'),
    synthia('Glam at one hundred percent. Do press the button.'),
    synthia('Meter full. I have stars waiting.'),
  ],
  showtime: [
    both('I can taste colours!', 'That will pass in three seconds.'),
    both('There are stars on the ROAD!', 'I put them there.'),
    rex("The whole track's lit up! I'M lit up!"),
    synthia('Projectors to full. Do try to keep up, Rex.'),
    synthia('This is my favourite part. Tell no one.'),
  ],
  finish: [
    both("That's the show, folks! What a drive!", 'The lighting was also very good.'),
    both("Where's Jess? She missed the whole thing!", 'She missed nothing, Rex.'),
    both("I'm not crying! It's the hairspray!", 'It is both.'),
    synthia('Finish confirmed. The stage is yours tonight.'),
    synthia('Chequered flag. The encore begins at nine.'),
  ],
  newRecord: [
    both('New record! NEW RECORD! Call my mother!', 'She is already on line two.'),
    both("Nobody's ever gone that fast! Nobody!", 'I checked. Nobody has.'),
    synthia('The record is yours. I have retired the old one.'),
    synthia('A new record. I shall pretend I predicted it.'),
  ],
  timeUp: [
    both("That's all the time we've got, folks!", 'Literally.'),
    both('Cut to commercial! Cut to ANYTHING!', 'Now showing: hairspray.'),
    both("It's fine! I'm fine! Are you fine?", 'He is not fine. Please try again.'),
    synthia('Time has expired. The hair has not.'),
    synthia('Out of seconds. I can always count again.'),
  ],

  // Field races. The three-second limit applies to these countdowns too.
  'countdown.grid': [
    rex('Nine cars! Four of them are Misfires! Boo!'),
    rex('Five Lumigrams, four Misfires, one dry mouth!'),
    rex('Boo the Misfires now, folks, beat the rush!'),
    synthia('The Misfires passed inspection. The inspector retired.'),
    synthia('On the grid: two bands, nine cars, one grudge.'),
  ],
  'countdown.retry': [
    rex("Again! We're going again! I never sat down!"),
    rex('Take two! Nobody saw take one! Everybody saw it!'),
    rex('Fresh start! Same Misfires, sadly!'),
    synthia('Once more. The grid remembers nothing. I do.'),
    synthia('Places, everyone. Rex, that one is not yours.'),
    synthia('I have reset the sunset. Carry on.'),
  ],
  'raceStart.field': [
    both("They're off! Hiss at the red one, that's Razz!", 'The red one owns the paint company.'),
    both("Go! Moxie's been reading the rules! Bad sign!", 'Page nine now has a hole in it.'),
    both("Derek Payola's waving from the stewards' box!", 'He is not a steward. He has a key.'),
    synthia('Lights out. Eight cars ahead. All of them passable.'),
  ],

  // The general sets are for several cars at once.
  overtake: [
    both('Mind your mirrors, everybody! Coming THROUGH!', 'That is {place} place, politely.'),
    both('Who was that? And that? Who was THAT?', 'Former obstacles.'),
    synthia('Several positions at once. A bulk purchase.'),
    synthia('Up to {place}. The others are reviewing their choices.'),
  ],
  'overtake.razz': [
    both('Past Razz! Somebody finally told her no!', 'She is asking to speak to the road.'),
    both('Razz got PASSED! Is she allowed to be passed?', 'Not according to her contract.'),
    synthia('Razz has been overtaken. A lawyer is being warmed up.'),
  ],
  'overtake.moxie': [
    both('Past Moxie! Quick, before Moxie finds a rule!', 'Section twelve is being read aloud.'),
    synthia('Moxie passed, cleanly. The word may need explaining.'),
  ],
  'overtake.squall': [
    both('Past Squall! And Squall gave a thumbs up!', 'Squall also signalled. Nobody signals.'),
    both('Sorry, Squall! Wait, why am I sorry?', 'It is contagious.'),
    synthia('Squall passed. A congratulations card is in the post.'),
  ],
  'overtake.cortina': [
    both('Past Cortina! Lady Cortina of... of where?', 'Of the number nine bus route.'),
    both('Cortina got passed! By a commoner! The shame!', 'The family crest is from a biscuit tin.'),
    synthia('Cortina yields the place. The title was also on loan.'),
  ],
  'overtake.glim': [
    both("Past Glim! GLIM! I don't know where to LOOK!", 'At the road. It is traditional.'),
    both('Glim got PASSED! Is she okay? Is she upset?', 'She is plotting, Rex. It suits her.'),
    synthia('Glim passed. Expect the pink to return.'),
  ],
  'overtake.kit': [
    both('Past Kit! Window down, Kit! Big breaths!', 'I have marked the next straight as calm.'),
    both("Kit's gone green! Is that the car or Kit?", 'The car is yellow.'),
    both('Sorry, Kit! Write a song about it!', 'Verse one is already unkind.'),
    synthia('Kit passed. She will rhyme something with this.'),
  ],
  'overtake.azure': [
    both('Azure got passed! Nobody go near Azure!', 'You are in a booth. Keep the door shut.'),
    both('Past Azure! Band practice will be LOUD!', 'It was always going to be loud.'),
    both('Did Azure just wave a wrench out the window?', 'Nine sixteenths. The cross one.'),
    synthia('Azure passed. The radio reply was one word.'),
  ],
  'overtake.shay': [
    synthia('Shay passed. The livery was admired on the way by.'),
    both('Shay got passed! In THOSE colours!', 'The colours are not at fault. Shay checked.'),
  ],
  'overtake.rev': [
    both('Past Rev! I heard a drumstick snap!', 'That is pair number forty.'),
    synthia('Rev passed, on the offbeat.'),
  ],

  overtaken: [
    both("It's a stampede! In sequins!", 'Down to {place}. Mind the glitter.'),
    both('Where did everybody come from?', 'Behind. It is the usual direction.'),
    both('I looked down for ONE sip of coffee!', 'Shall I list who went by? Do sit down.'),
    rex('Hey! HEY! One at a time, please!'),
    synthia('Several places mislaid. They are just up ahead.'),
  ],
  'overtaken.razz': [
    both("Razz barged through! She didn't even look!", 'Looking is something she has staff for.'),
    both('No! Not Razz! Anyone but Razz!', 'She has sent a thank-you card. It is an invoice.'),
    both('Razz is past! Did her horn just play a FANFARE?', 'It was commissioned.'),
    both("She cut right in! There's a QUEUE, Razz!", 'She believes she bought it.'),
    rex('Razz goes by! I booed so hard my headset fell off!'),
  ],
  'overtaken.moxie': [
    both("Moxie's through! Was that even LEGAL?", 'The rulebook is silent. Moxie checked.'),
    both('Moxie just leaned on the whole road!', 'And the road gave way.'),
    both("That's not a pass, that's a removal! MOXIE!", 'Moxie offers both.'),
    both('Moxie muscles by! I felt it in my fillings!', 'Those are picking up the radio again.'),
    synthia('Moxie is ahead, by way of a footnote.'),
  ],
  'overtaken.squall': [
    both("Passed by Squall! I can't even be angry!", 'You may be mildly disappointed.'),
    both("Squall's ahead, and looking terribly guilty!", 'The indicators are blinking an apology.'),
    rex("Squall! You're too nice to be this quick!"),
    synthia('Squall is through. Flowers will follow.'),
  ],
  'overtaken.cortina': [
    both('Cortina sails by with her nose in the air!', 'The nose is genuine. The title is not.'),
    both("Cortina's through! With a little royal wave!", 'No royal house has claimed that wave.'),
    both('Was that a saxophone? At THAT speed?', 'Cortina prefers to pass in B flat.'),
    both("Her Ladyship's ahead! I hate that I said that!", 'So does the actual peerage.'),
    synthia('Cortina is ahead. By birthright, she claims.'),
  ],
  'overtaken.glim': [
    both('There goes GLIM! I mean, oh no! I mean, GLIM!', 'Choose one, Rex. You are on air.'),
    both('Glim goes by! Did she look at me?', 'She looked at the apex.'),
    synthia('Glim is through. Kindly mind the stars.'),
  ],
  'overtaken.kit': [
    both('Kit goes by! Eyes shut! Are her eyes shut?', 'Only for the corners.'),
    both("Little Kit's ahead! I taught her to park!", 'That explains the parking.'),
    both("Kit's in a hurry! Look at her go!", 'She would like it to be over. So would her lunch.'),
    rex("That kid's quick! Get her a ginger biscuit!"),
  ],
  'overtaken.azure': [
    both("Azure's had enough waiting! Straight by!", 'Azure waited a full second. A record.'),
    both('Azure comes through like a slammed door!', 'I have replaced three of those doors.'),
    both('There goes Azure! Blue hair, blue streak!', 'The language was also blue. I muted it.'),
    synthia('Azure is through. Your oil is due, by the way.'),
  ],
  'overtaken.shay': [
    both('Shay slinks through! Who does it that PRETTY?', 'Shay cuts every corner on the bias.'),
    both("Shay's by! Do the wheels match the SHOES?", 'They do. I was consulted.'),
    both("That's Shay, gone, in four shades of purple!", 'Five. You missed the lilac.'),
    rex("Shay's past! That was gorgeous! I mean, oh no!"),
    synthia('Shay is ahead, and better accessorised.'),
  ],
  'overtaken.rev': [
    both('Rev! Where did REV come from?', 'A drum-off. And then a drag race.'),
    both("Rev's blown right by! Ba-dum TISH!", 'Please leave the drums to Rev.'),
    both("The new drummer's through! Right on the beat!", 'Slightly ahead of it. I approve.'),
    rex('Rev goes by! I can feel it in my ribs!'),
    synthia('Rev is past. The count-in was your warning.'),
  ],

  topThree: [
    both("Top three! That's a podium! That's STAIRS!", 'The {place} step, at present. Do not run.'),
    both('Podium places! Somebody iron the flag!', 'It is a hologram. It does not crease.'),
    both('Top three! I can smell the champagne!', 'That is your fourth coffee.'),
  ],
  lead: [
    rex("P1! P1! What's the P for? PERFECT!"),
    both('First! FIRST! Somebody tell the stage crew!', 'They know. I have changed the running order.'),
    synthia('In the lead. The view improves from here.'),
  ],
  leadLost: [
    synthia('The lead has changed hands. It can change back.'),
    both('The lead is GONE! It was right there!', 'It is still right there. Slightly further up.'),
  ],
  'leadLost.misfires': [
    both('{rival} has the lead! Check the car! CHECK IT!', 'The stewards are admiring their new watches.'),
    both('A MISFIRE leads! Cut the feed! Cut the feed!', 'Derek Payola has paid for the next minute.'),
    both("{rival}'s in front! This is how villains win!", 'Briefly, as a rule.'),
    both('Not {rival}! Hide the trophy!', 'I have made it slightly transparent.'),
    synthia('{rival} leads. The booing is not a fault in your set.'),
  ],
  lastPlace: [
    both("Dead last? That's fine! That's a comeback!", 'That is the first half of one.'),
    rex("Last! I'm not worried! Who's worried? Me! I am!"),
    synthia('Last place. There is only one direction left.'),
  ],

  // The Lumigrams; each Misfire has a set of their own.
  contact: [
    synthia('Contact with {rival}, {speed}. Still speaking, I think.'),
    both('Was that {rival}? That was {rival}!', 'It was. Contact at {speed}.'),
    both('PAINT! Somebody has lost PAINT!', 'Some of it is now on {rival}. {speed}.'),
  ],
  'contact.razz': [
    both('RAZZ! You did that on PURPOSE!', 'Closing speed {speed}. She calls it networking.'),
    both('Razz dented it! Send her the bill!', 'She will buy the company that prints the bill.'),
    both("That's coming out of her ALLOWANCE!", 'At {speed}, the allowance will not notice.'),
    synthia('Contact with Razz, {speed}. Her lawyers are faster.'),
  ],
  'contact.moxie': [
    both('Moxie! That was a SHOVE!', 'At {speed}, the rulebook says nudge.'),
    both("I'm coming down there, Moxie! I'm not! But STILL!", 'Wise. {speed}, and Moxie was relaxed.'),
    both('Moxie weighs more than my VAN!', 'Contact at {speed}. Moxie did not notice.'),
    rex('Moxie! Pick on someone your own TONNAGE!'),
  ],
  'contact.squall': [
    both('You watch it, Squall! Oh no, now I feel awful!', 'So does Squall. {speed} of remorse.'),
    both('A bump from Squall! Take that back!', 'It has been taken back. In writing.'),
    synthia('Contact with Squall, {speed}. Sorry has been said.'),
  ],
  'contact.cortina': [
    both('Unhand that bumper, Cortina!', 'Closing speed {speed}. She has demanded a duel.'),
    both('Cortina! Were you raised in a BARN?', 'Above a chip shop. Impact at {speed}.'),
    rex('That is NOT a curtsy, Cortina!'),
  ],
  // The player did the hitting.
  'contact.own': [
    both('Is that how you say hello to {rival}?', 'At {speed}, it is how you say move.'),
    synthia('{rival} has been nudged, {speed}. The horn was optional.'),
  ],
  'contact.own.misfires': [
    rex('Right in the {rival}! I did NOT enjoy that! Much!'),
    both('{rival} got BUMPED! How awful! How... ha!', 'Closing speed {speed}. Your grief is noted.'),
  ],

  // A Lumigram wins.
  rivalWin: [
    both("{rival} WINS! That's our band! That's... oh.", 'You may be happy and sad. I have two sliders.'),
    synthia('{rival} has won. The Lumigrams headline tonight.'),
  ],
  'rivalWin.misfires': [
    both('{rival} WON? I want a RECOUNT!', 'It is the number one, Rex. I have counted it.'),
    both('{rival} takes the flag! Search that car!', 'I did. There was a steward in it.'),
    both("A Misfire wins! I'm going to be ill!", 'Derek Payola is already spending it.'),
    both('No! {rival} gets the headline slot?', 'The songs are good. That is the painful part.'),
    synthia('{rival} wins. Please count the trophies.'),
  ],
  rivalHome: [
    rex('There goes {rival} over the line! Save a spot!'),
    rex("{rival}'s done! {rival} already has a TOWEL!"),
    synthia('{rival} is home in {place}. The line is still open.'),
    synthia('That was {rival} in {place}. No rush. Some rush.'),
  ],

  'finish.win': [
    synthia('Victory confirmed. Tonight, everyone else opens for you.'),
    both('First place! FIRST! What a drive!', 'The headline slot is yours. Do bring the car.'),
    both("We have a WINNER! I've gone hoarse!", 'It is an improvement.'),
  ],
  'finish.podium': [
    both('So close! Next time, the whole cake!', 'Today, {place}. A respectable slice.'),
    rex("That's a trophy! A smaller trophy! Still SHINY!"),
    synthia('Classified {place}. The cameras would like a smile.'),
  ],
  'finish.midfield': [
    both("It felt faster than that! Didn't it feel fast?", 'It felt like {place}. I have sensors.'),
    rex('No trophy, but the hair held! THE HAIR HELD!'),
    synthia('Classified {place}. Tonight, an opening act.'),
  ],
  'finish.last': [
    both("They'd started packing up the stage!", 'I kept one light on.'),
    synthia('Classified last. You had the crowd to yourself.'),
  ],
  // A best time that did not win. Follows a `finish` line.
  'newRecord.beaten': [
    both("And it's a personal best! Frame it!", 'A small frame. Others were quicker.'),
    synthia('Also a personal record. The field had other plans.'),
  ],
  'timeUp.podium': [
    both("That was a podium! I'd bought the FRAME!", 'I hope you kept the receipt.'),
    synthia('Stopped in {place}. Fast, but not soon.'),
  ],
  'timeUp.midfield': [
    both('Stopped in {place}! There was still road LEFT!', 'A good deal of it. The seconds ran out first.'),
    rex("Out of time in {place}! And I'm out of tissues!"),
    synthia('Time, in {place}. Not first, not last, not finished.'),
  ],
  'timeUp.last': [
    both('Out of time AND last? Do something, Synthia!', 'I could dim the scoreboard.'),
    both("They're only numbers! Two numbers! Both bad!", 'I have rounded them, out of kindness.'),
    rex("I'm telling Jess the television broke!"),
    synthia('Last, and late. At least they agree.'),
  ],
};

/** By driver id: lines for when that driver is the player, drawn from along with the ones above. */
export const PLAYER_LINES: Readonly<Record<string, Partial<Record<McSlot, McBeat[]>>>> = {
  glim: {
    raceStart: [
      both("And she's away! Glim is AWAY!", 'That is how starting works.'),
      rex("Pink car, orange sky, I'm already crying!"),
    ],
    firstDrift: [
      both('Jess corners like that in the van!', 'What a coincidence.'),
    ],
    longDrift: [
      both('She waved at me mid-slide! Did she wave?', 'That was countersteer.'),
      synthia('She is now admiring the scenery through the side window.'),
    ],
    driftWall: [
      both('She styled it right into the barrier!', 'Full marks until the masonry.'),
    ],
    wallHit: [
      both('Is Glim okay? Is JESS okay?', 'Why would you ask about Jess, Rex?'),
    ],
    lowTime: [
      rex('Come on, Glim! Next gate! Next gate!'),
    ],
    lapComplete: [
      both("That's a lap! And round she goes again!", 'The track is a loop. This was expected.'),
      both('Glim, call me! I mean, nice lap!', 'This is a live broadcast.'),
    ],
    bestLap: [
      both("That's her best lap yet! I've got goosebumps!", 'I have a graph. It is also excited.'),
      both('She found time out there! Where was it?', 'In the corners. It usually is.'),
      both("I'm telling Jess about that lap tonight!", 'She will act surprised.'),
      rex("She's never lapped that fast! I've never BREATHED that fast!"),
      synthia('Quicker than every lap she has ever driven. By a hair.'),
    ],
    'bestLap.fastest': [
      rex("She's the fastest thing on the Boardwalk! In PINK!"),
    ],
    finalLap: [
      both("Last lap! If she wins, I'm telling her how I feel!", 'Which one, Rex?'),
    ],
    glamFull: [
      both("Ohhh, she's shimmering. Is it hot in here?", 'That is the meter. And yes.'),
      rex("She's fully charged! Hit it, Glim, HIT it!"),
    ],
    showtime: [
      both('LIGHTS! STARS! LOOK AT HER GO!', 'Releasing eleven thousand stars.'),
      both("She's a comet! She's an actual comet!", 'She is a car. But I take the point.'),
    ],
    finish: [
      both('Across the line! She did it! She DID it!', 'Race complete. Rex is hugging a monitor.'),
    ],
    newRecord: [
      both('She rewrote the record book! In pink!', 'The ink is still drying.'),
      both('Record! I could kiss her! Wait. Could I?', 'Let us start with a trophy.'),
    ],
    timeUp: [
      both('No! The clock! She was so close!', 'The clock regrets nothing. I regret a little.'),
    ],
    'countdown.grid': [
      synthia('Four Misfires, four bandmates, and you. At the back.'),
    ],
    'raceStart.field': [
      both("And they're away! Glim's last! Why is she last?", 'Someone has to be. It makes better television.'),
      both('Four Misfires ahead of her! Four! Count them!', 'I did. The stewards were paid not to.'),
      rex("Show's on! Misfires to the front, manners to the rear!"),
    ],
    overtake: [
      both("She's picking them off! I've lost count!", 'I have not. She is {place}.'),
      both('Right through the pack! How did she FIT?', 'I measured the gap. I would not have.'),
      rex("They're going backwards! No! She's going forwards!"),
    ],
    'overtake.razz': [
      both("She's gone by Razz! In front of everyone!", 'Razz has put in an offer for the position.'),
      both('Glim takes Razz! Jess will want this on tape!', 'She will say she felt it.'),
    ],
    'overtake.moxie': [
      both("She's round Moxie! That car is mostly elbow!", 'Sixty percent elbow. I weighed it.'),
      both("Moxie's behind her! Is that better or worse?", 'Statistically, louder.'),
      both('She squeezed by Moxie! I squeezed a cushion!', 'The cushion has retired hurt.'),
    ],
    'overtake.squall': [
      both("She's by Squall! I almost feel bad!", 'Squall feels bad enough for everyone.'),
      both('Squall left her room! Is that a trick?', 'That is called manners. It is rare here.'),
    ],
    'overtake.cortina': [
      both("She's taken Cortina! Do I bow? I bowed!", 'There is no need. There never was.'),
      both('Glim goes by the Duchess! Or is it Countess?', 'It was Baroness on Tuesday.'),
    ],
    'overtake.kit': [
      both("Glim passed Kit! That's Jess's sister! Awkward!", 'Awkward is one word for it.'),
    ],
    'overtake.azure': [
      both("She's past Azure! Azure tuned that car!", 'Azure is reconsidering several bolts.'),
    ],
    'overtake.shay': [
      both('Past Shay! In an outfit SHAY made!', 'The stitching held. Shay will be torn.'),
      both("Shay's behind her! Fashionably behind!", 'Late, Rex. The phrase is fashionably late.'),
      both("She got Shay! I'm wearing Shay! It's complicated!", 'It is a jacket.'),
      both('Glim goes by Shay! Lovely colours, both!', 'Shay chose them to photograph well together.'),
    ],
    'overtake.rev': [
      both("She's got Rev! But Rev wins drag races!", 'This road has corners. It was unkind of it.'),
      both('Sorry, Rev! Jess still signs your cheques!', 'Jess may be a little smug about this one.'),
      both('Glim takes Rev! Welcome to the band, Rev!', 'The first year is mostly this.'),
    ],
    overtaken: [
      both("They're all coming past! All of them! Stop!", 'They cannot hear you. She is {place}.'),
    ],
    'overtaken.squall': [
      both('Squall got her! And mouthed "sorry"!', 'Twice. And once to the kerb.'),
    ],
    'overtaken.kit': [
      both('Kit got Glim! Wait till I tell Jess!', 'I expect it will come up at breakfast.'),
    ],
    'overtaken.azure': [
      both("Azure's ahead! And pointing at Glim's bonnet!", 'It means keep up. Or your bonnet is loose.'),
    ],
    topThree: [
      both("She's in the top three! I'll get a bouquet!", 'You have two bouquets. That is the problem.'),
      synthia('Now {place}. I have told the podium to expect her.'),
    ],
    lead: [
      both("She's LEADING! Glim is LEADING!", 'Everyone else is behind her. I checked twice.'),
      both("First place! I'm proposing! To... to someone!", 'Do narrow that down first.'),
      both('Nothing ahead of her but sunset!', 'And corners. Please mention the corners.'),
      both("She's in front! Jess, turn on a TELEVISION!", 'Jess has her eyes on the road. I am sure of it.'),
      synthia('Glim leads. I have moved the good lighting forward.'),
    ],
    leadLost: [
      both("She's lost the lead! I've lost my appetite!", 'You are holding a sandwich.'),
      both('No! That was OUR first place!', 'It was a loan. Go and collect it.'),
      both('She was first! A moment ago she was FIRST!', 'And now {place}. Moments are like that.'),
      rex('Get it back, Glim! I already told my mother!'),
    ],
    lastPlace: [
      both("She's last! But, like, charismatically!", 'I have logged it as a dramatic entrance.'),
      both("Everyone's ahead of her! EVERYONE!", 'A fine view of the opposition. Study it.'),
    ],
    contact: [
      both("That's {rival}! They share a DRESSING ROOM!", 'They will share a repair bill. {speed}.'),
      both("Careful! That's the tour budget, colliding!", 'Both halves of it, at {speed}.'),
      both('{rival} and Glim, door to door! Be NICE!', 'Contact at {speed}. Rehearsal is at six.'),
      both('Same team! SAME TEAM!', 'Same band. The team part is under review.'),
    ],
    'contact.razz': [
      both('Razz hit my girlfriend! My... my FRONTWOMAN!', 'Impact at {speed}. I heard both of those.'),
    ],
    'contact.moxie': [
      both("Glim hit a WALL! No! That's Moxie!", 'An easy mistake. Closing speed {speed}.'),
    ],
    'contact.squall': [
      both('Squall hit her! SQUALL! Of all people!', 'At {speed}. The apology was quicker.'),
    ],
    'contact.cortina': [
      both("Cortina bumped her! That's no way for a LADY!", 'You are half right. {speed}.'),
      both('She scuffed Glim! With her nose in the air!', 'At {speed}, the nose arrived first.'),
    ],
    'contact.own': [
      both('Glim hit {rival}! By accident! It was an ACCIDENT!', 'At {speed}. Accidents are rarely so punctual.'),
      both('She ran into {rival}! They have REHEARSAL!', 'It will be a quiet one. {speed}.'),
      both("Don't look, {rival}! It was somebody else!", 'It was Glim, at {speed}. I have it in colour.'),
      synthia('Glim has nudged {rival}, {speed}. Flowers, perhaps.'),
    ],
    'contact.own.misfires': [
      both('Glim hit {rival}! GOOD! I mean, oh no! Good!', 'Closing speed {speed}. The stewards saw that one.'),
      both("That was {rival}'s fault! For being THERE!", 'Glim did the arriving, at {speed}. I have diagrams.'),
      both("She rammed {rival}! Is that legal? Don't tell me!", 'It is not. {speed}. I have told you.'),
      synthia('That one was Glim, at {speed}. I may have blinked.'),
    ],
    rivalWin: [
      both('{rival} takes the flag! Glim, hurry UP!', 'The race is won. The evening is not over.'),
      both('A Lumigram wins! The wrong one! I mean, yay!', 'I shall trim that for the repeat.'),
      synthia('{rival} has won. The headline slot stays in the band.'),
    ],
    rivalHome: [
      both("{rival}'s across too! Come on, Glim!", 'That is {place} place spoken for.'),
    ],
    'finish.win': [
      both('She WON! I love her! And Jess! I love them BOTH!', 'Yes. That does simplify the seating.'),
      both('First place! I have to call Jess! And Glim! Help!', 'One call will do.'),
      both('GLIM WINS! Headline slot! I need a tissue!', 'I have dimmed the lights on your side.'),
      both('She beat all four Misfires! ALL FOUR!', 'Derek Payola would like his envelope back.'),
    ],
    'finish.podium': [
      both('Podium! Do I hug her? Is that a date?', 'It is {place} place. Start with a handshake.'),
      both("On the podium! I'm so proud! I'll tell Jess!", 'Do. She enjoys hearing it twice.'),
    ],
    'finish.midfield': [
      both('She finished! In the middle! The MIDDLE!', 'Officially {place}. The middle is well attended.'),
      both('Jess is going to ask me how Glim did. Oh boy.', 'Say {place}. She will not be surprised.'),
    ],
    'finish.last': [
      both('Last! But she finished! With FEELING!', 'There was a great deal of feeling.'),
      both('Do I comfort Glim or call Jess? Which first?', 'Either will do, Rex. Go.'),
      rex('She let everybody else go first! What a HOST!'),
    ],
    'newRecord.beaten': [
      both('Wait! Her best time EVER! And it got her {place}!', 'Everyone was early tonight.'),
      both("She's never been faster! So why am I sad?", 'Because of the cars in front.'),
    ],
    'timeUp.podium': [
      both("She was {place}! The clock can't DO that!", 'It can. I wound it myself.'),
      rex('She passed all those cars and the clock passed HER!'),
    ],
    'timeUp.midfield': [
      both("I had her down for a late charge! Didn't you?", 'I had her down for {place}, and for time.'),
      both('Somebody turn that clock back on!', 'It is on. It says zero. She was {place}.'),
    ],
  },
};

/** Everything that can be said with this driver as the player. */
export function linesFor(player: string | null): Record<McSlot, McBeat[]> {
  const own = PLAYER_LINES[player ?? ''] ?? {};
  const slots = Object.entries(LINES) as [McSlot, McBeat[]][];
  return Object.fromEntries(slots.map(([slot, beats]) => [slot, [...beats, ...(own[slot] ?? [])]])) as Record<McSlot, McBeat[]>;
}
