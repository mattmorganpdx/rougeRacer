import type { EventBus, GamePhase } from '../core/events';
import type { CommentaryOption } from '../core/options';
import { findDriver } from '../race/roster';
import { type TrickDef, TRICKS as ALL_TRICKS } from '../race/tricks';
import { type Highlight, HIGHLIGHTS, isPatient, TUNING } from './highlights';
import { fillLine, linesFor, type McPlace, weightOf } from './lines';
import { PlaceFight, type PlaceNews } from './place-fight';
import type { McBeat, McCaption, McCard, McCategory, McFacts, McLine, McSlot, McSpeaker } from './types';

interface CueRule {
  priority: number;
  /** Seconds a cue may wait for the floor before it is old news. */
  ttl: number;
  /** Seconds before this category may play again. Infinity = once per race. */
  cooldown: number;
  /** Categories sharing a group share a cooldown. */
  group?: string;
  /** Colour commentary: only fills silence, once there has been this many seconds of it. */
  gap?: number;
  /** Explains the game: cuts off `field` beats, whatever their priority. */
  teaches?: boolean;
  /** About the other cars. */
  field?: boolean;
  /** Seconds from its beginning until something else has the floor, whatever happens. */
  within?: number;
  /** Still true however long it waits: the seconds that a line takes to say on top of those to read it do not count towards `ttl`. */
  lasting?: true;
  /** Categories this one makes pointless: cut off if playing, dropped if queued. */
  supersedes?: McCategory[];
}

/** At or above this priority a cue cuts off any lower-priority beat instead of waiting. */
const INTERRUPT_PRIORITY = 70;
const CHATTER_GAP = 2.5;
/** Overtakes are the story of the race, so they need less of a pause than other chatter. */
const PLACE_GAP = 1;

export const RULES: Record<McCategory, CueRule> = {
  // Outlives the classification, which it follows in a field.
  newRecord: { priority: 100, ttl: 8, cooldown: 0, lasting: true },
  finish: { priority: 100, ttl: 5, cooldown: 0 },
  timeUp: { priority: 100, ttl: 5, cooldown: 0 },
  raceStart: { priority: 90, ttl: 1, cooldown: Infinity },
  countdown: { priority: 85, ttl: 1, cooldown: Infinity, within: 3 },
  bestLap: { priority: 80, ttl: 3, cooldown: 0, supersedes: ['lowTime'] },
  // Outlives a best-lap exchange: with three laps, both always land on the same line crossing.
  finalLap: { priority: 78, ttl: 8, cooldown: 0, lasting: true, supersedes: ['lowTime'] },
  lapComplete: { priority: 76, ttl: 3, cooldown: 0, supersedes: ['lowTime'] },
  lowTime: { priority: 70, ttl: 1.5, cooldown: 12, teaches: true },
  checkpoint: { priority: 60, ttl: 2, cooldown: 6, supersedes: ['lowTime'] },
  showtime: { priority: 50, ttl: 1.5, cooldown: 0, teaches: true, supersedes: ['glamFull'] },
  glamFull: { priority: 45, ttl: 2, cooldown: 6, teaches: true },
  firstDrift: { priority: 44, ttl: 1, cooldown: Infinity, teaches: true },
  // These can wait: the next change of place withdraws them, so until then they are still true.
  lead: { priority: 43, ttl: 10, cooldown: 15, field: true },
  leadLost: { priority: 43, ttl: 10, cooldown: 15, field: true },
  topThree: { priority: 42, ttl: 10, cooldown: Infinity, field: true },
  lastPlace: { priority: 42, ttl: 10, cooldown: 30, field: true },
  rivalWin: { priority: 43, ttl: 6, cooldown: Infinity, field: true },
  driftWall: { priority: 40, ttl: 0.8, cooldown: 9, group: 'wall', gap: CHATTER_GAP, supersedes: ['firstDrift', 'longDrift'] },
  // Long enough to outlast a remark about the bump that came with the pass.
  overtake: { priority: 38, ttl: 5, cooldown: 5, group: 'place', gap: PLACE_GAP, field: true },
  overtaken: { priority: 38, ttl: 5, cooldown: 5, group: 'place', gap: PLACE_GAP, field: true },
  rivalHome: { priority: 37, ttl: 3, cooldown: 8, gap: PLACE_GAP, field: true },
  contact: { priority: 36, ttl: 1.5, cooldown: 12, gap: CHATTER_GAP, field: true },
  wallHit: { priority: 35, ttl: 0.8, cooldown: 9, group: 'wall', gap: CHATTER_GAP, supersedes: ['firstDrift', 'longDrift'] },
  longDrift: { priority: 20, ttl: 0.8, cooldown: 12, gap: CHATTER_GAP },
  // These follow whatever ending the race had, the second after the first.
  ghostBeaten: { priority: 100, ttl: 20, cooldown: 0, lasting: true },
  ghostAhead: { priority: 100, ttl: 20, cooldown: 0, lasting: true },
  ghostNew: { priority: 99, ttl: 20, cooldown: 0, lasting: true },
  // Follows that.
  unlock: { priority: 100, ttl: 20, cooldown: 0, lasting: true },
  // Follows that in turn.
  standings: { priority: 99, ttl: 20, cooldown: 0, lasting: true },
  tourWon: { priority: 100, ttl: 5, cooldown: 0 },
  tourLost: { priority: 100, ttl: 5, cooldown: 0 },
  // A bonus stage has the floor to itself, and more to look at than to read.
  videoIntro: { priority: 90, ttl: 1, cooldown: 0 },
  videoDrop: { priority: 75, ttl: 1, cooldown: 0 },
  videoCombo: { priority: 60, ttl: 1.5, cooldown: 25 },
  videoMiss: { priority: 40, ttl: 1, cooldown: 25, gap: CHATTER_GAP },
  videoGrade: { priority: 100, ttl: 5, cooldown: 0 },
  // No use to anybody once it has happened.
  trickWarn: { priority: 72, ttl: 0.5, cooldown: 0, field: true },
  trickHit: { priority: 66, ttl: 1.5, cooldown: 0, field: true, supersedes: ['trickWarn'] },
  trickDodged: { priority: 41, ttl: 2, cooldown: 0, field: true, supersedes: ['trickWarn'] },
  // About as urgent as a hit: whoever pressed the button knows already. It is why there is a dodge, if there is one.
  trickOwn: { priority: 65, ttl: 1.5, cooldown: 0, field: true, supersedes: ['trickWarn', 'trickDodged'] },
  // Welcome to the hub. The venue is introduced after it.
  tourHub: { priority: 2, ttl: 1, cooldown: 0 },
  rivalNamed: { priority: 2, ttl: 1, cooldown: 0 },
  // Cuts off idle chatter.
  venueIntro: { priority: 1, ttl: 1, cooldown: 0 },
  titleIdle: { priority: 0, ttl: 1, cooldown: 0 },
};

const TRICKS: Readonly<Record<string, TrickDef>> = ALL_TRICKS;

const CHARS_PER_SECOND = 48;

/** A combo in a bonus stage has to be this long for its end to be worth a word. */
const COMBO_REMARK = 10;

const FIRST_DRIFT_AFTER = 0.5;
const LONG_DRIFT_AFTER = 2.5;
/** A wall hit this soon after `driftEnd` still counts as ending the drift. */
const DRIFT_WALL_WINDOW = 0.35;
/** Softer brushes than this (m/s into the wall) pass without comment. */
const WALL_REMARK_SPEED = 5;
/** Closing speed, m/s, below which two cars touching is just racing. */
const CONTACT_REMARK_SPEED = 4;

/** The categories a settled place fight can turn into; at most one is ever queued. */
const PLACE_CATEGORIES: McCategory[] = ['lead', 'leadLost', 'topThree', 'lastPlace', 'overtake', 'overtaken'];
/** From this many places at once, it was a crowd and not one rival. */
const CROWD = 3;

const bandOf = (id: string | null) => findDriver(id)?.band;

const TITLE_FIRST_IDLE = 3;
const TITLE_IDLE_GAP = 9;
/** Seconds the highlight has to rest on a venue before it is introduced, or after the welcome to the tour hub. */
const INTRO_AFTER = 1;

/** Where there is no race to talk about yet. */
const MENUS: readonly (GamePhase | null)[] = ['title', 'select', 'venue', 'tour'];
/** Where the race is over. In a replay all of it has been said before. */
const AFTER: readonly (GamePhase | null)[] = ['results', 'replay'];

/** Seconds a line has the floor: typing it out, then time to finish reading. */
export function lineDuration(line: McLine, last: boolean): number {
  const typing = line.text.length / CHARS_PER_SECOND;
  return typing + (last ? 1.1 + line.text.length * 0.012 : 0.7);
}

const readingTime = (beat: McBeat, index: number) => lineDuration(beat[index], index === beat.length - 1);

export interface CommentaryOptions extends Partial<McPlace> {
  random?: () => number;
  /** Laps in the race, so the final lap can be called as it begins. Defaults to the GDD's 3. Like the place, only until another venue is selected. */
  laps?: number;
  /** Cars in the race, until a grid says who is on it. Default 1: a solo race, called as a time trial. */
  total?: number;
  /** Instead of the line bank, whoever the player is and wherever they are. */
  lines?: Record<McSlot, McBeat[]>;
  /** Seconds somebody takes to say a line out loud; 0 if nobody is to be heard. A line has the floor for as long as that, if it is longer than reading it takes. */
  speaking?: (line: McLine) => number;
  /** How much of a race they talk about. Default all of it. */
  detail?: () => CommentaryOption;
  /** Told what has become of everything there was to say in a race, and how many seconds after it came up. */
  log?: (category: McCategory, fate: Fate, after: number) => void;
}

/**
 * `said`; `old` news by the time there was room for it; `withdrawn` because something newer made it pointless; or left out because it was the
 * same kind of call as one just before (`repeat`), or filler when it had not been quiet for long enough (`filler`).
 */
export type Fate = 'said' | 'old' | 'withdrawn' | 'repeat' | 'filler';

/** The part of a slot after the category; the first of several to have a set is used, or failing that the general set. */
type Variant = string | null | undefined | (string | null | undefined)[];

interface Cue {
  category: McCategory;
  slot: McSlot;
  facts: McFacts;
  raised: number;
  expires: number;
}

interface Playing {
  category: McCategory;
  slot: McSlot;
  beat: McBeat;
  index: number;
  /** On the clock of `now`. */
  began: number;
  /** When the beat has to be over, on the clock of `now`. */
  until: number;
  /** Seconds into the current line. */
  t: number;
  /** Seconds it has the floor. */
  seconds: number;
  /** Id of the beat's first line; line n has id `firstId + n`. */
  firstId: number;
}

/** Decides who says what and when. No DOM; time only moves through `update`. */
export class Commentary {
  private readonly random: () => number;
  private laps: number;
  private total: number;
  private readonly fixed: Record<McSlot, McBeat[]> | undefined;
  private readonly speaking: (line: McLine) => number;
  private readonly detail: () => CommentaryOption;
  private readonly log: NonNullable<CommentaryOptions['log']>;
  private where: McPlace | undefined;
  /** What there is to say with this player in this place. */
  private lines: Record<McSlot, McBeat[]>;
  /** Id of the player's driver, as of the last grid; null before the first. */
  private player: string | null = null;
  /** Ids of the others there. */
  private rivals: readonly string[] | undefined;
  /** The player in the last race to be counted down. On the select screen `player` changes with every step. */
  private raced: string | null = null;

  private now = 0;
  /** null until the game announces a phase or any racing happens. */
  private phase: GamePhase | null = null;

  private queue: Cue[] = [];
  private playing: Playing | null = null;
  private nextId = 1;
  private silentSince = -Infinity;
  private idleAt = TITLE_FIRST_IDLE;
  /** When to introduce the venue; null once that is done, and off the venue screen. */
  private introAt: number | null = null;
  private readyAt = new Map<string, number>();
  /** In Highlights: the silence owed after the last remark, and when each kind of call may come again. */
  private quiet = 0;
  private againAt = new Map<string, number>();
  private lastWord: McSpeaker | null = null;
  /** How often each beat has been said, by player, so that a look along the line-up forgets nothing. */
  private said = new Map<string | null, Map<McBeat, number>>();
  private lastBeat = new Map<McSlot, McBeat>();

  private drifting = false;
  private driftTime = 0;
  private driftEndedAt = -Infinity;

  /** A new grid has been set and its countdown has not begun. */
  private newGrid = false;
  private retry = false;
  /** This go at the race was paid for with an encore. */
  private encore = false;
  /** There is one on the grid. */
  private ghost = false;
  private readonly fight = new PlaceFight();
  /** The player's, as last announced. */
  private place: number;

  private listeners: ((caption: McCaption | null) => void)[] = [];

  constructor(bus: EventBus, options: CommentaryOptions = {}) {
    this.random = options.random ?? Math.random;
    this.laps = options.laps ?? 3;
    this.total = options.total ?? 1;
    this.fixed = options.lines;
    this.speaking = options.speaking ?? (() => 0);
    this.detail = options.detail ?? (() => 'full');
    this.log = options.log ?? (() => {});
    if (options.venue !== undefined) this.where = { venue: options.venue, variant: options.variant ?? 'standard' };
    this.lines = this.gather();
    this.place = this.total;

    bus.on('phase', ({ phase, previous }) => this.onPhase(phase, previous));
    bus.on('gridReset', ({ player, rivals }) => {
      const other = player !== this.player || rivals?.join() !== this.rivals?.join();
      this.player = player;
      this.rivals = rivals;
      if (rivals) this.total = rivals.length + 1;
      this.ghost = false;
      if (other) this.lines = this.gather();
      this.resetRace();
    });
    bus.on('venueSelected', ({ venue, variant, track }) => {
      this.where = { venue, variant };
      this.laps = track.def.laps;
      this.lines = this.gather();
      if (this.phase === 'venue') this.introAt = this.now + INTRO_AFTER;
    });
    // Moving along the line-up, the liveries or the tour cuts the chatter off each time, so let it settle before starting again.
    for (const moved of ['driverSelected', 'liverySelected', 'venueSelected'] as const) bus.on(moved, () => (this.idleAt = this.now + TITLE_FIRST_IDLE));
    bus.on('optionsChanged', () => {
      if (this.off) this.shutUp();
      if (this.playing && this.speaking(this.playing.beat[this.playing.index]) === 0) this.unheard();
    });
    bus.on('ghostReady', () => (this.ghost = true));
    bus.on('countdown', ({ n }) => {
      if (n !== 3) return;
      const known = this.field ? (this.retry ? 'retry' : 'grid') : undefined;
      this.cueRace('countdown', this.encore ? 'encore' : this.ghost ? 'ghost' : this.player === this.raced ? known : 'pick');
      this.encore = false;
      this.raced = this.player;
    });
    bus.on('raceStart', () => this.cueRace('raceStart', this.field && !this.retry ? 'field' : undefined));
    bus.on('checkpoint', () => this.cueRace('checkpoint'));
    bus.on('lap', ({ lap, best, fastest, final }) => {
      // The last lap is raceFinish's moment.
      if (final) return;
      if (best) this.cueRace('bestLap', this.field && fastest ? 'fastest' : undefined);
      if (lap === this.laps - 1) this.cueRace('finalLap');
      else if (!best) this.cueRace('lapComplete');
    });
    bus.on('driftStart', () => {
      this.drifting = true;
      this.driftTime = 0;
    });
    bus.on('driftEnd', () => {
      this.drifting = false;
      this.driftEndedAt = this.now;
    });
    bus.on('wallHit', ({ speed }) => {
      if (speed < WALL_REMARK_SPEED) return;
      const endedDrift = this.drifting || this.now - this.driftEndedAt < DRIFT_WALL_WINDOW;
      this.cueRace(endedDrift ? 'driftWall' : 'wallHit');
    });
    bus.on('glamFull', () => this.cueRace('glamFull'));
    bus.on('showtimeStart', () => this.cueRace('showtime'));
    bus.on('showtimeEnd', () => this.dropQueued(['showtime']));
    bus.on('lowTime', () => this.cueRace('lowTime'));
    bus.on('timeUp', () => {
      if (!this.field) return this.cueEnding('timeUp');
      const rank = this.classify(this.place, this.total);
      this.cueEnding('timeUp', rank === 'win' ? 'podium' : rank, { place: this.place });
    });
    bus.on('raceFinish', ({ record, position: place, total }) => {
      if (total === 1) return this.cueEnding(record ? 'newRecord' : 'finish');
      this.cueEnding('finish', this.classify(place, total), { place });
      if (record) this.cue('newRecord', place > 1 ? 'beaten' : undefined, { place });
    });

    bus.on('ghostResult', ({ seconds, unlocked }) => {
      this.cue(seconds < 0 ? 'ghostBeaten' : 'ghostAhead');
      if (unlocked) this.cue('ghostNew');
    });

    bus.on('unlock', ({ driver, livery }) => {
      const name = findDriver(driver)?.liveries.find((l) => l.id === livery)?.name;
      // Of several, they talk about the last, which is the best.
      this.dropQueued(['unlock']);
      this.cue('unlock', undefined, { driver, livery: name });
    });

    let opening = false;
    bus.on('stopAnnounced', ({ stop, rival }) => {
      opening = stop === 0;
      if (rival === null) this.cue('tourHub');
      else this.cue('rivalNamed', undefined, { rival });
    });
    bus.on('stopFinished', ({ standingsBefore: before, standingsAfter: after }) => {
      this.cue('standings', opening ? 'first' : after < before ? 'up' : after > before ? 'down' : undefined, { place: after });
    });
    bus.on('encoreUsed', () => (this.encore = true));
    bus.on('tourFinished', ({ place, cut }) => {
      if (place === 1 && !cut) this.cue('tourWon');
      else this.cue('tourLost', cut ? 'cut' : undefined, { place });
    });
    bus.on('trick', ({ id, by, target, phase }) => {
      if (by === this.player) {
        // An answer has no warning.
        if (phase === (TRICKS[id].answers ? 'active' : 'warn')) this.cueRace('trickOwn', id);
      } else if (phase === 'warn' && target === this.player) this.cueRace('trickWarn', id, { rival: by });
    });
    bus.on('trickResult', ({ id, by, who, result }) => {
      if (who === this.player) this.cueRace(result === 'hit' ? 'trickHit' : 'trickDodged', id, { rival: by });
    });

    bus.on('bonusStart', () => {
      this.hush();
      this.cue('videoIntro');
    });
    bus.on('bonusShowtime', () => this.cue('videoCombo'));
    bus.on('bonusDrop', () => this.cue('videoDrop'));
    bus.on('bonusComboLost', ({ combo }) => combo >= COMBO_REMARK && this.cue('videoMiss'));
    bus.on('bonusGraded', ({ grade }) => {
      this.queue = [];
      this.cue('videoGrade', grade.toLowerCase());
    });

    bus.on('position', (change) => {
      this.place = change.position;
      this.fight.change(change, this.dropQueued(PLACE_CATEGORIES));
    });
    bus.on('contact', ({ a, b, speed, by }) => {
      if (a !== this.player || speed < CONTACT_REMARK_SPEED) return;
      const band = bandOf(b);
      this.cueRace('contact', by === a ? [`own.${band}`, 'own'] : [b, band], { rival: b, speed });
    });
    bus.on('racerFinish', ({ id, position: place }) => {
      if (id === this.player) return;
      if (place === 1) this.cueRace('rivalWin', [id, bandOf(id)], { rival: id });
      else this.cueRace('rivalHome', undefined, { rival: id, place });
    });
  }

  /** The line being spoken, or null in silence. */
  get current(): McCaption | null {
    const p = this.playing;
    if (!p) return null;
    return {
      ...p.beat[p.index],
      id: p.firstId + p.index,
      category: p.category,
      slot: p.slot,
      duration: p.seconds,
    };
  }

  /** Called as each line starts, and with null when the MCs fall silent or are cut off. */
  onCaption(listener: (caption: McCaption | null) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  card(who: McSpeaker): McCard | null {
    const p = this.playing;
    if (!p) return null;
    for (let i = p.index; i >= 0; i--) {
      const { who: speaker, text } = p.beat[i];
      if (speaker !== who) continue;
      const active = i === p.index;
      const shown = active ? Math.min(text.length, Math.floor(p.t * CHARS_PER_SECOND)) : text.length;
      return { id: p.firstId + i, text, shown, active };
    }
    return null;
  }

  update(dt: number): void {
    if (this.phase === 'paused') return;
    this.now += dt;

    if (this.drifting) {
      const before = this.driftTime;
      this.driftTime += dt;
      const passed = (mark: number) => before < mark && this.driftTime >= mark;
      if (passed(FIRST_DRIFT_AFTER)) this.cueRace('firstDrift');
      if (passed(LONG_DRIFT_AFTER)) this.cueRace('longDrift');
    }

    const news = this.fight.update(dt);
    if (news) this.callPlace(news);

    if (this.introAt !== null && this.now >= this.introAt) {
      this.introAt = null;
      this.cue('venueIntro');
    } else if (!this.playing && this.inMenus() && this.now >= this.idleAt) this.cue('titleIdle');

    this.advance(dt);
    this.pump();
  }

  /** Whoever is talking is not heard any more: what is left of the line only has to be read. */
  unheard(): void {
    if (this.playing) this.playing.seconds = readingTime(this.playing.beat, this.playing.index);
  }

  /** Look again at what there is to say: more of it has come in. */
  refresh(): void {
    this.lines = this.gather();
  }

  private gather(): Record<McSlot, McBeat[]> {
    return this.fixed ?? linesFor(this.player, this.total > 1, this.where, this.rivals);
  }

  private get field(): boolean {
    return this.total > 1;
  }

  /** Whether they have been told to be quiet, which they are from the countdown until the player has left the results, and in the Music Videos. */
  private get off(): boolean {
    return this.detail() === 'off' && !this.inMenus();
  }

  /** Undefined for what goes as it does in Full, which is everything if that is what is set. */
  private highlight(category: McCategory): Highlight | undefined {
    return this.detail() === 'highlights' ? HIGHLIGHTS[category] : undefined;
  }

  private inMenus(): boolean {
    return this.phase === null || MENUS.includes(this.phase);
  }

  private onPhase(phase: GamePhase, previous: GamePhase): void {
    this.phase = phase;
    if (phase === 'paused') this.unheard();
    this.introAt = phase === 'venue' ? this.now + INTRO_AFTER : null;
    if (MENUS.includes(phase)) {
      this.idleAt = this.now + TITLE_FIRST_IDLE;
    } else if (phase === 'countdown') {
      if (this.newGrid) this.retry = previous === 'results' || previous === 'paused';
      this.newGrid = false;
    } else if (phase === 'results') {
      this.drifting = false;
      this.queue = this.queue.filter((c) => RULES[c.category].priority >= RULES.finish.priority);
    }
  }

  /** Drops everything that was being said or about to be. */
  private hush(): void {
    this.readyAt.clear();
    this.againAt.clear();
    this.silentSince = -Infinity;
    this.shutUp();
  }

  private shutUp(): void {
    this.queue = [];
    if (!this.playing) return;
    this.playing = null;
    this.announce();
  }

  private resetRace(): void {
    this.newGrid = true;
    this.fight.clear();
    this.place = this.total;
    this.drifting = false;
    this.driftEndedAt = -Infinity;
    this.hush();
  }

  private callPlace({ from, to, total, rival }: PlaceNews): void {
    const facts = { rival, place: to };
    let milestone: McCategory | null = null;
    if (to === 1) milestone = 'lead';
    else if (from === 1) milestone = 'leadLost';
    else if (to === total) milestone = 'lastPlace';
    else if (to <= 3 && from > 3) milestone = 'topThree';

    if (milestone && this.ready(milestone)) this.cueRace(milestone, bandOf(rival), facts);
    else this.cueRace(to < from ? 'overtake' : 'overtaken', Math.abs(to - from) < CROWD ? rival : null, facts);
  }

  private classify(place: number, total: number): string {
    if (place === 1) return 'win';
    if (place === total) return 'last';
    return place <= 3 ? 'podium' : 'midfield';
  }

  private cueRace(category: McCategory, variant?: Variant, facts?: McFacts): void {
    if (MENUS.includes(this.phase) || AFTER.includes(this.phase)) return;
    this.phase ??= 'racing';
    this.cue(category, variant, facts);
  }

  /** Endings may arrive on either side of the switch to the results phase. */
  private cueEnding(category: McCategory, variant?: string, facts?: McFacts): void {
    if (MENUS.includes(this.phase)) return;
    this.phase ??= 'racing';
    this.queue = [];
    this.fight.clear();
    this.drifting = false;
    this.cue(category, variant, facts);
  }

  private ready(category: McCategory): boolean {
    return this.now >= (this.readyAt.get(RULES[category].group ?? category) ?? -Infinity);
  }

  private cue(category: McCategory, variant?: Variant, facts: McFacts = {}): void {
    const rule = RULES[category];
    const highlight = this.highlight(category);
    // Part of the bank may still be on its way.
    if (this.off || !this.lines[category]?.length) return;
    if (highlight?.repeats !== 'later' && (!this.ready(category) || this.isRepeat(category))) return this.log(category, 'repeat', 0);
    if (this.queue.some((c) => c.category === category)) return this.log(category, 'repeat', 0);
    // What is only true of the first of something is not saved for the next.
    if (highlight?.part === 'filler' && rule.cooldown === Infinity) this.readyAt.set(category, Infinity);
    if (rule.supersedes) this.dropQueued(rule.supersedes);
    if (highlight?.repeats === 'anyway') this.discard((c) => this.kindOf(c.category) === highlight.kind, 'withdrawn');
    const own = [variant].flat().map((v) => `${category}.${v}` as McSlot);
    const slot = own.find((s) => s in this.lines) ?? category;
    const ttl = isPatient(highlight) && highlight?.kind !== 'knock' ? Math.max(rule.ttl, TUNING.patience) : rule.ttl;
    this.queue.push({ category, slot, facts, raised: this.now, expires: this.now + ttl });
    this.pump();
  }

  /** Returns whether there was anything to drop. */
  private dropQueued(categories: McCategory[]): boolean {
    return this.discard((c) => categories.includes(c.category), 'withdrawn');
  }

  private discard(which: (cue: Cue) => boolean, fate: Fate): boolean {
    const gone = this.queue.filter(which);
    this.queue = this.queue.filter((c) => !gone.includes(c));
    for (const c of gone) this.log(c.category, this.highlight(c.category)?.part === 'filler' && fate === 'old' ? 'filler' : fate, this.now - c.raised);
    return gone.length > 0;
  }

  private kindOf(category: McCategory): string {
    return this.highlight(category)?.kind ?? category;
  }

  private isTooSoon(category: McCategory): boolean {
    return this.now < (this.againAt.get(this.kindOf(category)) ?? -Infinity);
  }

  /** Whether there has just been a call of the same kind, or there is about to be one. */
  private isRepeat(category: McCategory): boolean {
    const highlight = this.highlight(category);
    if (!highlight || highlight.repeats === 'anyway') return false;
    return this.isTooSoon(category) || this.queue.some((c) => this.kindOf(c.category) === this.kindOf(category));
  }

  /** Whether it is only the rules of Highlights that keep this from being said. */
  private isHeld({ category }: Cue): boolean {
    const highlight = this.highlight(category);
    if (!highlight || !isPatient(highlight)) return false;
    if (highlight.repeats === 'later' && this.isTooSoon(category)) return true;
    return !this.playing && this.now - this.silentSince < (highlight.part === 'soon' ? TUNING.breath : this.quiet);
  }

  /** Gives the floor to the best queued cue, if it is allowed to take it. */
  private pump(): void {
    this.discard((c) => c.expires < this.now, 'old');
    let next: Cue | null = null;
    for (const c of this.queue) {
      if (!this.isHeld(c) && this.mayTakeFloor(c.category) && (!next || RULES[c.category].priority > RULES[next.category].priority)) next = c;
    }
    if (next) this.play(next);
  }

  private mayTakeFloor(category: McCategory): boolean {
    const rule = RULES[category];
    const part = this.highlight(category)?.part;
    if (!this.playing) return this.now - this.silentSince >= (part === 'filler' ? TUNING.fillerAfter : part ? 0 : (rule.gap ?? 0));
    const playing = this.playing.category;
    // Lines are short here, so there is no cutting in, except on one about a clock that has just been put forward.
    if (part && part !== 'urgent') return playing === 'lowTime' && !!rule.supersedes?.includes(playing);
    if (rule.supersedes?.includes(playing) || (rule.teaches && RULES[playing].field)) return true;
    return rule.priority > RULES[playing].priority && (rule.priority >= INTERRUPT_PRIORITY || playing === 'titleIdle');
  }

  private play(cue: Cue): void {
    const { category, slot, facts, raised } = cue;
    const rule = RULES[category];
    const highlight = this.highlight(category);
    this.queue = this.queue.filter((c) => c !== cue);
    this.log(category, 'said', this.now - raised);
    this.readyAt.set(rule.group ?? category, this.now + rule.cooldown);
    if (highlight) this.againAt.set(this.kindOf(category), this.now + TUNING.repeatAfter[highlight.kind ?? 'other']);
    const beat = (highlight ? this.drawShort(slot, highlight) : this.draw(slot)).map((line) => ({ ...line, text: fillLine(line.text, facts) }));
    this.playing = { category, slot, beat, index: 0, began: this.now, until: this.now + (rule.within ?? Infinity), t: 0, seconds: 0, firstId: this.nextId };
    this.playing.seconds = this.floorFor(this.playing);
    this.nextId += beat.length;
    this.announce();
  }

  /** Seconds the line it has got to has the floor. */
  private floorFor({ beat, index, until }: Playing): number {
    return Math.max(readingTime(beat, index), Math.min(this.speaking(beat[index]), until - this.now));
  }

  private advance(dt: number): void {
    for (const c of this.queue) if (this.isHeld(c)) c.expires += dt;
    const p = this.playing;
    if (!p) return;
    p.t += dt;
    const read = readingTime(p.beat, p.index);
    if (p.t > read) for (const c of this.queue) if (RULES[c.category].lasting) c.expires += dt;
    if (p.t < p.seconds) return;
    // Being heard takes longer than being read. Rather than fall behind the race, they leave out the reply. Once it is over there is time.
    const last = p.index === p.beat.length - 1;
    const news = this.queue.length > 0 && !AFTER.includes(this.phase);
    const late = p.seconds > read && (news || (!last && this.now + readingTime(p.beat, p.index + 1) > p.until));
    if (last || late) {
      this.playing = null;
      if (p.category === 'tourHub' || p.category === 'rivalNamed') this.introAt = this.now + INTRO_AFTER;
      this.silentSince = this.now;
      this.quiet = TUNING.quiet + TUNING.quietPerSecond * Math.max(0, this.now - p.began - TUNING.long);
      this.idleAt = this.now + TITLE_IDLE_GAP;
    } else {
      p.index++;
      p.t = 0;
      p.seconds = this.floorFor(p);
    }
    this.announce();
  }

  /**
   * From the least said, by weight: every beat in a slot plays once before any repeats, and never twice running, with
   * the ones about this driver likely to come first. Of those, one that grants the `wishes`, as far as there are any, the first wish first.
   */
  private draw(slot: McSlot, ...wishes: ((beat: McBeat) => boolean)[]): McBeat {
    const beats = this.lines[slot];
    const last = this.lastBeat.get(slot);
    const others = beats.length > 1 ? beats.filter((b) => b !== last) : beats;
    const said = this.said.get(this.player) ?? new Map<McBeat, number>();
    const times = (b: McBeat) => said.get(b) ?? 0;
    const least = Math.min(...others.map(times));
    let choices = others.filter((b) => times(b) === least);
    for (const wish of wishes) if (choices.some(wish)) choices = choices.filter(wish);
    let ticket = this.random() * choices.reduce((sum, b) => sum + weightOf(b), 0);
    const beat = choices.find((b) => (ticket -= weightOf(b)) < 0) ?? choices[choices.length - 1];
    this.said.set(this.player, said.set(beat, times(beat) + 1));
    this.lastBeat.set(slot, beat);
    return beat;
  }

  /** One line, and now and then an exchange. Of a joke that there is no time for there is the first half. */
  private drawShort(slot: McSlot, { part }: Highlight): McBeat {
    const replied = part === 'call' && this.random() < TUNING.replyChance;
    const seconds = (beat: McBeat) => beat.reduce((sum, line, i) => sum + Math.max(this.speaking(line), readingTime(beat, i)), 0);
    if (!replied) return this.draw(slot, (b) => seconds(b.slice(0, 1)) <= TUNING.brief, (b) => b[0].who !== this.lastWord, (b) => b.length === 1).slice(0, 1);
    const beat = this.draw(slot, (b) => b.length > 1 && seconds(b) <= TUNING.briefExchange);
    return seconds(beat) <= TUNING.briefExchange ? beat : beat.slice(0, 1);
  }

  private announce(): void {
    const caption = this.current;
    if (caption) this.lastWord = caption.who;
    for (const l of this.listeners) l(caption);
  }
}
