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
  | 'timeUp'
  | 'overtake'
  | 'overtaken'
  | 'topThree'
  | 'lead'
  | 'leadLost'
  | 'lastPlace'
  | 'contact'
  | 'rivalWin'
  | 'rivalHome';

type Misfire = 'razz' | 'moxie' | 'squall' | 'cortina';
type Lumigram = 'glim' | 'kit' | 'azure' | 'shay' | 'rev';

/**
 * A set of interchangeable beats: a category's general ones, or `category.variant` for a particular rival or situation.
 * A variant with no set of its own uses the general one.
 */
export type McSlot =
  | McCategory
  | 'countdown.grid'
  | 'countdown.retry'
  | 'raceStart.field'
  | `overtake.${Misfire | Lumigram}`
  | `overtaken.${Misfire | Lumigram}`
  | 'leadLost.misfires'
  | 'bestLap.fastest'
  | `contact.${Misfire}`
  | 'contact.own'
  | 'contact.own.misfires'
  | 'rivalWin.misfires'
  | 'finish.win'
  | 'finish.podium'
  | 'finish.midfield'
  | 'finish.last'
  | 'newRecord.beaten'
  | 'timeUp.podium'
  | 'timeUp.midfield'
  | 'timeUp.last';

/** Fills the `{rival}`, `{place}` and `{speed}` in a line. */
export interface McFacts {
  /** Racer id. */
  rival?: string | null;
  place?: number;
  /** m/s. */
  speed?: number;
}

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
