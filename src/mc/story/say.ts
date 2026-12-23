import type { Exchange, StoryLine } from './types';

export const rex = (text: string): StoryLine => ({ who: 'rex', text });
export const synthia = (text: string): StoryLine => ({ who: 'synthia', text });
export const rival = (text: string): StoryLine => ({ who: 'rival', text });

export const say = (...lines: StoryLine[]): Exchange => ({ lines });
/** Only with the Zingers in the cast. */
export const withZingers = (...lines: StoryLine[]): Exchange => ({ lines, with: 'zingers' });
export const withoutZingers = (...lines: StoryLine[]): Exchange => ({ lines, without: 'zingers' });
