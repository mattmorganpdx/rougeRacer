import type { McBeat } from './types';

export const rex = (text: string): McBeat => [{ who: 'rex', text }];
export const synthia = (text: string): McBeat => [{ who: 'synthia', text }];
export const both = (r: string, s: string): McBeat => [
  { who: 'rex', text: r },
  { who: 'synthia', text: s },
];
