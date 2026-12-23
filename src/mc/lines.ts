import { insist } from '../core/insist';
import { findDriver, rivalsOf } from '../race/roster';
import type { VariantId } from '../track/types';
import { both, rex, synthia } from './beats';
import type { McBank, McBeat, McFacts, McSlot, VenueBank } from './types';

export const MAX_LINE_LENGTH = 60;

/** Those who do things to the player without being in the race. */
const OFFICES: Readonly<Record<string, string>> = { derek: 'Derek' };

const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

/** Puts names and numbers into a line, with a capital where a sentence begins with one. */
export function fillLine(text: string, { rival, place, speed, driver, livery }: McFacts): string {
  const words: Record<string, string | undefined> = {
    rival: findDriver(rival)?.name ?? OFFICES[rival ?? ''] ?? rival ?? undefined,
    place: place === undefined ? undefined : (PLACES[place - 1] ?? `number ${place}`),
    speed: speed === undefined ? undefined : `${Math.round(speed * 3.6)} km/h`,
    driver: findDriver(driver)?.name ?? driver,
    livery,
  };
  return text.replace(/\{(\w+)\}/g, (token, key: string, at: number) => {
    const word = words[key];
    if (word === undefined) return token;
    const begins = at === 0 || /[.!?] $/.test(text.slice(0, at));
    return begins ? word[0].toUpperCase() + word.slice(1) : word;
  });
}

/**
 * Voice guide. Rex: feelings first, facts never, always one thought away from Jess (or Glim).
 * SYNTHIA: exact, unhurried, no exclamation marks. She knows the secret and never says it.
 *
 * These have to be true wherever the race is, by day or by night, so they never mention the scenery, the weather or a
 * particular corner: that is for `VENUE_LINES`.
 *
 * They also have to be true whoever the player is, so they never call the player by name, by "she" or by what they drive,
 * and Rex takes no side. Who is driving decides what is added: `BAND_LINES` has him cheer or suffer, `PLAYER_LINES` is
 * about one driver, `PRESENCE_LINES` needs a driver to be in the race, and `lines-field.ts` is about which bands are. Glim's
 * name only comes up here off the track and in the sets about her as a rival.
 *
 * `{rival}` is only filled in for `contact`, `rivalWin`, `rivalHome`, `leadLost.misfires`, `leadLost.zingers` and the sets about one rival;
 * `{speed}` for `contact`; `{place}` for changes of place and endings (the player's), and `rivalHome` (the rival's);
 * `{driver}` and `{livery}` for `unlock`. For the tour and the tricks, see `lines-tour.ts` and `tricks/`.
 * `contact.own` lines are for when the player did the hitting. The other `contact` sets also cover the bumps that were
 * nobody's fault in particular: Rex may accuse, but SYNTHIA may not agree.
 */
export const LINES = {
  titleIdle: [
    both('Glim never does interviews. Jess says to let it go.', 'Jess gives excellent advice.'),
    both('Jess is missing the race again. Every time!', 'She is closer than you think, Rex.'),
    both('Is this mic on? Synthia, is this mic on?', 'It has been on since lunch.'),
    both('I got Glim flowers. And Jess flowers. Same flowers.', 'An efficient choice.'),
    both('Seventy thousand fans and one very nervous host!', 'Your pulse is also on the broadcast.'),
    synthia('The engine is warm. The hair is ready. Press start.'),
    synthia('I have simulated this race nine thousand times. Shall we?'),
  ],
  // All of these are in `VENUE_LINES`. Said on the venue screen, about the venue the highlight is on.
  venueIntro: [],
  // Singles only: these have to fit inside the three-second lights sequence.
  countdown: [
    rex('Engines up, hair up, here we go!'),
    rex('Stage lights are hot! So are my palms!'),
    rex('Nobody blink! I always blink!'),
    synthia('Lights in sequence. Breathe out on one.'),
    synthia('Grid clear. Crowd loud. Rex, sit down.'),
    synthia('All systems lit. Even the decorative ones.'),
  ],
  raceStart: [
    both('Listen to that crowd!', 'One hundred and nine decibels. Mostly you.'),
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
    both("Hold it! Hold it! I'm holding my breath!", 'Please do not. You have a show to host.'),
    rex("That's not a corner, that's a guitar solo!"),
    synthia('Angle steady. Speed steady. Rex, unsteady.'),
  ],
  driftWall: [
    both('Beautiful, beautiful, beautiful, WALL!', 'Three out of four.'),
    both('I looked away for one second!', 'The wall did not.'),
    synthia('The drift was excellent. The wall disagreed.'),
    synthia('That exit was slightly wider than the road.'),
  ],
  wallHit: [
    both('That barrier came out of nowhere!', 'It has been there since 1961.'),
    rex("Careful! That paint's still wet!"),
    synthia('The wall is undamaged. Thank you for asking.'),
    synthia('Contact. Some glam has fallen off.'),
    synthia('Walls: quicker to pass than to meet.'),
  ],
  checkpoint: [
    both('Checkpoint! Time on the clock!', 'You are welcome.'),
    both('Right through the middle of the gate!', 'The gate is me. It tickled.'),
    both('More time! I love more time!', 'Everyone does. Do not waste it.'),
    synthia('Gate cleared. Seconds added. Spend them well.'),
    synthia('I drew that gate myself. Kind of you to use it.'),
  ],
  lowTime: [
    both("The clock's gone red! Why is it red?", 'It ran out of the other colours.'),
    both("I can't look! Tell me when it's over!", 'Quite soon, at this rate.'),
    synthia('Seconds are now a luxury item.'),
    synthia('Time is short. I suggest the loud pedal.'),
  ],
  lapComplete: [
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
    both('Nobody out there has gone that fast! NOBODY!', 'I have checked all nine. Nobody has.'),
    synthia('Fastest lap of the race. I have underlined it.'),
  ],
  finalLap: [
    both('Final lap! Everything louder!', 'I have adjusted everything.'),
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
    both("I'm not crying! It's the hairspray!", 'It is both.'),
    synthia('Finish confirmed. The stage is yours tonight.'),
    synthia('Chequered flag. The encore begins at nine.'),
  ],
  newRecord: [
    both("Nobody's ever gone that fast! Nobody!", 'I checked. Nobody has.'),
    synthia('The record is yours. I have retired the old one.'),
    synthia('A new record. I shall pretend I predicted it.'),
  ],
  timeUp: [
    both("That's all the time we've got, folks!", 'Literally.'),
    both('Cut to commercial! Cut to ANYTHING!', 'Now showing: hairspray.'),
    synthia('Time has expired. The hair has not.'),
    synthia('Out of seconds. I can always count again.'),
  ],

  // Field races. The three-second limit applies to these countdowns too.
  'countdown.grid': [
    synthia('The Misfires passed inspection. The inspector retired.'),
    synthia('Nine cars. Statistically, somebody will be ninth.'),
    rex('Every car is HERE! Every hairdo is HERE!'),
  ],
  // For a change of driver since the last race; otherwise it is `countdown.grid` or `countdown.retry`.
  'countdown.pick': [
    synthia('Driver confirmed. I have adjusted the seat.'),
    rex("We have a driver! I'm announcing it with my ARMS!"),
  ],
  'countdown.retry': [
    rex("Again! We're going again! I never sat down!"),
    rex('Take two! Nobody saw take one! Everybody saw it!'),
    synthia('Once more. The grid remembers nothing. I do.'),
    synthia('Places, everyone. Rex, that one is not yours.'),
  ],
  'raceStart.field': [
    both("Derek Payola's waving from the stewards' box!", 'Not a steward. There is, however, a key.'),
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
  'overtake.ruckus': [
    both('Past Ruckus! Is that good? Do we LIKE Ruckus?', 'You have asked me twice since the countdown.'),
    both("Ruckus got passed! He's writing it DOWN!", 'It will be one whisper, over four minutes of hum.'),
    both('Past Ruckus! He says losing was the POINT!', 'He said that about the last album as well.'),
    synthia('Ruckus passed. He calls it a negative victory.'),
  ],
  'overtake.velour': [
    both('Past Velour! She never even BLINKED!', 'She blinks on the four. You were early.'),
    both("Velour's been passed! Is she upset?", 'She pressed a button. I believe that was it.'),
    synthia('Velour passed. Her tempo did not change. It never does.'),
  ],
  'overtake.fugue': [
    both('Past Fugue! Did they just NOD at me?', 'They nodded near you. It is different.'),
    both('Fugue got passed! And nothing TOUCHED!', 'They have never touched anything. It is in the rider.'),
    synthia('Fugue passed. They waved, without quite waving.'),
  ],

  overtaken: [
    both("It's a stampede! In sequins!", 'Down to {place}. Mind the glitter.'),
    both('Where did everybody come from?', 'Behind. It is the usual direction.'),
    both('I looked down for ONE sip of coffee!', 'Shall I list who went by? Do sit down.'),
    synthia('Several places mislaid. They are just up ahead.'),
  ],
  'overtaken.razz': [
    both("Razz barged through! She didn't even look!", 'Looking is something she has staff for.'),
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
    synthia('Shay is ahead, and better accessorised.'),
  ],
  'overtaken.rev': [
    both('Rev! Where did REV come from?', 'A drum-off. And then a drag race.'),
    both("Rev's blown right by! Ba-dum TISH!", 'Please leave the drums to Rev.'),
    both("The new drummer's through! Right on the beat!", 'Slightly ahead of it. I approve.'),
    rex('Rev goes by! I can feel it in my ribs!'),
    synthia('Rev is past. The count-in was your warning.'),
  ],
  'overtaken.ruckus': [
    both('Ruckus goes by! And he looks so BORED!', 'He has moved on from bored. This is the sequel.'),
    both('Ruckus is through! What did he WHISPER?', 'That he is against whoever leads. Do carry on.'),
    both("That's RUCKUS! I love him! I hate him! Do I?", 'I have pencilled in both.'),
    synthia('Ruckus is past. Expect him to object to first place.'),
  ],
  'overtaken.velour': [
    both('Velour goes by! Tick! Tock! TICK!', 'Every corner on the beat. I set my clocks by her.'),
    both("Velour's through! What a COLD pass! I clapped!", 'You clapped on one and three. She noticed.'),
    both('Did she even LOOK? That was right on the BEAT!', 'She can do nothing else. We have discussed it.'),
    synthia('Velour is ahead, by exactly as much as she intended.'),
  ],
  'overtaken.fugue': [
    both('Fugue floats by! FLOATS! Are there wheels?', 'Four. Two of them are considered private.'),
    both('Something cold went past! Was that FUGUE?', 'It was. Do not say hello. They find it loud.'),
    both('Fugue is by! Hands nowhere NEAR the wheel!', 'It is how they play, too.'),
    synthia('Fugue is through. The air has gone slightly minor.'),
  ],

  topThree: [
    synthia('Top three. The podium has been dusted, just in case.'),
    both('Podium places! Somebody iron the flag!', 'It is a hologram. It does not crease.'),
  ],
  lead: [
    synthia('In the lead. The view improves from here.'),
  ],
  leadLost: [
    synthia('The lead has changed hands. It can change back.'),
  ],
  'leadLost.misfires': [
    both('{rival} has the lead! Check the car! CHECK IT!', 'The stewards are admiring their new watches.'),
    both("{rival}'s in front! This is how villains win!", 'Briefly, as a rule.'),
    both('Not {rival}! Hide the trophy!', 'I have made it slightly transparent.'),
    synthia('{rival} leads. The booing is not a fault in your set.'),
  ],
  // Rex has not made up his mind about the Zingers, whoever is driving.
  'leadLost.zingers': [
    both('{rival} has the lead! Boo? Hooray? WHICH?', 'You may hum until you have decided.'),
    both('A ZINGER in front! I need to sit DOWN!', 'You would have to stand up first.'),
    both("{rival} leads! They'll be UNBEARABLE!", 'They were that already. Now they have the view.'),
    synthia('{rival} leads, in a key I had believed to be closed.'),
  ],
  lastPlace: [
    synthia('Last place. There is only one direction left.'),
  ],

  // The Lumigrams; Glim and each Misfire have a set of their own.
  contact: [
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
  // All three of them.
  'contact.zingers': [
    both('{rival}! Was that a BUMP or was it ART?', 'At {speed}, a bump. It already has a title.'),
    both('Do I complain about the Zingers? To WHOM?', 'Contact at {speed}. The form is in four languages.'),
    both('{rival} left a DENT! It is quite a CHIC dent!', 'It was {speed}. It is a numbered edition.'),
    synthia('Contact with {rival}, {speed}. It rang as a minor ninth.'),
  ],
  'contact.glim': [
    both('GLIM! Is she hurt? Should I ring JESS?', 'Neither can come to the phone. {speed}.'),
    both('Not Glim! Mind the HAIR!', 'The hair is unharmed. It is mostly light. {speed}.'),
    both("That's my girlfr... my FAVOURITE CAR!", 'A quick correction. Contact at {speed}.'),
    synthia('Contact with Glim, {speed}. Two people felt that.'),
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
  'contact.own.zingers': [
    both('Straight into {rival}! I GASPED! Out of STYLE!', 'At {speed}, a gasp is acceptable.'),
    both('{rival} got nudged! Will there be a SONG about it?', 'It is called {speed}. It has no chorus.'),
    synthia('{rival} has been nudged, {speed}. The sigh was in tune.'),
  ],

  // A Lumigram wins.
  rivalWin: [
    synthia('{rival} has won. The Lumigrams headline tonight.'),
  ],
  'rivalWin.misfires': [
    both('{rival} WON? I want a RECOUNT!', 'It is the number one, Rex. I have counted it.'),
    both('{rival} takes the flag! Search that car!', 'I did. There was a steward in it.'),
    both("A Misfire wins! I'm going to be ill!", 'Derek Payola is already spending it.'),
    both('No! {rival} gets the headline slot?', 'The songs are good. That is the painful part.'),
    synthia('{rival} wins. Please count the trophies.'),
  ],
  'rivalWin.zingers': [
    both("{rival} WINS! I'm thrilled! I'm appalled! HELP!", 'I have written you down as present.'),
    both('A Zinger wins it! Which side are they ON?', 'Both. It saves on parties.'),
    both('{rival} won! And is YAWNING about it!', 'It is a very good yawn. It was rehearsed.'),
    synthia('{rival} wins, on a chord that should not have worked.'),
  ],
  'rivalWin.glim': [
    both('GLIM WINS! Quick, get JESS on the phone!', 'You will get the machine. Trust me.'),
    both("Glim takes it! I'm so... whose side am I on?", 'Several, Rex.'),
    both("It's GLIM! I have to tell Jess! Gently!", 'She will take it very well.'),
    synthia('Glim wins. Jess is thrilled. I can confirm it.'),
  ],
  rivalHome: [
    both('{rival} is over the line! Who else? WHO ELSE?', 'That is {place}. The rest are on their way.'),
    rex('There goes {rival} over the line! Save a spot!'),
    rex("{rival}'s done! {rival} already has a TOWEL!"),
    synthia('{rival} is home in {place}. The line is still open.'),
    synthia('That was {rival} in {place}. No rush. Some rush.'),
  ],

  'finish.win': [
    synthia('Victory confirmed. Tonight, everyone else opens for you.'),
    both("We have a WINNER! I've gone hoarse!", 'It is an improvement.'),
  ],
  'finish.podium': [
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
    both('Fastest race of your LIFE! And yet! AND YET!', 'And yet, {place}. Both go in the book.'),
    both("And it's a personal best! Frame it!", 'A small frame. Others were quicker.'),
    synthia('Also a personal record. The field had other plans.'),
  ],
  'timeUp.podium': [
    synthia('Stopped in {place}. Fast, but not soon.'),
  ],
  'timeUp.midfield': [
    both('Stopped in {place}! There was still road LEFT!', 'A good deal of it. The seconds ran out first.'),
    synthia('Time, in {place}. Not first, not last, not finished.'),
  ],
  'timeUp.last': [
    synthia('Last, and late. At least they agree.'),
  ],

  unlock: [
    both('New paint! {driver} has new PAINT!', 'It is called {livery}. I had been hiding it.'),
    both('A new livery! Can I touch it?', 'It is {livery}. It is also still wet.'),
    rex('{driver} in {livery}! I need a new JACKET!'),
    synthia('Unlocked for {driver}: {livery}. It suits the car.'),
  ],
} as McBank as Record<McSlot, McBeat[]>;

/** How likely a beat is to be picked over its neighbours: the more it is about this driver or this place, the more. */
const WEIGHTS = new Map<McBeat, number>();
const weigh = (banks: McBank[], weight: number) => {
  for (const beat of banks.flatMap((bank) => Object.values(bank)).flat()) WEIGHTS.set(beat, weight);
};
const linesOf = (banks: readonly VenueBank[]) => banks.map((b) => b.lines);

/** `PLAYER_LINES` and the rest of the bank, once they are here. */
let players: Readonly<Record<string, McBank>> = {};
let more: Pick<typeof import('./lines-more'), 'BAND_LINES' | 'EXTRA_LINES' | 'CLASSIC_LINES' | 'ZINGERS_THERE' | 'PRESENCE_LINES' | 'VENUE_LINES' | 'ANYWHERE'> | null = null;

/** Most of the bank is in two files of their own, as nobody needs it on the title. Until they have come, `linesFor` does without. */
export async function loadLines(): Promise<void> {
  const [who, rest] = await Promise.all([insist('lines about each driver', () => import('./lines-players')), insist('lines about the bands', () => import('./lines-more'))]);
  players = who.PLAYER_LINES;
  more = rest;
  Object.assign(LINES, rest.LATER);
  const venueBanks = [...Object.values(rest.VENUE_LINES).flat(), ...rest.ANYWHERE];
  weigh(linesOf(venueBanks.filter((b) => !b.player)), 2);
  weigh(linesOf(venueBanks.filter((b) => b.player)), 4);
  weigh([...Object.values(rest.BAND_LINES), ...Object.values(rest.CLASSIC_LINES), rest.ZINGERS_THERE, ...Object.values(rest.PRESENCE_LINES)], 2);
  weigh(Object.values(players), 4);
}

export const weightOf = (beat: McBeat): number => WEIGHTS.get(beat) ?? 1;

/** The keys to look under for a slot, in any bank but `LINES`. */
function keysFor(slot: McSlot): (keyof McBank)[] {
  const [category, variant] = slot.split('.');
  if (slot === 'raceStart.field' || category === 'timeUp') return [...new Set([slot, category as McSlot])];
  // How Rex takes a trick depends more on who it is done to than on which it is.
  if (variant && /^trick/.test(category)) return [slot, category as McSlot];
  const band = findDriver(variant)?.band;
  return band ? [slot, `${category}.${band}` as keyof McBank] : [slot];
}

/** Where a race is, by venue id. */
export interface McPlace {
  venue: string;
  variant: VariantId;
}

/** What can only be said here, with this driver. */
function venueLines(player: string | null, { venue, variant }: McPlace): McBank[] {
  const holds = (b: VenueBank) => (b.variants?.includes(variant) ?? true) && (b.player ?? player) === player;
  return more ? linesOf([...(more.VENUE_LINES[venue] ?? []), ...more.ANYWHERE].filter(holds)) : [];
}

/**
 * Everything that can be said with this driver as the player, alone on the road or in a field: against these rivals, by id, or
 * the usual ones. Without a `place`, only what holds anywhere.
 */
export function linesFor(player: string | null, field = false, place?: McPlace, rivals: readonly string[] = rivalsOf(player ?? '').map((d) => d.id)): Record<McSlot, McBeat[]> {
  const band = findDriver(player)?.band;
  const racing = field ? [player ?? '', ...rivals] : [player ?? ''];
  const zingers = racing.some((id) => findDriver(id)?.band === 'zingers');
  const company = field && band ? (zingers ? more?.ZINGERS_THERE : more?.CLASSIC_LINES[band]) : undefined;
  const banks = [more?.EXTRA_LINES, band && more?.BAND_LINES[band], company, players[player ?? ''], ...racing.map((id) => more?.PRESENCE_LINES[id]), ...(place ? venueLines(player, place) : [])];
  const slots = Object.entries(LINES) as [McSlot, McBeat[]][];
  return Object.fromEntries(
    slots.map(([slot, beats]) => {
      const keys = keysFor(slot);
      return [slot, [...beats, ...banks.flatMap((bank) => keys.flatMap((key) => bank?.[key] ?? []))]];
    }),
  ) as Record<McSlot, McBeat[]>;
}
