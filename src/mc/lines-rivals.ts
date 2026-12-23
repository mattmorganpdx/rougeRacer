import { both, rex, synthia } from './beats';
import type { McBeat, McSlot } from './types';

/**
 * What is said about the others in a race: places won and lost, bumps, and who has got home. By the rules in `lines.ts`, which these are a part of.
 * Nobody is passed before the first corner, so they are fetched while the title is up.
 */
export const RIVAL_LINES = {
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
} satisfies Partial<Record<McSlot, McBeat[]>>;
