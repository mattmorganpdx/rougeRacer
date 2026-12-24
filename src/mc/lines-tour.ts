import { both, rex, synthia } from './beats';
import type { McBeat, McSlot } from './types';

/**
 * What is said about the tour as a whole. By the rules in `lines.ts`: true at any venue and whoever the player is.
 * `{rival}` is only filled in for `rivalNamed`, `{place}`, the player's in the standings, for `standings` and `tourLost`.
 */
export const TOUR_LINES = {
  // In the hub before the first stop.
  tourHub: [
    both("We're on TOUR! I packed eleven jackets!", 'It is twelve dates. One will have to do two.'),
    both('The Glamour Prix! From the TOP!', 'Every table starts at zero. Enjoy the symmetry.'),
    synthia('Tour schedule loaded. Rex has the snacks.'),
    rex("New tour! New me! Same van! It's making a noise!"),
  ],
  // In the hub before any other, about whoever is nearest on points.
  rivalNamed: [
    both('Watch {rival} tonight! WATCH {rival}!', 'The points say so. So does the staring.'),
    both("It's you and {rival} in the table! TENSE!", 'I have drawn a small arrow between you.'),
    both('{rival} wants your spot on the bill!', 'And will be driving accordingly.'),
    synthia('Nearest on points: {rival}. Expect elbows.'),
    synthia('Tonight your problem is called {rival}.'),
  ],
  // After the result of a stop: still in the same place, up or down.
  standings: [
    both("Still {place} on the tour! I've checked TWICE!", 'It was correct both times.'),
    both('No change in the table! Is that good?', '{place} place remains {place} place.'),
    synthia('Tour standings updated. You are {place}, as before.'),
  ],
  // There was no table before.
  'standings.first': [
    both('We have a TABLE! With NUMBERS in it!', '{place}, on a very new list.'),
    both('One down, eleven to go! How does it LOOK?', '{place}. It is early. Do sit down.'),
    synthia('The first points are in. You are {place}.'),
  ],
  'standings.up': [
    both("Up the table! Somebody's going UP!", 'To {place}. Mind the lighting rig.'),
    both('{place} on the tour! Print new posters!', 'I have moved your name up a line.'),
    synthia('The standings approve. You are now {place}.'),
  ],
  'standings.down': [
    both('Down the table! Who let that happen?', 'Arithmetic. You are now {place}.'),
    both('{place} on tour! I blame the van! Can I blame the van?', 'You may. You are still {place}.'),
    synthia('Tour position: {place}. The poster has been amended.'),
  ],
  tourWon: [
    both("TOUR CHAMPION! I'm going to need a BIGGER jacket!", 'I have ordered the gold thread.'),
    both('The whole tour! WON! All of it! The WHOLE THING!', 'Yes. That is what the word means, Rex.'),
    synthia('The Glamour Prix is yours. I shall dim everyone else.'),
  ],
  tourLost: [
    both("That's the tour! You came {place}! What a RIDE!", 'The van disagrees. The van has been through a lot.'),
    both('Last night of the tour! I hate goodbyes!', 'Then say "see you next year". You finished {place}.'),
    synthia('Final standings: {place}. I have kept a seat for next year.'),
  ],
  // Out of time, with no encores left.
  'tourLost.cut': [
    both("They've pulled the plug! On the TOUR!", 'It was a large plug. You were {place} at the time.'),
    both('No more encores? Can we clap LOUDER?', 'I am afraid that is not the mechanism.'),
    synthia('The tour ends here. The crowd was asked to go home.'),
  ],
  // In place of the usual countdown, so it has to fit inside the three-second lights.
  'countdown.encore': [
    rex('ENCORE! They want an ENCORE! So do I!'),
    synthia('One encore spent. Do make it count.'),
    rex("We're doing it again! The crowd never left!"),
  ],
} satisfies Partial<Record<McSlot, McBeat[]>>;
