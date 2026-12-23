import { type Action, DEFAULT_BINDINGS } from '../core/bindings';
import { EventBus, type GameEvents } from '../core/events';
import { Game } from '../core/game';
import { Input } from '../core/input';
import { STEP } from '../core/loop';
import type { Transmission } from '../core/transmission';
import type { DriverDef } from '../race/roster';
import type { Track } from '../track/types';
import { Bot, type BotKeys, type BotProfile } from './bot';
import { FieldWatch } from './field-watch';

export interface GateReport {
  lap: number;
  /** Checkpoint index; `checkpoints.length` is the start line. */
  index: number;
  /** Seconds left on the clock on arrival, before the bonus. */
  spare: number;
}

export interface WallHit {
  s: number;
  /** Into the wall, m/s. */
  speed: number;
  /** 1 = right-hand wall. */
  side: number;
  drifting: boolean;
}

export interface PlaytestReport {
  profile: string;
  outcome: 'finish' | 'timeUp';
  /** Final place; 1 in a solo race. */
  position: number;
  total: number;
  /** Where on the lap the clock ran out, as a fraction of the race; 1 when finished. */
  distance: number;
  laps: number[];
  gates: GateReport[];
  walls: WallHit[];
  /** Seconds spent leaning on a wall. */
  scraping: number;
  drifts: { s: number; duration: number; angle: number; speedIn: number; speedOut: number }[];
  showtimes: number;
  /** Ground speed at each track sample, from the last time past it. */
  trace: number[];
  /** Race time on reaching each track sample on lap 2, the first flying lap. */
  reached: number[];
  events: { t: number; type: keyof GameEvents; payload: unknown }[];
  /** One entry per step from GO, for replaying the race in a browser. Bits: left, right, throttle, brake, showtime, shift up, shift down. */
  keys: number[];
  /** Every car's race, run on behind the results until the last rival is home; null in a solo race. */
  field: Pick<FieldWatch, 'racers' | 'contacts' | 'leadChanges'> | null;
}

const KEYS = ['left', 'right', 'throttle', 'brake', 'showtime', 'shiftUp', 'shiftDown'] as const satisfies readonly (keyof BotKeys & Action)[];
export const packKeys = (keys: Readonly<BotKeys>): number => KEYS.reduce((bits, k, i) => bits | (keys[k] ? 1 << i : 0), 0);

/** Seconds of racing after which a bot that is stuck gives up. */
const GIVE_UP = 600;

/**
 * One whole race through the real `Game` and `Input`, with the bot as `driver` pressing keys. A profile that never drifts gets a
 * car that cannot: otherwise braking into a corner would start one anyway. Solo unless given `rivals`, whom the bot
 * does not look out for.
 */
export function playtest(track: Track, driver: DriverDef, profile: BotProfile, rivals: readonly DriverDef[] = [], transmission: Transmission = 'automatic'): PlaytestReport {
  const spec = profile.driftChance > 0 ? driver.spec : { ...driver.spec, driftMinSpeed: Infinity };
  const bus = new EventBus();
  const target = new EventTarget();
  const input = new Input({ target, pads: () => [] });
  const game = new Game({ track: track.def.id, roster: [{ ...driver, spec }, ...rivals], pick: driver.id, transmission, bus });
  const bot = new Bot(track, spec, profile);

  const events: PlaytestReport['events'] = [];
  const report: PlaytestReport = {
    profile: profile.name,
    outcome: 'timeUp',
    position: 1,
    total: 0,
    distance: 0,
    laps: [],
    gates: [],
    walls: [],
    scraping: 0,
    drifts: [],
    showtimes: 0,
    trace: [],
    reached: [],
    events,
    keys: [],
    field: null,
  };

  const types = [
    'phase', 'countdown', 'raceStart', 'lap', 'checkpoint', 'driftStart', 'driftEnd', 'wallHit', 'glamFull',
    'showtimeStart', 'showtimeEnd', 'lowTime', 'timeUp', 'raceFinish',
    'position', 'contact', 'racerFinish',
  ] as const satisfies readonly (keyof GameEvents)[];
  for (const type of types) bus.on(type, (payload) => events.push({ t: game.race.elapsed, type, payload }));

  const ground = () => Math.hypot(game.car.vx, game.car.vz);
  let drift: PlaytestReport['drifts'][number] | null = null;
  bus.on('driftStart', () => (drift = { s: game.car.s, duration: 0, angle: 0, speedIn: ground(), speedOut: 0 }));
  bus.on('driftEnd', ({ duration }) => {
    if (drift) report.drifts.push({ ...drift, duration, speedOut: ground() });
    drift = null;
  });
  // A hit ends the drift before it is announced, so this is from the step before.
  let sliding = false;
  bus.on('wallHit', ({ speed }) => report.walls.push({ s: game.car.s, speed, side: Math.sign(game.car.lateral), drifting: sliding }));
  bus.on('showtimeStart', () => report.showtimes++);
  bus.on('checkpoint', ({ index, bonus }) => {
    const { lap, clock } = game.race;
    const line = index === track.def.checkpoints.length;
    report.gates.push({ lap: line ? lap - 1 : lap, index, spare: clock - bonus });
  });
  bus.on('raceFinish', () => report.gates.push({ lap: game.race.lap, index: track.def.checkpoints.length, spare: game.race.clock }));

  const held = new Set<string>();
  const hold = (action: (typeof KEYS)[number], on: boolean) => {
    const code = DEFAULT_BINDINGS[action].keys[0];
    if (held.has(code) === on) return;
    if (on) held.add(code);
    else held.delete(code);
    target.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code, repeat: false }));
  };

  game.start();
  while (game.phase === 'countdown') game.update(STEP, input.read(STEP).car);
  const watch = rivals.length > 0 ? new FieldWatch(game, bus) : null;
  while (game.phase === 'racing' && game.race.elapsed < GIVE_UP) {
    const keys = bot.update(game.car, STEP);
    report.keys.push(packKeys(keys));
    for (const k of KEYS) hold(k, keys[k]);
    game.update(STEP, input.read(STEP).car);
    watch?.step();

    const { car } = game;
    sliding = car.drifting;
    if (drift) (drift as { angle: number }).angle = Math.max((drift as { angle: number }).angle, Math.abs(car.driftAngle));
    const room = track.sampleAt(car.s).width / 2 - spec.halfWidth - Math.abs(car.lateral);
    if (room < 0.05) report.scraping += STEP;
    const at = Math.floor(car.s / track.sampleSpacing);
    report.trace[at] = ground();
    if (game.race.lap === 2) report.reached[at] ??= game.race.elapsed;
  }

  const { lastResult: result } = game;
  report.outcome = result?.outcome ?? 'timeUp';
  report.position = game.player.position;
  report.total = game.race.elapsed;
  report.laps = [...game.race.lapTimes];
  report.distance = Math.min(1, game.car.progress / (track.length * track.def.laps));
  if (watch) {
    for (let t = 0; watch.waiting && t < GIVE_UP; t += STEP) {
      game.update(STEP, input.read(STEP).car);
      watch.step();
    }
    report.field = { racers: watch.racers, contacts: watch.contacts, leadChanges: watch.leadChanges };
  }
  return report;
}
