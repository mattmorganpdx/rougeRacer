import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const spotlight: TrickBank = {
  trickWarn: [
    both('Lights! {rival} has got the LIGHTS!', 'Leave the bright part. It is only bright in the middle.'),
    both("Who's moving that searchlight? {rival}?", 'It is looking for you. Do not wave.'),
    rex("{rival} can't stand NOT being in the spotlight!"),
  ],
  trickHit: [
    both("I can't SEE! Can YOU see? {rival} did this!", 'Steer for the dark, please. Both of you.'),
    synthia('Blinded by {rival}. The hair, however, looks superb.'),
    rex("Too bright! It's like looking at my JACKET!"),
  ],
  trickDodged: [
    both('Out of the light! {rival} is lighting up TARMAC!', 'It is well-lit tarmac. It has never looked better.'),
    synthia('The spotlight has lost interest. {rival} has not.'),
    rex('Too quick for the lighting crew! HA!'),
  ],
  trickOwn: [
    both("A SEARCHLIGHT? On somebody who's DRIVING?", 'It is in the contract. Page one. In bold.'),
    both('Turn that off! Who plugged that IN?', 'A sewer engineer. It is a very long cable.'),
    synthia('Spotlight requested. Nobody else is to enjoy it.'),
  ],
};
