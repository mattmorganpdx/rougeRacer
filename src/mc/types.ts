export type McSpeaker = 'rex' | 'synthia';

export interface McLine {
  who: McSpeaker;
  text: string;
}

/** One caption beat: a single line, or a Rex/SYNTHIA exchange shown in order. */
export type McBeat = McLine[];

export type McCategory =
  | 'titleIdle'
  | 'countdown'
  | 'raceStart'
  | 'firstDrift'
  | 'longDrift'
  | 'driftWall'
  | 'wallHit'
  | 'checkpoint'
  | 'lowTime'
  | 'lapComplete'
  | 'bestLap'
  | 'finalLap'
  | 'glamFull'
  | 'showtime'
  | 'finish'
  | 'newRecord'
  | 'timeUp';

/** The line being spoken right now. `id` is unique per line, so a VO player can key off it. */
export interface McCaption extends McLine {
  id: number;
  category: McCategory;
  /** Seconds the line has the floor, if nothing cuts it off. */
  duration: number;
}

/** What one speaker's portrait card shows. In an exchange, a card stays up while the other speaker replies. */
export interface McCard {
  id: number;
  text: string;
  /** Characters typed so far. */
  shown: number;
  /** False once this speaker has handed over to the other. */
  active: boolean;
}
