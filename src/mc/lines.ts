import type { McBeat, McCategory } from './types';

export const MAX_LINE_LENGTH = 60;

const rex = (text: string): McBeat => [{ who: 'rex', text }];
const synthia = (text: string): McBeat => [{ who: 'synthia', text }];
const both = (r: string, s: string): McBeat => [
  { who: 'rex', text: r },
  { who: 'synthia', text: s },
];

/**
 * Voice guide. Rex: feelings first, facts never, always one thought away from Jess (or Glim).
 * SYNTHIA: exact, unhurried, no exclamation marks. She knows the secret and never says it.
 */
export const LINES: Record<McCategory, McBeat[]> = {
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
    both("And she's away! Glim is AWAY!", 'That is how starting works.'),
    both('Listen to that crowd!', 'One hundred and nine decibels. Mostly you.'),
    both('Jess should be seeing this!', 'She has a very good view.'),
    rex('Go go go! Sorry. Professional voice. GO!'),
    rex("Pink car, orange sky, I'm already crying!"),
    synthia('Clean launch. The clock is now your rival.'),
  ],
  firstDrift: [
    both("The back end's overtaking the front end!", 'Only briefly. It has manners.'),
    both("Oh, that's a slide! That's a real slide!", 'Rex has dropped his clipboard.'),
    both('Jess corners like that in the van!', 'What a coincidence.'),
    both("That's not the direction the car is pointing!", 'It is the direction that matters.'),
    synthia('First slide logged. Glam is accumulating.'),
    synthia('Lift, turn, throttle. Textbook. I wrote the textbook.'),
  ],
  longDrift: [
    both('Still sliding! Somebody check on the tyres!', 'The tyres have accepted this.'),
    both("I've had relationships shorter than this drift!", 'You have two at the moment.'),
    both("Hold it! Hold it! I'm holding my breath!", 'Please do not. You have a show to host.'),
    both('She waved at me mid-slide! Did she wave?', 'That was countersteer.'),
    rex("That's not a corner, that's a guitar solo!"),
    synthia('Angle steady. Speed steady. Rex, unsteady.'),
    synthia('She is now admiring the scenery through the side window.'),
  ],
  driftWall: [
    both('Beautiful, beautiful, beautiful, WALL!', 'Three out of four.'),
    both('No! It was going so well!', 'It was. Then it was a wall.'),
    both('She styled it right into the barrier!', 'Full marks until the masonry.'),
    both('I looked away for one second!', 'The wall did not.'),
    synthia('The drift was excellent. The wall disagreed.'),
    synthia('That exit was slightly wider than the road.'),
  ],
  wallHit: [
    both('That barrier came out of nowhere!', 'It has been there since 1961.'),
    both('Is Glim okay? Is JESS okay?', 'Why would you ask about Jess, Rex?'),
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
    rex('Come on, Glim! Next gate! Next gate!'),
    rex("I've got nine fingernails left! Eight!"),
    synthia('Seconds are now a luxury item.'),
    synthia('Time is short. I suggest the loud pedal.'),
  ],
  lapComplete: [
    both("That's a lap! And round she goes again!", 'The track is a loop. This was expected.'),
    both('Past the stage, and the crowd goes up!', 'So did your voice. One full octave.'),
    both('Glim, call me! I mean, nice lap!', 'This is a live broadcast.'),
    rex('One more in the books! I need a bigger book!'),
    synthia('Lap recorded. The next one may be faster.'),
    synthia('Lap complete. Hair displacement: minimal.'),
  ],
  bestLap: [
    both("That's her best lap yet! I've got goosebumps!", 'I have a graph. It is also excited.'),
    both('Quickest one today! The QUICKEST!', 'He is correct. I have noted the date.'),
    both('She found time out there! Where was it?', 'In the corners. It usually is.'),
    both("I'm telling Jess about that lap tonight!", 'She will act surprised.'),
    synthia('Fastest lap of the race. I have underlined it.'),
    synthia('A new best. Your previous self sends regards.'),
  ],
  finalLap: [
    both('Final lap! Everything louder!', 'I have adjusted everything.'),
    both('Last one! Leave it all on the Boardwalk!', 'Except the paint, please.'),
    both("Last lap! I'm standing on my chair!", 'It is a swivel chair, Rex.'),
    both("Last lap! If she wins, I'm telling her how I feel!", 'Which one, Rex?'),
    synthia('One lap remains. Make it the encore.'),
    synthia('Final lap. Caution is no longer cost-effective.'),
  ],
  glamFull: [
    both("The meter's full! It's glowing at me!", 'It is glowing at everyone.'),
    both("That's maximum glam! Is that safe?", 'Nobody has ever asked before.'),
    both("Ohhh, she's shimmering. Is it hot in here?", 'That is the meter. And yes.'),
    rex("She's fully charged! Hit it, Glim, HIT it!"),
    synthia('Glam at one hundred percent. Do press the button.'),
    synthia('Meter full. I have stars waiting.'),
  ],
  showtime: [
    both('LIGHTS! STARS! LOOK AT HER GO!', 'Releasing eleven thousand stars.'),
    both('I can taste colours!', 'That will pass in three seconds.'),
    both("She's a comet! She's an actual comet!", 'She is a car. But I take the point.'),
    both('There are stars on the ROAD!', 'I put them there.'),
    rex("The whole track's lit up! I'M lit up!"),
    synthia('Projectors to full. Do try to keep up, Rex.'),
    synthia('This is my favourite part. Tell no one.'),
  ],
  finish: [
    both('Across the line! She did it! She DID it!', 'Race complete. Rex is hugging a monitor.'),
    both("That's the show, folks! What a drive!", 'The lighting was also very good.'),
    both("Where's Jess? She missed the whole thing!", 'She missed nothing, Rex.'),
    both("I'm not crying! It's the hairspray!", 'It is both.'),
    synthia('Finish confirmed. The stage is yours tonight.'),
    synthia('Chequered flag. The encore begins at nine.'),
  ],
  newRecord: [
    both('New record! NEW RECORD! Call my mother!', 'She is already on line two.'),
    both("Nobody's ever gone that fast! Nobody!", 'I checked. Nobody has.'),
    both('She rewrote the record book! In pink!', 'The ink is still drying.'),
    both('Record! I could kiss her! Wait. Could I?', 'Let us start with a trophy.'),
    synthia('The record is yours. I have retired the old one.'),
    synthia('A new record. I shall pretend I predicted it.'),
  ],
  timeUp: [
    both('No! The clock! She was so close!', 'The clock regrets nothing. I regret a little.'),
    both("That's all the time we've got, folks!", 'Literally.'),
    both('Cut to commercial! Cut to ANYTHING!', 'Now showing: hairspray.'),
    both("It's fine! I'm fine! Are you fine?", 'He is not fine. Please try again.'),
    synthia('Time has expired. The hair has not.'),
    synthia('Out of seconds. I can always count again.'),
  ],
};
