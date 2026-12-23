import type { TrickId, TrickOutcome } from '../race/tricks';

export interface TrickText {
  /** Of the button, in up to nine characters. */
  name: string;
  /** What is coming, and what to do about it. */
  warn: readonly [title: string, note: string];
  /** What came of it. */
  result: Readonly<Record<TrickOutcome, string>>;
}

/** What the HUD says about each trick when it is aimed at the player. The MCs say it at more length, but not as fast. */
export const TRICK_TEXT: Readonly<Record<TrickId, TrickText>> = {
  'cone-spill': { name: 'CONES', warn: ['CONES!', 'GO ROUND THEM'], result: { hit: 'CONED!', dodged: 'DODGED!' } },
  spotlight: { name: 'SPOTLIGHT', warn: ['SPOTLIGHT!', 'GET OUT OF THE LIGHT'], result: { hit: 'BLINDED!', dodged: 'DODGED!' } },
  loophole: { name: 'LOOPHOLE', warn: ['LOOPHOLE!', 'FOLLOW THE GREEN LANE'], result: { hit: 'SHUT OUT!', dodged: 'THROUGH!' } },
  slick: { name: 'SLICK', warn: ['OIL!', 'GO ROUND, OR SLIDE THROUGH'], result: { hit: 'SLIPPED!', dodged: 'DODGED!' } },
  feedback: { name: 'FEEDBACK', warn: ['FEEDBACK!', 'GET OUT FROM BEHIND'], result: { hit: 'JAMMED!', dodged: 'DODGED!' } },
  inquiry: { name: 'INQUIRY', warn: ["STEWARD'S INQUIRY!", 'SLIDE TO TALK THEM ROUND'], result: { hit: 'FINED!', dodged: 'CASE CLOSED!' } },
  bouquet: { name: 'BOUQUET', warn: ['', ''], result: { hit: 'FLOWERS!', dodged: '' } },
  'synthia-encore': { name: 'ENCORE', warn: ['', ''], result: { hit: '', dodged: '' } },
};

/** For when a hologram took it, or a bunch of flowers. */
export const DECOYED = 'DECOYED!';
