import type { EventBus, GamePhase } from '../core/events';
import { LINES } from './lines';
import type { McBeat, McCaption, McCard, McCategory, McLine, McSpeaker } from './types';

interface CueRule {
  priority: number;
  /** Seconds a cue may wait for the floor before it is old news. */
  ttl: number;
  /** Seconds before this category may play again. Infinity = once per race. */
  cooldown: number;
  /** Categories sharing a group share a cooldown. */
  group?: string;
  /** Colour commentary: only fills silence, and leaves some afterwards. */
  chatter?: boolean;
  /** Categories this one makes pointless: cut off if playing, dropped if queued. */
  supersedes?: McCategory[];
}

/** At or above this priority a cue cuts off any lower-priority beat instead of waiting. */
const INTERRUPT_PRIORITY = 70;

export const RULES: Record<McCategory, CueRule> = {
  newRecord: { priority: 100, ttl: 5, cooldown: 0 },
  finish: { priority: 100, ttl: 5, cooldown: 0 },
  timeUp: { priority: 100, ttl: 5, cooldown: 0 },
  raceStart: { priority: 90, ttl: 1, cooldown: Infinity },
  countdown: { priority: 85, ttl: 1, cooldown: Infinity },
  bestLap: { priority: 80, ttl: 3, cooldown: 0, supersedes: ['lowTime'] },
  // Outlives a best-lap exchange: with three laps, both always land on the same line crossing.
  finalLap: { priority: 78, ttl: 8, cooldown: 0, supersedes: ['lowTime'] },
  lapComplete: { priority: 76, ttl: 3, cooldown: 0, supersedes: ['lowTime'] },
  lowTime: { priority: 70, ttl: 1.5, cooldown: 12 },
  checkpoint: { priority: 60, ttl: 2, cooldown: 6, supersedes: ['lowTime'] },
  showtime: { priority: 50, ttl: 1.5, cooldown: 0, supersedes: ['glamFull'] },
  glamFull: { priority: 45, ttl: 2, cooldown: 6 },
  driftWall: { priority: 40, ttl: 0.8, cooldown: 9, group: 'wall', chatter: true, supersedes: ['firstDrift', 'longDrift'] },
  wallHit: { priority: 35, ttl: 0.8, cooldown: 9, group: 'wall', chatter: true, supersedes: ['firstDrift', 'longDrift'] },
  firstDrift: { priority: 30, ttl: 1, cooldown: Infinity, chatter: true },
  longDrift: { priority: 20, ttl: 0.8, cooldown: 12, chatter: true },
  titleIdle: { priority: 0, ttl: 1, cooldown: 0 },
};

const CHATTER_GAP = 2.5;
const CHARS_PER_SECOND = 48;

const FIRST_DRIFT_AFTER = 0.5;
const LONG_DRIFT_AFTER = 2.5;
/** A wall hit this soon after `driftEnd` still counts as ending the drift. */
const DRIFT_WALL_WINDOW = 0.35;
/** Softer brushes than this (m/s into the wall) pass without comment. */
const WALL_REMARK_SPEED = 5;

const TITLE_FIRST_IDLE = 3;
const TITLE_IDLE_GAP = 9;

/** Seconds a line has the floor: typing it out, then time to finish reading. */
export function lineDuration(line: McLine, last: boolean): number {
  const typing = line.text.length / CHARS_PER_SECOND;
  return typing + (last ? 1.1 + line.text.length * 0.012 : 0.7);
}

export interface CommentaryOptions {
  random?: () => number;
  /** Laps in the race, so the final lap can be called as it begins. Defaults to the GDD's 3. */
  laps?: number;
  lines?: Record<McCategory, McBeat[]>;
}

interface Cue {
  category: McCategory;
  expires: number;
}

interface Playing {
  category: McCategory;
  beat: McBeat;
  index: number;
  /** Seconds into the current line. */
  t: number;
  /** Id of the beat's first line; line n has id `firstId + n`. */
  firstId: number;
}

/** Decides who says what and when. No DOM; time only moves through `update`. */
export class Commentary {
  private readonly random: () => number;
  private readonly laps: number;
  private readonly lines: Record<McCategory, McBeat[]>;

  private now = 0;
  /** null until the game announces a phase or any racing happens. */
  private phase: GamePhase | null = null;
  private raceStarted = false;

  private queue: Cue[] = [];
  private playing: Playing | null = null;
  private nextId = 1;
  private silentSince = -Infinity;
  private idleAt = TITLE_FIRST_IDLE;
  private readyAt = new Map<string, number>();
  private bags = new Map<McCategory, McBeat[]>();
  private lastBeat = new Map<McCategory, McBeat>();

  private drifting = false;
  private driftTime = 0;
  private driftEndedAt = -Infinity;

  private listeners: ((caption: McCaption | null) => void)[] = [];

  constructor(bus: EventBus, options: CommentaryOptions = {}) {
    this.random = options.random ?? Math.random;
    this.laps = options.laps ?? 3;
    this.lines = options.lines ?? LINES;

    bus.on('phase', ({ phase }) => this.onPhase(phase));
    bus.on('countdown', ({ n }) => {
      if (n === 3) this.cueRace('countdown');
    });
    bus.on('raceStart', () => {
      this.raceStarted = true;
      this.cueRace('raceStart');
    });
    bus.on('checkpoint', () => this.cueRace('checkpoint'));
    bus.on('lap', ({ lap, best, final }) => {
      // The last lap is raceFinish's moment. The first is always a best, so it isn't news.
      if (final) return;
      const calledBest = best && lap > 1;
      if (calledBest) this.cueRace('bestLap');
      if (lap === this.laps - 1) this.cueRace('finalLap');
      else if (!calledBest) this.cueRace('lapComplete');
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
    bus.on('timeUp', () => this.cueEnding('timeUp'));
    bus.on('raceFinish', ({ record }) => this.cueEnding(record ? 'newRecord' : 'finish'));
  }

  /** The line being spoken, or null in silence. */
  get current(): McCaption | null {
    const p = this.playing;
    if (!p) return null;
    const line = p.beat[p.index];
    return {
      ...line,
      id: p.firstId + p.index,
      category: p.category,
      duration: lineDuration(line, p.index === p.beat.length - 1),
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

    if (!this.playing && this.onTitle() && this.now >= this.idleAt) this.cue('titleIdle');

    this.advance(dt);
    this.pump();
  }

  private onTitle(): boolean {
    return this.phase === null || this.phase === 'title';
  }

  private onPhase(phase: GamePhase): void {
    const previous = this.phase;
    this.phase = phase;
    if (phase === 'title') {
      this.resetRace();
      this.idleAt = this.now + TITLE_FIRST_IDLE;
    } else if (phase === 'countdown') {
      // Unpausing mid-countdown is not a new race; restarting from the pause menu is.
      if (previous !== 'paused' || this.raceStarted) this.resetRace();
    } else if (phase === 'results') {
      this.drifting = false;
      this.queue = this.queue.filter((c) => RULES[c.category].priority >= RULES.finish.priority);
    }
  }

  private resetRace(): void {
    this.raceStarted = false;
    this.queue = [];
    this.readyAt.clear();
    this.drifting = false;
    this.driftEndedAt = -Infinity;
    this.silentSince = -Infinity;
    if (this.playing) {
      this.playing = null;
      this.announce();
    }
  }

  private cueRace(category: McCategory): void {
    if (this.phase === 'title' || this.phase === 'results') return;
    this.phase ??= 'racing';
    this.cue(category);
  }

  /** Endings may arrive on either side of the switch to the results phase. */
  private cueEnding(category: McCategory): void {
    if (this.phase === 'title') return;
    this.phase ??= 'racing';
    this.queue = [];
    this.drifting = false;
    this.cue(category);
  }

  private cue(category: McCategory): void {
    const rule = RULES[category];
    if (this.now < (this.readyAt.get(rule.group ?? category) ?? -Infinity)) return;
    if (this.queue.some((c) => c.category === category)) return;
    if (rule.supersedes) this.dropQueued(rule.supersedes);
    this.queue.push({ category, expires: this.now + rule.ttl });
    this.pump();
  }

  private dropQueued(categories: McCategory[]): void {
    this.queue = this.queue.filter((c) => !categories.includes(c.category));
  }

  /** Gives the floor to the best queued cue, if it is allowed to take it. */
  private pump(): void {
    this.queue = this.queue.filter((c) => c.expires >= this.now);
    let next: Cue | null = null;
    for (const c of this.queue) {
      if (this.mayTakeFloor(c.category) && (!next || RULES[c.category].priority > RULES[next.category].priority)) next = c;
    }
    if (next) this.play(next.category);
  }

  private mayTakeFloor(category: McCategory): boolean {
    const rule = RULES[category];
    if (!this.playing) return !rule.chatter || this.now - this.silentSince >= CHATTER_GAP;
    const playing = this.playing.category;
    if (rule.supersedes?.includes(playing)) return true;
    return rule.priority > RULES[playing].priority && (rule.priority >= INTERRUPT_PRIORITY || playing === 'titleIdle');
  }

  private play(category: McCategory): void {
    const rule = RULES[category];
    this.dropQueued([category]);
    this.readyAt.set(rule.group ?? category, this.now + rule.cooldown);
    const beat = this.draw(category);
    this.playing = { category, beat, index: 0, t: 0, firstId: this.nextId };
    this.nextId += beat.length;
    this.announce();
  }

  private advance(dt: number): void {
    const p = this.playing;
    if (!p) return;
    p.t += dt;
    const last = p.index === p.beat.length - 1;
    if (p.t < lineDuration(p.beat[p.index], last)) return;
    if (last) {
      this.playing = null;
      this.silentSince = this.now;
      this.idleAt = this.now + TITLE_IDLE_GAP;
    } else {
      p.index++;
      p.t = 0;
    }
    this.announce();
  }

  /** Shuffle bag: every beat in a category plays once before any repeats, and never twice running. */
  private draw(category: McCategory): McBeat {
    let bag = this.bags.get(category);
    if (!bag?.length) {
      bag = [...this.lines[category]];
      this.bags.set(category, bag);
    }
    const last = this.lastBeat.get(category);
    const choices = bag.length > 1 ? bag.filter((b) => b !== last) : bag;
    const beat = choices[Math.floor(this.random() * choices.length)];
    bag.splice(bag.indexOf(beat), 1);
    this.lastBeat.set(category, beat);
    return beat;
  }

  private announce(): void {
    const caption = this.current;
    for (const l of this.listeners) l(caption);
  }
}
