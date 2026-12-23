import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const slick: TrickBank = {
  trickWarn: [
    both("{rival} is LEAKING! It's PINK!", 'It is on purpose. Do go round. Or go sideways.'),
    both('Something dripping off {rival}! Is that sorry?', 'The oil is not sorry. {rival} is.'),
    synthia('{rival} is about to spill something, and regret it.'),
  ],
  trickHit: [
    both('Oh no! Slippy! SLIPPY!', '{rival} has left a card. It says sorry. It has a heart.'),
    synthia('That was the oil. {rival} is apologising by radio.'),
    rex("I can't even be cross! {rival} looks so SAD about it!"),
  ],
  trickDodged: [
    both('Past the puddle! Lovely and dry!', '{rival} is so relieved. Genuinely.'),
    synthia('Oil avoided. {rival} says thank you. How confusing.'),
    rex('Not a drop! {rival} is CLAPPING! Whose side is that?'),
  ],
  trickOwn: [
    both('Oil! On the ROAD! And a CARD? A little CARD?', 'It says sorry. The spelling is perfect.'),
    both("You can't say sorry BEFORE you do it!", 'It saves time. Manners are about planning.'),
    synthia('One puddle, pink. One apology, sincere.'),
  ],
};
