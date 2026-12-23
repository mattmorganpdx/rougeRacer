import { both, rex, synthia } from './beats';
import type { McBeat, McSlot } from './types';

/**
 * What is said about the Music Videos, the bonus stages. SYNTHIA made them and is as near to excited as she gets; Rex is not sure the
 * floor is real. By the rules in `lines.ts`: true in any stage and whoever the player is.
 */
export const VIDEO_LINES = {
  // While the venue dissolves, before the first note, so not long.
  videoIntro: [
    both('Where did the ROAD go? Synthia? SYNTHIA?', 'I have put a better one there. Follow the lights.'),
    both('Is this a DREAM? Am I wearing SHOES?', 'It is a music video, Rex. Shoes are optional.'),
    synthia('My turn to direct. Drive through the lights, in time.'),
    synthia('Welcome to my imagination. Please keep to the beat.'),
  ],
  // A full combo, which sets off Showtime.
  videoCombo: [
    both('How are they DOING that? Is it MAGIC?', 'It is counting to four. Beautifully.'),
    both("Every gate! EVERY GATE! I can't FEEL MY HANDS!", 'You are not driving, Rex.'),
    synthia('Every beat. I may have to sit down.'),
    synthia('Perfect time. I have turned everything on.'),
    rex("It's all lit UP! Is it meant to be this BIG?"),
  ],
  // The big section of the song comes in.
  videoDrop: [
    both("What's happening? Why is it getting LOUDER?", 'This is the chorus. I have been looking forward to it.'),
    rex("Hold on to something! There's NOTHING to hold on to!"),
    synthia('And now, every light I have.'),
  ],
  // A long combo has just been lost.
  videoMiss: [
    both('Missed one! Does it HURT them?', 'They are made of light, Rex. Only my feelings.'),
    synthia('One got away. The next is on its way already.'),
    rex('That was close! Or far! I am not good at lanes!'),
  ],
  // The grade: an A or a B.
  videoGrade: [
    both('Is it over? Is the ground BACK?', 'In a moment. That was very nearly my vision.'),
    both('I think I liked it! I think I LIKED it!', 'I will put that on the poster.'),
    synthia('A fine take. I would change almost nothing.'),
  ],
  'videoGrade.s': [
    both("That was PERFECT! Why am I CRYING?", 'Because it was. We are keeping that take.'),
    synthia('That is exactly how I dreamed it. I do not say that.'),
    synthia('Flawless. I have watched it back twice already.'),
  ],
  'videoGrade.c': [
    both('Was that good? I had my eyes CLOSED!', 'It was very relaxed. We will fix it in the edit.'),
    both('Well, nobody fell OFF! I was sure of it!', 'There is no off. I checked.'),
    synthia('An unusual reading of the rhythm. I admire the nerve.'),
  ],
} satisfies Partial<Record<McSlot, McBeat[]>>;
