import { both, rex, synthia } from './beats';
import type { McBank } from './types';

/**
 * By driver id: lines for when that driver is the player, from who they are in GDD §2. Drawn from along with the general
 * and the band's.
 *
 * `raceStart` and `timeUp` lines also serve the field's own versions of those, so they have to hold in any place, and
 * with nobody else on the road. `countdown.pick` has to fit inside the three-second lights.
 * The GDD gives no pronoun for Azure, Shay, Moxie or Squall, so neither do these. Ruckus is he, Velour she and Fugue they.
 */
export const PLAYER_LINES: Readonly<Record<string, McBank>> = {
  glim: {
    'countdown.pick': [
      both("It's GLIM! Hi, Glim!", 'She can hear you, Rex.'),
      rex("It's Glim! I ironed my jacket! BOTH sides!"),
      synthia('Glim confirmed. Jess sends her apologies.'),
    ],
    raceStart: [
      both("And she's away! Glim is AWAY!", 'That is how starting works.'),
      both('Glim goes! I clapped so hard I lost a RING!', 'It is in your coffee, Rex.'),
      both('Go, Glim! Look at that HAIR go!', 'Thank you. I did the hair.'),
    ],
    firstDrift: [
      both('Jess corners like that in the van!', 'What a coincidence.'),
      both('GLIM! Sideways! In all that PINK!', 'Thirty degrees. The pink is at full strength.'),
      synthia('Glim has begun sliding. Rex has begun sighing.'),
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
      synthia('Glim asked for light. I had been saving some.'),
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
      both('Time! Glim needs a hug! Or Jess does! Or I do!', 'Two hugs will cover it.'),
      synthia('Out of time, Glim. It is the one thing I cannot project.'),
    ],
    'raceStart.field': [
      both("And they're away! Glim's last! Why is she last?", 'Someone has to be. It makes better television.'),
      both('Misfires ahead of her! SO many! Count them!', 'I did. The stewards were paid not to.'),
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
      both("She's round Moxie! That car is mostly elbow!", 'Sixty per cent elbow. I weighed it.'),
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
      synthia('Glim is last. The cameras have stayed with her anyway.'),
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
      both('{rival} takes the flag! Glim, hurry UP!', 'The race is won. Hers is not over.'),
      both('A Lumigram wins! The wrong one! I mean, yay!', 'I shall trim that for the repeat.'),
      synthia('{rival} has won. The headline slot stays in the band.'),
    ],
    rivalHome: [
      both("{rival} is across too! Come on, Glim!", 'That is {place} place spoken for.'),
    ],
    'finish.win': [
      both('She WON! I love her! And Jess! I love them BOTH!', 'Yes. That does simplify the seating.'),
      both('First place! I have to call Jess! And Glim! Help!', 'One call will do.'),
      both('GLIM WINS! Headline slot! I need a tissue!', 'I have dimmed the lights on your side.'),
      both('She beat the Misfires! EVERY last one!', 'Derek Payola would like the envelope back.'),
    ],
    'finish.podium': [
      both('Podium! Do I hug her? Is that a date?', 'It is {place} place. Start with a handshake.'),
      both("On the podium! I'm so proud! I'll tell Jess!", 'Do. She enjoys hearing it twice.'),
      synthia('Glim, {place}. I have turned the podium pink.'),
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
      both('Wait! Her best time EVER! And it got her {place}!', 'Everyone else was early.'),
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

  kit: {
    'countdown.pick': [
      both("It's KIT! Got a bag?", 'She has three.'),
      rex('Kit! Keytar in the boot, bucket in the front!'),
      rex('Tiny car! Big songs! Eyes on the HORIZON, Kit!'),
      synthia('Kit confirmed. Her breakfast has been warned.'),
    ],
    raceStart: [
      both('Go, Kit! Look at the horizon! Not the road!', 'A little of the road, please.'),
      both("She's off! She's already a funny colour!", 'Pale green. It is early for that.'),
      synthia('Kit is away. Lunch is, for now, aboard.'),
    ],
    firstDrift: [
      both("She's sideways! Kit HATES sideways!", 'She has found a rhyme for it. I cannot air it.'),
      both('That hatchback just did a pirouette!', 'A minuet, Rex. It is written on the boot.'),
      both('Is she steering or holding her stomach?', 'One hand each.'),
    ],
    showtime: [
      both("Kit, you're FLYING! Is that worse?", 'Much worse. She says do it again.'),
      both("Don't look at the stars, Kit! They MOVE!", 'I have asked them to hold still.'),
      synthia('Full boost, very small car. This is mostly a launch.'),
    ],
    lead: [
      both("KIT'S in front! In the LITTLE one!", 'No cars ahead. Nothing swaying. She approves.'),
      both("She's leading! There's a song in this!", 'She has the chorus. The bridge makes her queasy.'),
      synthia('Kit leads. The horizon is finally unobstructed.'),
    ],
    'overtake.glim': [
      both("Kit passed GLIM! I'll never hear the end of it!", 'Not at breakfast, certainly.'),
    ],
    'overtaken.glim': [
      both('Glim passed Kit! She blew her a KISS!', 'Kit says it smelled of hairspray.'),
    ],
    lastPlace: [
      both("Kit's last! Is she all right? Is she GREEN?", 'She is composing. It is called Are We Nearly There.'),
      both("She's last! She's just getting some air!", 'The air is not why she is last.'),
      synthia('Kit, last. Nobody behind to see her turn green.'),
    ],
    'finish.win': [
      both('KIT WINS! Pick her up! No! DO NOT pick her up!', 'Wise. Give it ten minutes.'),
      both('The smallest car won! The SMALLEST!', 'Kit would like the trophy. And then a flat surface.'),
      rex("Little KIT! With the little CAR! I'm a little WRECK!"),
    ],
    'finish.podium': [
      both('Podium for Kit! Is she waving or wobbling?', 'Both, in {place}. Keep the step low.'),
      both('A podium! She asked me for a BUCKET! For the ice?', 'Let us say yes, Rex. For the ice.'),
      synthia('Kit, {place}. Applause, please. Softly, for her head.'),
    ],
    timeUp: [
      both('Time! Kit, you can stop! You can STOP!', 'That is the happiest she has looked all day.'),
      both('The clock got her! Somebody open a door!', 'It is open. Stand well back.'),
      synthia('Out of time. Kit asks if the ground could stop too.'),
    ],
  },

  azure: {
    'countdown.pick': [
      both('Azure! No rush!', 'A mistake, Rex.'),
      rex("It's Azure! Nobody say the words CALM DOWN!"),
      rex("The Bluenote's out! Don't touch it! Don't LOOK at it!"),
      synthia('Azure confirmed. The bonnet was shut with feeling.'),
    ],
    raceStart: [
      both("Azure's off! Azure was ready at NOON!", 'I have been spoken to about the pace of my lights.'),
      both('Go, Azure! Wow! That was a LOT of horn!', 'It was a question. I have bleeped the wording.'),
      synthia('Azure is away, and already behind schedule. Ask Azure.'),
    ],
    firstDrift: [
      both('AZURE went sideways! On PURPOSE?', 'Under protest. A form has been filed.'),
      both("That's a slide! Azure HATES slides!", 'Azure is the one who has to change those tyres.'),
      synthia('Azure has drifted, once, to prove a point.'),
    ],
    showtime: [
      both('Azure hit the lights! Is that a SMILE?', 'Wind resistance.'),
      both('All that SPEED! What did you put in it, Azure?', 'Never ask. It takes an hour, with diagrams.'),
      synthia('Stars released. Azure wants to know what they weigh.'),
    ],
    lead: [
      both('Azure leads! Nobody left to shout at!', 'There is still the car. And you.'),
      both('First place! That fixes everything!', 'Azure fixed everything. First place is a symptom.'),
      synthia('Azure is first, and asks what kept everybody.'),
    ],
    lastPlace: [
      both("Azure's LAST? Who's going to tell Azure?", 'Azure knows. The dashboard knows too.'),
      both('Azure is behind everybody! EVERYBODY!', 'I have muted that channel for your protection.'),
      synthia('Azure is last. Eight people should be nervous.'),
    ],
    'finish.win': [
      both("AZURE WINS! I'm going in for a hug!", 'Bring a spanner. It helps to look useful.'),
      both('Victory! Say something to the fans, Azure!', 'Azure said: the left rear is loose.'),
      both("The band's own MECHANIC won!", 'And has already started taking the car apart.'),
    ],
    'finish.podium': [
      both('Podium, Azure! Top three! Lovely! Yes?', 'It is {place}. I would start running.'),
      both("Azure's tightening the PODIUM!", 'It had a wobble. It no longer dares.'),
      synthia('Azure, {place}. The trophy has been sent back for torque.'),
    ],
    timeUp: [
      both("Time's up! Azure's arguing with the CLOCK!", 'The clock is losing.'),
      both('Out of time! Azure is opening the bonnet!', 'The fault is not in there. You tell Azure.'),
      synthia('Time has run out. Azure ran out of patience first.'),
    ],
  },

  shay: {
    'countdown.pick': [
      both('SHAY! How do I look?', 'Shay is being kind.'),
      rex('Shay! Check my collar! No! Check the MIRRORS!'),
      rex("It's Shay! I should have worn the OTHER satin!"),
      synthia('Shay confirmed. The gloves took longest.'),
    ],
    raceStart: [
      both("Shay's away! Is the car wearing a CAPE?", 'That is a spoiler. It is lined.'),
      both('Shay goes! Did you see that LAUNCH?', 'Shay asks how it looked from the left.'),
      synthia('Shay is away. Not a pleat out of place.'),
    ],
    firstDrift: [
      both("Shay's sideways! It's like a RUNWAY!", 'Step, turn, pause. No pause, please.'),
      both("That's the car's good side! Is it?", 'They are both the good side. Shay was firm.'),
      synthia('First slide from Shay. It hangs beautifully.'),
    ],
    showtime: [
      both('It matches! The stars MATCH the car!', 'Shay sent me a swatch.'),
      both("I can't see! It's all SEQUINS!", 'Two are sequins. The rest are mine.'),
      synthia('Showtime. Shay has asked for it slightly warmer.'),
    ],
    lead: [
      both('Shay leads! And LOOKS like it!', 'Shay has looked like that since ninth place.'),
      both("Shay's out front! Everybody copy that!", 'They will. By spring, in cheaper fabric.'),
      synthia('Shay leads. The others get the back view, also hemmed.'),
    ],
    lastPlace: [
      both("Shay's LAST! But it looked so GOOD!", 'Judges notice style. Clocks are less refined.'),
      both('Last! In THAT outfit! It should be illegal!', 'The outfit is leading. The car is last.'),
      synthia('Shay is last. Nobody ahead is dressed for it.'),
    ],
    'finish.win': [
      both('SHAY WINS! What a LOOK! I mean, DRIVE!', 'Shay will accept either.'),
      both('First place! Shay wants to see the replay!', 'Only the hair. Twice, in slow motion.'),
      synthia('Shay wins. The trophy will be re-covered by morning.'),
    ],
    'finish.podium': [
      both('Shay on the podium! Look at that POSE!', 'It was designed for first. It works in {place}.'),
      both('Podium! And the sash is a perfect FIT!', 'Shay brought the sash.'),
      synthia('Shay, {place}. The step was the wrong shade. Was.'),
    ],
    timeUp: [
      both('Time! Shay, how does it feel?', 'Unfinished. Like a hem.'),
      both('Over? But it was so well CUT!', 'And then it was cut short.'),
      synthia('Out of time. Shay says the red digits clashed.'),
    ],
  },

  rev: {
    'countdown.pick': [
      both('REV! Are you ready?', 'Since breakfast.'),
      rex("It's the new kid! She's revving! It's her NAME!"),
      rex('Rev! Sticks DOWN! Hands on the WHEEL!'),
      synthia('Rev confirmed. She has brought her own count-in.'),
    ],
    raceStart: [
      both('One, two, three, REV! What a LAUNCH!', 'The tarmac would like a word.'),
      both('She launched so hard my desk moved!', 'It is on wheels. But yes.'),
      both('Go, Rev! She asked if she could start EARLY!', 'Twice. Once in writing.'),
    ],
    firstDrift: [
      both("That's a wide one! That's a WIDE one!", 'Rev likes to use the whole kit.'),
      both("Rev's sliding! It's like a piano falling!", 'Heavier than a piano. Better rhythm.'),
      synthia('First slide. Rev has asked if she can keep the tape.'),
    ],
    showtime: [
      both("It's a drum solo! It's a DRUM SOLO!", 'Four bars. Do hold on to something.'),
      both('Look at all those stars! For the NEW kid!', 'I gave her a few extra. Do not tell Azure.'),
      synthia('Rev has hit the lights. Rev hits everything.'),
    ],
    lead: [
      both("The new one's in FRONT! Who hired her? GENIUS!", 'You had asked for a quieter drummer, Rex.'),
      both("Rev leads! She's drumming on the DOOR!", 'In four-four. The door is coping.'),
      synthia('Rev sets the tempo. Eight cars are following it.'),
    ],
    lastPlace: [
      both("Rev's last! And still SMILING! How?", 'She can see everyone from there.'),
      both("Chin up, Rev! Everybody's been last!", 'Rev says it is great back there. She means it.'),
      synthia('Rev is last. The backbeat has to come from somewhere.'),
    ],
    'finish.win': [
      both('REV WINS! She won her SEAT and now THIS!', 'A drum-off, a drag race, a Prix. She collects them.'),
      both('She did it! The new kid DID it!', 'She has already lined up for the next one.'),
      rex('REV! Take a bow! Take two! Take my JACKET!'),
    ],
    'finish.podium': [
      both("Rev's on the podium! She's DRUMMING on it!", 'In {place}. It has a good low end.'),
      both('Look at her! She thinks she WON!', 'It is {place}. Nobody is to correct her.'),
      synthia('Rev, {place}. The step is now a snare.'),
    ],
    timeUp: [
      both('Time! Somebody tell Rev to stop!', 'I have tried. She is taking it from the top.'),
      both('Oh, Rev! And you were so KEEN!', 'She still is. She has rejoined the queue.'),
      synthia('Time. Every drummer runs over eventually.'),
    ],
  },

  razz: {
    'countdown.pick': [
      both('Oh no. RAZZ.', 'Smile, Rex. We are live.'),
      rex('Razz! Welcome! Lovely! I said it! I SAID it!'),
      rex("It's Razz! I'm neutral! This is my neutral FACE!"),
      synthia('Razz confirmed. The trophy is already monogrammed.'),
    ],
    raceStart: [
      both('Razz is away! She waved! At her LAWYERS!', 'They are here to time the clock.'),
      both('Full throttle! She never asked if we were ready!', 'She has never asked anyone anything.'),
      synthia('Razz has launched. She considers this a formality.'),
    ],
    'raceStart.field': [
      both("Razz starts LAST? Ha! Sorry! It's not... HA!", 'She would like to know who is responsible.'),
    ],
    firstDrift: [
      both("She's sliding! The car said NO to her!", 'A first for both of them.'),
      both("Razz is sideways! It's... it's quite good!", 'That must have hurt to say.'),
      synthia('First slide. Razz believes the corner moved for her.'),
    ],
    showtime: [
      both('You gave RAZZ stars? Synthia! WHY?', 'I light everyone equally. It annoys her most.'),
      both('Look at her! She thinks the lights are for HER!', 'She thinks that about the sun, Rex.'),
      synthia('Showtime. Razz has sent the stars back for bigger ones.'),
    ],
    lead: [
      both("Razz leads. Good for Razz. That's... fine.", 'Your pencil has snapped, Rex.'),
      both("She's in front! She's not even SURPRISED!", 'She was surprised by second.'),
      synthia('Razz leads, as she had already told the newspapers.'),
    ],
    'overtake.glim': [
      both('Razz passed GLIM! No! Put her BACK!', 'That is not how passing works.'),
    ],
    'overtaken.glim': [
      both('GLIM got Razz! I am a PROFESSIONAL! GLIM!', 'You are a professional standing on a desk.'),
    ],
    lastPlace: [
      both('Razz is LAST! What a shame! What a SHAME!', 'You have thrown confetti, Rex.'),
      both('RAZZ! In LAST! Can somebody get a photo?', 'I have taken nine.'),
      synthia('Razz is last. Her staff are afraid to mention it.'),
    ],
    'finish.win': [
      both('Razz wins. Congratulations. I said it NICELY!', 'You did. Your knuckles are white.'),
      both('She WON! Now she gets to be RIGHT about it!', 'For years, I expect.'),
      both("First place, Razz. Oh no. She's brought a SPEECH!", 'Eleven pages. She wrote it last week.'),
    ],
    'finish.podium': [
      both("She came {place}! She's FURIOUS! I'm... neutral!", 'She is having the step raised.'),
      both('A trophy for Razz! She gave it BACK!', 'It says {place}. She assumed a misprint.'),
      synthia('Razz, {place}. She has asked if it comes in first.'),
    ],
    timeUp: [
      both("She can't buy more TIME! HA! Oh, I'm sorry!", 'She has tried. I do not take cheques.'),
      both('Out of time! Oh dear! Oh dear, oh DEAR!', 'Please stop dancing, Rex.'),
      synthia('Time has expired. Razz has ordered another clock.'),
    ],
  },

  moxie: {
    'countdown.pick': [
      both('MOXIE? Is that legal?', 'Technically. Always.'),
      rex("It's Moxie! Somebody hide the rulebook!"),
      rex('Moxie! Nice and clean, please! PLEASE!'),
      synthia('Moxie confirmed. The form was signed in pencil.'),
    ],
    raceStart: [
      both('Moxie goes! Was that a jump start?', 'It was a start. The rules never define jump.'),
      both("Moxie's away! With the RULEBOOK on the seat!", 'It is wearing the seat belt. Rule four.'),
      synthia('Moxie is away. Nothing in rule one forbids it.'),
    ],
    firstDrift: [
      both('Is Moxie allowed to go SIDEWAYS?', 'The rules say forward. They do not say facing.'),
      both("That's a whole BUILDING going sideways!", 'Planning permission was not sought.'),
      synthia('First slide. Moxie calls it parking, for tax reasons.'),
    ],
    showtime: [
      both("Moxie with STARS! That can't be in the rules!", 'Page thirty. In the margin. In crayon.'),
      both("It's a brick with a light show! It's... nice!", 'I will play that back to you later.'),
      synthia('Stars released. Moxie has read their terms.'),
    ],
    lead: [
      both('Moxie leads? Check the rules! ALL of them!', 'I have. So has Moxie. It stands.'),
      both("Moxie's first! Fair and square! I feel SICK!", 'Square, certainly.'),
      synthia('Moxie leads, under a generous reading of the word.'),
    ],
    lastPlace: [
      both("Moxie's LAST! Find a loophole for THAT!", 'Moxie suggests counting from the back.'),
      both('Dead last! The big bad BRUISER! Tee hee!', 'You said tee hee, Rex. It is on tape.'),
      synthia('Moxie is last. The rules are silent. So is Moxie.'),
    ],
    'finish.win': [
      both('Moxie WINS? There must be a rule! Find a RULE!', 'There was one. Moxie is standing on it.'),
      both('Congratulations, Moxie. Through my TEETH!', 'Moxie would like that in writing.'),
      synthia('Moxie wins. Your appeal was rejected in advance, Rex.'),
    ],
    'finish.podium': [
      both("Podium for Moxie! Fine! I'll... nod.", 'A nod is the legal minimum.'),
      both('Moxie came {place}! Then why the big GRIN?', 'Moxie has read what {place} is entitled to.'),
      synthia('Moxie, {place}. The word winner is being contested.'),
    ],
    timeUp: [
      both("Time's up! No arguing, Moxie! NO ARGUING!", 'Moxie has asked me to define time.'),
      both('The clock won! The clock WON! Good clock!', 'Moxie is reading its warranty.'),
      synthia('Time. There is no loophole. Moxie is still looking.'),
    ],
  },

  squall: {
    'countdown.pick': [
      both('Squall! Boo! Oh, sorry!', 'Squall said it first.'),
      rex("It's Squall! I can't boo! I've TRIED!"),
      rex('A Misfire with a PACKED LUNCH! Hello, Squall!'),
      synthia('Squall confirmed. A thank-you note has arrived.'),
    ],
    raceStart: [
      both('Squall is away! After checking the mirrors!', 'And wishing the lights a pleasant race.'),
      both("Squall's off! In a nice sensible car!", 'There is a blanket on the back seat. Folded.'),
      synthia('Squall has pulled away. The indicator is still on.'),
    ],
    firstDrift: [
      both("Squall's sliding! SQUALL! How naughty!", 'Squall has apologised to the tyres.'),
      both('A Misfire drifting POLITELY! Is that a thing?', 'It is now. Note the hand signal.'),
      synthia('First slide. Squall had hoped nobody was looking.'),
    ],
    showtime: [
      both("Squall's all lit up! Don't be shy!", 'I was asked for something not too bright.'),
      both('Go, Squall! No! I mean... oh, go ON then!', 'You held out until the stars, Rex.'),
      synthia('Showtime. Squall is thanking the stars individually.'),
    ],
    lead: [
      both("Squall LEADS! Is it wrong that I'm pleased?", 'Slightly. I will not log it.'),
      both("Squall's first! And looking behind! WHY?", 'To see if anyone would like to go ahead.'),
      synthia('Squall leads, and is sorry you had to hear it from me.'),
    ],
    lastPlace: [
      both("Squall's last! Ha! Oh, that felt HORRIBLE!", 'Squall forgives you. That is the worst part.'),
      both('Dead last! Did Squall let them ALL by?', 'It was not entirely voluntary.'),
      synthia('Squall is last, and holding the door for nobody.'),
    ],
    'finish.win': [
      both("Squall WON! I'm furious! I'm DELIGHTED!", 'Squall has offered to share it eight ways.'),
      both('A Misfire won CLEANLY! Can they DO that?', 'Squall will be in trouble at home.'),
      synthia('Squall wins. The speech is mostly the word sorry.'),
    ],
    'finish.podium': [
      both('Squall on the podium! Oh, GOOD for... I mean!', 'You may finish the sentence, Rex.'),
      both("A trophy for Squall! Squall's CRYING!", 'Happily. Everyone in {place} should be so gracious.'),
      synthia('Squall, {place}. The others were helped up first.'),
    ],
    timeUp: [
      both("A Misfire's out of time! Why am I SAD?", 'Because it is Squall. It happens to everyone.'),
      both('Somebody lend Squall a second!', 'Squall would only give it back.'),
      synthia('Time. Squall has thanked the clock for its patience.'),
    ],
  },

  cortina: {
    'countdown.pick': [
      both('Cortina! Do I curtsy?', 'No. Nobody does.'),
      rex('Her Ladyship! Of wherever it was LAST week!'),
      rex('Cortina! And the car with the FINS! Mind the fins!'),
      synthia('Cortina confirmed. Under title, she wrote yes.'),
    ],
    raceStart: [
      both("Cortina's away! She did the little WAVE!", 'From the elbow. She practises in the van.'),
      both('Off goes the Duchess! The CAR, I mean!', 'Thank you. Only one of them is a real Duchess.'),
      synthia('Cortina has departed. She does not say started.'),
    ],
    firstDrift: [
      both("She's sideways! With her little finger OUT!", 'It is the only part under control.'),
      both('The fins went one way! She went the other!', 'The road was expected to bow.'),
      synthia('First slide. Cortina calls it a royal progress.'),
    ],
    showtime: [
      both("She's glittering! Like the crown JEWELS!", 'These are also not hers.'),
      both('Is that a SAX SOLO? During the BOOST?', 'Part of one. The wind took the rest.'),
      synthia('Showtime. Cortina had asked for trumpets and a carpet.'),
    ],
    lead: [
      both("Cortina leads! I'm NOT calling her Highness!", 'She will settle for Your Grace. Do not.'),
      both("Cortina's first! In THAT old thing!", 'The car is vintage. The title is from April.'),
      synthia('Cortina leads. She refers to the rest as the staff.'),
    ],
    lastPlace: [
      both("Last! Her LADYSHIP! Ha! How... UNSEEMLY!", 'You practised that word, Rex.'),
      both("Cortina's last! Do it in the posh voice!", 'One is last.'),
      synthia('Cortina is last. She says the others are her outriders.'),
    ],
    'finish.win': [
      both('Cortina WON! Do we have to play an ANTHEM?', 'She has brought one. It has no country.'),
      both("She won! She's knighting a STEWARD!", 'It has no legal effect. He is very moved.'),
      synthia('Cortina wins. She will be impossible by teatime.'),
    ],
    'finish.podium': [
      both('Cortina on the podium! She wants a THRONE!', 'It is {place}. I can offer a folding chair.'),
      both("She came {place}! She's calling it a COUP!", 'By the common people. She means us.'),
      synthia('Cortina, {place}. She accepts on behalf of her estates.'),
    ],
    timeUp: [
      both('Time! Even for royalty! ESPECIALLY for royalty!', 'Clocks do not check titles. Somebody should.'),
      both("Out of time! She's fainting! Is she FAINTING?", 'She is checking that we are looking.'),
      synthia('Time. The reign was brief, and also imaginary.'),
    ],
  },

  ruckus: {
    'countdown.pick': [
      both('RUCKUS! Shh! No, HE said shh!', 'Quite so.'),
      rex('Ruckus! Why is he WHISPERING? Why am I?'),
      rex('A man called RUCKUS! Not a SOUND out of him!'),
      synthia('Ruckus confirmed. He objects to being confirmed.'),
    ],
    raceStart: [
      both('Ruckus goes! Eventually! There he GOES!', 'The car likes a long introduction.'),
      both('Did he even press the PEDAL?', 'He implied it.'),
      synthia('Ruckus is away. The Manifesto is still on page one.'),
    ],
    firstDrift: [
      both('A HEARSE! Going SIDEWAYS! With LOUDSPEAKERS!', 'It is a shooting brake. The mood is his own.'),
      both("Ruckus is sliding! He's not even LOOKING!", 'He is looking away from it, on principle.'),
      synthia('First slide. Ruckus has described it as a refusal.'),
    ],
    showtime: [
      both('He put on a second pair of SUNGLASSES!', 'I take it as a compliment to the stars.'),
      both('Stars! All over that gloomy CAR! It works!', 'He asked for none. I have sent him the bill.'),
      synthia('Showtime. Ruckus is turning his collar up at it.'),
    ],
    lead: [
      both('Ruckus LEADS! But he HATES whoever leads!', 'He is in a very difficult position. First.'),
      both("Ruckus is in front! He's booing HIMSELF!", 'Quietly. It is quite moving.'),
      synthia('Ruckus leads. He has gone over to the other side.'),
    ],
    lastPlace: [
      both("Ruckus is LAST! He's NODDING! Why the nod?", 'Everything ahead of him is now the establishment.'),
      both('Last! And he says he got there FIRST!', 'It is hard to fault. I have tried.'),
      synthia('Ruckus is last. The loudspeakers are pointing forwards.'),
    ],
    'finish.win': [
      both('Ruckus WINS! He REFUSED it! He kept the CUP!', 'He refused it in a low voice. Nobody was sure.'),
      both('What did he say? Did he say THANK YOU?', 'He said success is a room with no chairs.'),
      synthia('Ruckus wins. He will be denying it by the weekend.'),
    ],
    'finish.podium': [
      both('Ruckus came {place}! Is he HAPPY? Blink ONCE!', 'He has blinked. It may have been the flash.'),
      both('Ruckus on the podium! He is facing the WALL!', 'It is his better angle. {place}, from behind.'),
      synthia('Ruckus, {place}. High enough to be seen looking down.'),
    ],
    timeUp: [
      both('Time! He was only getting to the CHORUS!', 'There was not going to be a chorus.'),
      both("It's over! Ruckus calls it a SILENCE!", 'I will allow it. It is a good one.'),
      synthia('Out of time. Ruckus never recognised the clock.'),
    ],
  },

  velour: {
    'countdown.pick': [
      both('VELOUR! Smile!', 'That was it.'),
      rex("It's Velour! She's counting the lights IN!"),
      rex('Velour! Those GLASSES! Can she see me? HI!'),
      synthia('Velour confirmed. She has corrected my tempo.'),
    ],
    raceStart: [
      both('On the ONE! She went right on the ONE!', 'To the millisecond. I felt seen.'),
      both('Velour is away! The drums are in the BACK!', 'One drum machine. It travels better than you do.'),
      synthia('Velour has pressed start. It is her favourite button.'),
    ],
    firstDrift: [
      both("She's sideways! In TIME! Two, three, FOUR!", 'You came in late, Rex. She did not.'),
      both('Velour is sliding! And her hair is NOT!', 'It has been quantised.'),
      synthia('First slide from Velour. It has been looped.'),
    ],
    showtime: [
      both('The pads are LIT! The whole BED is lit!', 'Hers are red. Mine are everything else.'),
      both('She pressed the BUTTON! The one for TONIGHT!', 'I thought she was saving it. I am honoured.'),
      synthia('Showtime. Velour asked for it in bars, not seconds.'),
    ],
    lead: [
      both('Velour leads! Not ONE hair out of place!', 'Nor one tenth. I have looked.'),
      both("Velour's in front! Is she having FUN?", 'She has scheduled some.'),
      synthia('Velour leads. The others are welcome to follow the click.'),
    ],
    lastPlace: [
      both('Velour is LAST! And perfectly on TIME!', 'On her own time. It is very good time.'),
      both("Last! She's not even FROWNING!", 'She has a button for frowning. She is saving it.'),
      synthia('Velour is last. The pattern has not changed. Only the place.'),
    ],
    'finish.win': [
      both('VELOUR WINS! She raised a FINGER! One FINGER!', 'It was on its way to a button.'),
      both('First place! Give her a drum ROLL!', 'She has one on a pad. It is better than yours.'),
      synthia('Velour wins. She would like the applause in four-four.'),
    ],
    'finish.podium': [
      both('Velour, {place}! She checked her WATCH!', 'It agreed with her.'),
      both('Podium for Velour! Somebody said she SMILED!', 'It was a reflection. {place} has good lighting.'),
      synthia('Velour, {place}. As per the programme, she says.'),
    ],
    timeUp: [
      both('Velour ran out of TIME? But she IS time!', 'She has asked to see my working.'),
      both('Time! She pressed STOP! Before the CLOCK did!', 'By one tick. It matters to her.'),
      synthia('Time. Velour says that my clock was dragging.'),
    ],
  },

  fugue: {
    'countdown.pick': [
      both('FUGUE! Brrr!', 'They have that effect.'),
      rex("It's Fugue! They came in through the WALL!"),
      rex('Fugue! Hands on the wheel! NEAR the wheel!'),
      synthia('Fugue confirmed. My lights have gone a little green.'),
    ],
    raceStart: [
      both('Fugue is away! I never saw them ARRIVE!', 'Nobody does. It is why they are always early.'),
      both('Was that the ENGINE? It went WOOOO!', 'That was the aerial. The engine is mostly a rumour.'),
      synthia('Fugue has departed, in the older sense of the word.'),
    ],
    firstDrift: [
      both("Fugue's sliding! It's like a DRAUGHT!", 'Do close the door.'),
      both('Fugue is sideways! They LET it! They just LET it!', 'It is the only instruction the car accepts.'),
      synthia('First slide. Fugue bent the note, and the road with it.'),
    ],
    showtime: [
      both('The stars are going THROUGH them!', 'They are going round. It is only polite.'),
      both('Fugue is GLOWING! Is it you? Is it THEM?', 'We have agreed not to say.'),
      synthia('Showtime. Fugue and I are both largely light tonight.'),
    ],
    lead: [
      both("Fugue's in the LEAD! Nobody HEARD them!", 'I did. It was a rising fourth.'),
      both('Fugue leads! I have goose PIMPLES!', 'That is admiration. Or the draught.'),
      synthia('Fugue leads. Nobody behind can say when it happened.'),
    ],
    lastPlace: [
      both("Fugue is last! They're HAUNTING everybody!", 'It is best done from behind.'),
      both('Last! Wait! WHERE are they? I lost them!', 'They are behind you, Rex. Do not turn round.'),
      synthia('Fugue is last. The others keep checking their mirrors.'),
    ],
    'finish.win': [
      both('FUGUE WINS! They BOWED! I heard a CELLO!', 'There is no cello. Do not dwell on it.'),
      both("First place! They won't TOUCH the trophy!", 'It is hovering. I am helping a little.'),
      synthia('Fugue wins. The trophy was cold before they arrived.'),
    ],
    'finish.podium': [
      both('Fugue came {place}! Are they ON the step?', 'Slightly above it.'),
      both('Fugue on the podium! They shook NO hands!', 'They acknowledged several. {place}, at a distance.'),
      synthia('Fugue, {place}. The photographs have come out empty.'),
    ],
    timeUp: [
      both('Time! Fugue! Go towards the... NO! Come BACK!', 'They are only parking, Rex.'),
      both("Out of time! They're FADING! Are they fading?", 'Four seconds, with a little echo.'),
      synthia('Time. Fugue has crossed over. The car, I mean. To the pits.'),
    ],
  },
};
