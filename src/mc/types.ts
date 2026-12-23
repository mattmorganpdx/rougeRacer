import type { TrickId } from '../race/tricks';
import type { VariantId } from '../track/types';

export type McSpeaker = 'rex' | 'synthia';

export interface McLine {
  who: McSpeaker;
  text: string;
}

/** One caption beat: a single line, or a Rex/SYNTHIA exchange shown in order. */
export type McBeat = McLine[];

export type McCategory =
  | 'titleIdle'
  | 'venueIntro'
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
  | 'rivalHome'
  | 'unlock'
  | 'tourHub'
  | 'rivalNamed'
  | 'standings'
  | 'tourWon'
  | 'tourLost'
  | GhostCategory
  | VideoCategory
  | TrickCategory;

/** At the end of a race against a ghost. */
export type GhostCategory = 'ghostBeaten' | 'ghostAhead' | 'ghostNew';

/** In a bonus stage. */
export type VideoCategory = 'videoIntro' | 'videoCombo' | 'videoDrop' | 'videoMiss' | 'videoGrade';

/** For tricks aimed at the player, and for the player's own. */
export type TrickCategory = 'trickWarn' | 'trickHit' | 'trickDodged' | 'trickOwn';

type Misfire = 'razz' | 'moxie' | 'squall' | 'cortina';
type Lumigram = 'glim' | 'kit' | 'azure' | 'shay' | 'rev';
type Zinger = 'ruckus' | 'velour' | 'fugue';

/**
 * A set of interchangeable beats: a category's general ones, or `category.variant` for a particular rival or situation.
 * A variant with no set of its own uses the general one.
 */
export type McSlot =
  | McCategory
  | 'countdown.pick'
  | 'countdown.grid'
  | 'countdown.retry'
  | 'countdown.encore'
  | 'countdown.ghost'
  | 'raceStart.field'
  | `overtake.${Misfire | Lumigram | Zinger}`
  | `overtaken.${Misfire | Lumigram | Zinger}`
  | 'leadLost.misfires'
  | 'leadLost.zingers'
  | 'bestLap.fastest'
  | `contact.${Misfire | 'glim' | 'zingers'}`
  | 'contact.own'
  | 'contact.own.misfires'
  | 'contact.own.zingers'
  | 'rivalWin.misfires'
  | 'rivalWin.zingers'
  | 'rivalWin.glim'
  | 'finish.win'
  | 'finish.podium'
  | 'finish.midfield'
  | 'finish.last'
  | 'newRecord.beaten'
  | 'timeUp.podium'
  | 'timeUp.midfield'
  | 'timeUp.last'
  | 'standings.first'
  | 'standings.up'
  | 'standings.down'
  | 'tourLost.cut'
  | 'videoGrade.s'
  | 'videoGrade.c'
  | `${TrickCategory}.${TrickId}`;

/** Beats about any rival in a band, which join the set of each of them. */
export type McPool = `${'overtake' | 'overtaken'}.${'lumigrams' | 'misfires' | 'zingers'}` | 'contact.misfires';

/** Beats that are only true some of the time, to add to the general ones. */
export type McBank = Partial<Record<McSlot | McPool, McBeat[]>>;

/** Lines for one venue, in `venues/`. */
export interface VenueBank {
  /** Only in these variants. In all of them if left out. */
  variants?: readonly VariantId[];
  /** Only with this driver as the player, by id. */
  player?: string;
  lines: McBank;
}

/** Fills the `{rival}`, `{place}`, `{speed}`, `{driver}` and `{livery}` in a line. */
export interface McFacts {
  /** Racer id. */
  rival?: string | null;
  place?: number;
  /** m/s. */
  speed?: number;
  /** Driver id, of whoever the livery is for. */
  driver?: string;
  /** As shown to the player. */
  livery?: string;
}

/** The line being spoken right now. `id` is unique per line, so a VO player can key off it. */
export interface McCaption extends McLine {
  id: number;
  category: McCategory;
  /** The set it was drawn from. */
  slot: McSlot;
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
