import { speakingTime } from '../audio/voices/plan';
import { EventBus, type GameEvents } from '../core/events';
import { Game } from '../core/game';
import { STEP } from '../core/loop';
import { loadLines } from '../mc/lines';
import { seeded } from '../mc/seeded';
import { type SpokenLine, type TimedEvent, transcribe } from '../mc/transcript';
import { findDriver, rivalsOf } from '../race/roster';
import type { CommentaryOption } from '../core/options';
import type { Fate } from '../mc/commentary';
import type { VariantId } from '../track/types';
import { trackId } from '../track/variants';
import { Bot, PROFILES } from './bot';
import { BotKeyboard } from './bot-keys';
import { reseeded } from './field-watch';

await loadLines();

/** One race to listen to, as plain data, so that it can be sent to a worker. */
export interface CommentaryJob {
  venue: string;
  variant: VariantId;
  driver: string;
  profile: keyof typeof PROFILES;
  /** Of the race: the rivals' luck and the bot's. */
  seed: number;
  /** Whether there are dirty tricks, as Free Race has them. */
  tricks: boolean;
  /** Whether the MCs are heard, as opposed to only read. */
  voices: boolean;
  detail: CommentaryOption;
  /** How many times to have the same race called, with other luck in what is said. */
  calls: number;
}

/** What the MCs made of the time from GO to the flag, or to the end of the clock. */
export interface CommentaryRun {
  /** Seconds of racing. */
  race: number;
  /** Seconds of those in which somebody was talking, or a caption was up if nobody is heard. */
  talk: number;
  /** The longest stretch of it without a second's pause. */
  stretch: number;
  remarks: number;
  /** Remarks that were answered. */
  replies: number;
  /** Lines SYNTHIA has of those, and lines in all. */
  hers: number;
  lines: number;
  /** By category, what became of all there was to say. */
  fates: Record<string, Partial<Record<Fate, number>>>;
  /** By category, how many seconds late each remark came. */
  late: Record<string, number[]>;
}

/** Less of a pause than this, in seconds, is none. */
const PAUSE = 1;

const TYPES = [
  'phase', 'gridReset', 'countdown', 'raceStart', 'lap', 'checkpoint', 'driftStart', 'driftEnd', 'wallHit', 'glamFull', 'showtimeStart',
  'showtimeEnd', 'lowTime', 'timeUp', 'raceFinish', 'position', 'contact', 'racerFinish', 'trick', 'trickResult',
] as const satisfies readonly (keyof GameEvents)[];

/** Everything announced in one race of a bot against the usual field, by seconds from GO. */
export function record({ venue, variant, driver, profile, seed, tricks }: CommentaryJob): TimedEvent[] {
  const me = findDriver(driver)!;
  const spec = PROFILES[profile].driftChance > 0 ? me.spec : { ...me.spec, driftMinSpeed: Infinity };
  const bus = new EventBus();
  const events: TimedEvent[] = [];
  let step = -3 / STEP;
  for (const type of TYPES) bus.on(type, (payload) => events.push({ t: step * STEP, type, payload } as TimedEvent));
  const saved: Record<string, string> = tricks ? { 'rouge-racer:tricks': 'on' } : {};
  const store = { getItem: (key: string) => saved[key] ?? null, setItem: () => {} };
  const game = new Game({ track: trackId(venue, variant), roster: [{ ...me, spec }, ...reseeded(rivalsOf(driver), seed)], pick: driver, bus, unlocks: [], store });
  if (tricks !== game.tricksOn) throw new Error('No tricks');
  events.push({ t: step * STEP, type: 'gridReset', payload: { player: driver, rivals: game.racers.slice(1).map((r) => r.id) } });
  const keyboard = new BotKeyboard();
  const bot = new Bot(game.track, spec, { ...PROFILES[profile], seed: seed + 1 }, driver);
  game.start();
  for (; game.phase === 'countdown' || game.phase === 'racing'; step++) {
    if (step * STEP > 600) throw new Error(`Still racing at ${venue} as ${driver}`);
    if (game.phase === 'racing') keyboard.press(bot.update(game.car, STEP, game));
    game.update(STEP, keyboard.input.read(STEP).car);
  }
  return events;
}

/** The lines of each remark together: an exchange is one. */
const remarksOf = (spoken: readonly SpokenLine[]) =>
  spoken.reduce<SpokenLine[][]>((all, line) => {
    const last = all.at(-1)?.at(-1);
    if (last && last.slot === line.slot && line.id === last.id + 1 && line.t - last.t < last.duration + 2 * STEP && last.who !== line.who) all.at(-1)!.push(line);
    else all.push([line]);
    return all;
  }, []);

export function listen(events: readonly TimedEvent[], job: CommentaryJob, seed: number): CommentaryRun {
  const flag = events.find((e) => e.type === 'raceFinish' || e.type === 'timeUp')!.t;
  const run: CommentaryRun = { race: flag, talk: 0, stretch: 0, remarks: 0, replies: 0, hers: 0, lines: 0, fates: {}, late: {} };
  let ended = false;
  const log = (category: string, fate: Fate, after: number) => {
    // The ending is not up to the setting.
    if (ended ||= category === 'finish' || category === 'timeUp') return;
    const fates = (run.fates[category] ??= {});
    fates[fate] = (fates[fate] ?? 0) + 1;
    if (fate === 'said') (run.late[category] ??= []).push(after);
  };
  const spoken = transcribe(events, { random: seeded(seed), total: 9, venue: job.venue, variant: job.variant, speaking: job.voices ? speakingTime : undefined, detail: () => job.detail, log });
  let since = -Infinity;
  let until = -Infinity;
  spoken.forEach((line, i) => {
    const from = Math.max(0, line.t);
    const to = Math.min(flag, line.t + line.duration, spoken[i + 1]?.t ?? Infinity);
    if (to <= from) return;
    run.talk += to - from;
    if (from - until >= PAUSE) since = from;
    until = to;
    run.stretch = Math.max(run.stretch, until - since);
  });
  for (const remark of remarksOf(spoken)) {
    const [{ t }] = remark;
    if (t < 0 || t >= flag) continue;
    run.remarks++;
    if (remark.length > 1) run.replies++;
    run.lines += remark.length;
    run.hers += remark.filter((line) => line.who === 'synthia').length;
  }
  return run;
}

export function runJob(job: CommentaryJob): CommentaryRun[] {
  const events = record(job);
  return Array.from({ length: job.calls }, (_, i) => listen(events, job, job.seed * 100 + i));
}
