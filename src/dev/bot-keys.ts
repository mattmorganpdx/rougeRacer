import { type Action, DEFAULT_BINDINGS } from '../core/bindings';
import { Input } from '../core/input';
import type { BotKeys } from './bot';

export const KEYS = ['left', 'right', 'throttle', 'brake', 'showtime', 'shiftUp', 'shiftDown', 'trick'] as const satisfies readonly (keyof BotKeys & Action)[];
export const packKeys = (keys: Readonly<BotKeys>): number => KEYS.reduce((bits, k, i) => bits | (keys[k] ? 1 << i : 0), 0);

/** A keyboard for a bot, wired to the real `Input`. */
export class BotKeyboard {
  readonly input: Input;
  private target = new EventTarget();
  private held = new Set<string>();

  constructor() {
    this.input = new Input({ target: this.target, pads: () => [] });
  }

  /** Holds down these and lets go of the rest. */
  press(keys: Readonly<BotKeys>): void {
    for (const k of KEYS) this.hold(k, keys[k]);
  }

  release(): void {
    for (const k of KEYS) this.hold(k, false);
  }

  private hold(action: (typeof KEYS)[number], on: boolean): void {
    const code = DEFAULT_BINDINGS[action].keys[0];
    if (this.held.has(code) === on) return;
    if (on) this.held.add(code);
    else this.held.delete(code);
    this.target.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code, repeat: false }));
  }
}
