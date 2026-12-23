import { both, rex, synthia } from '../beats';
import type { TrickBank } from './types';

export const synthiaEncore: TrickBank = {
  trickOwn: [
    both('There are THREE of them! Synthia? Three?', 'Two of them are mine. Let them choose.'),
    both("Which one's real? Don't tell me! TELL me!", 'The one that is not made of light, Rex.'),
    synthia('One encore, holographic. They may cheat that instead.'),
    rex('They went for the HOLOGRAM! They went for the LIGHT!'),
  ],
};
