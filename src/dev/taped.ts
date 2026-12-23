import type { CarInput } from '../car/types';
import { EventBus, type GameEvents } from '../core/events';
import { Game, type GameOptions } from '../core/game';
import { GhostDesk } from '../core/ghosts';
import { STEP } from '../core/loop';
import type { Transmission } from '../core/options';
import type { StaffGhosts } from '../race/ghost/staff';
import { tidy } from '../race/ghost/tidy';
import type { KeyValueStore } from '../race/records';
import { ROSTER } from '../race/roster';
import type { VariantId } from '../track/types';
import { venueTrack } from '../track/tracks';
import { Bot, type BotProfile } from './bot';
import { BotKeyboard, packKeys } from './bot-keys';

export const memoryStore = (): KeyValueStore & { kept: Map<string, string> } => {
  const kept = new Map<string, string>();
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) };
};

export interface TapedOptions {
  venue?: string;
  variant?: VariantId;
  driver?: string;
  mode?: 'free' | 'timeAttack';
  tricks?: boolean;
  transmission?: Transmission;
  store?: KeyValueStore;
  staff?: Readonly<Record<string, StaffGhosts>>;
  game?: Partial<GameOptions>;
}

/** The game with everything there is to do with ghosts attached, on the venue screen, for a bot to race. */
export function tapedGame({ venue = 'neon-boardwalk', variant = 'standard', driver = 'glim', mode = 'free', tricks = false, transmission = 'automatic', store = memoryStore(), staff = {}, game: more }: TapedOptions = {}) {
  const bus = new EventBus();
  const track = venueTrack(venue, variant);
  const game = new Game({ roster: ROSTER, bus, store, track: track.def.id, pick: driver, transmission, unlocks: [], ...more });
  const desk = new GhostDesk(bus, store, ROSTER, game.venues, staff);
  game.attachGhosts(desk);
  /** Long enough for the results to take a press. */
  const rest = () => {
    for (let i = 0; i < 70; i++) game.update(STEP, { throttle: 0, brake: 0, steer: 0, showtime: false });
  };
  /** What the bot held down on every step of the last race, as in `PlaytestReport.keys`. */
  const keys: number[] = [];
  game.openSelect(mode);
  game.openVenue();
  if (tricks !== game.tricksOn) game.toggleTricks();

  /** From the grid to the results, or to `until` steps. `hands` has the last word on what goes to the car. */
  const race = (profile: BotProfile, { hands = (input: CarInput, _step: number) => input, until = Infinity, helped = false } = {}) => {
    const keyboard = new BotKeyboard();
    const { input } = keyboard;
    keys.length = 0;
    const bot = new Bot(game.track, game.player.spec, profile, game.driver.id);
    if (game.phase === 'results') {
      rest();
      game.retry();
    } else game.start();
    while (game.phase === 'countdown') game.update(STEP, input.read(STEP).car);
    for (let i = 0; game.phase === 'racing' && i < until; i++) {
      const held = bot.update(game.car, STEP, tricks ? game : undefined);
      keys.push(packKeys(held));
      keyboard.press(held);
      game.update(STEP, tidy(hands(input.read(STEP).car, i), game.player.input.steer), helped);
    }
    return game.lastResult!;
  };
  const heard = <K extends keyof GameEvents>(type: K) => {
    const list: GameEvents[K][] = [];
    bus.on(type, (e) => list.push(e));
    return list;
  };
  return { game, bus, desk, store, track, race, heard, rest, keys };
}
