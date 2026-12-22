export type McSpeaker = 'rex' | 'synthia';

export interface McLine {
  who: McSpeaker;
  text: string;
}

/** One caption beat: a single line, or a Rex/SYNTHIA exchange shown in order. */
export type McBeat = McLine[];
