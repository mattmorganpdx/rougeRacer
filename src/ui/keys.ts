import type { Action, Bindings, PadControl } from '../core/bindings';

/** What is printed on a key, and what it is called when that is a sign: for those whose `KeyboardEvent.code` does not say. */
const KEYS: Readonly<Record<string, [label: string, spoken?: string]>> = {
  ArrowLeft: ['←', 'left arrow'],
  ArrowRight: ['→', 'right arrow'],
  ArrowUp: ['↑', 'up arrow'],
  ArrowDown: ['↓', 'down arrow'],
  Escape: ['ESC', 'escape'],
  Backspace: ['BKSP', 'backspace'],
  Delete: ['DEL', 'delete'],
  Insert: ['INS', 'insert'],
  PageUp: ['PG UP'],
  PageDown: ['PG DN'],
  CapsLock: ['CAPS'],
  ShiftLeft: ['L SHIFT'],
  ShiftRight: ['R SHIFT'],
  ControlLeft: ['L CTRL'],
  ControlRight: ['R CTRL'],
  AltLeft: ['L ALT'],
  AltRight: ['R ALT'],
  Minus: ['-', 'minus'],
  Equal: ['=', 'equals'],
  BracketLeft: ['[', 'left bracket'],
  BracketRight: [']', 'right bracket'],
  Backslash: ['\\', 'backslash'],
  IntlBackslash: ['\\', 'backslash'],
  Semicolon: [';', 'semicolon'],
  Quote: ["'", 'quote'],
  Backquote: ['`', 'backquote'],
  Comma: [',', 'comma'],
  Period: ['.', 'full stop'],
  Slash: ['/', 'slash'],
};
/** By index in the standard mapping. */
const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'START', 'L3', 'R3', '↑', '↓', '←', '→', 'HOME'];
const ARROWS: Readonly<Record<string, string>> = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };

/** What is on the keys of this keyboard, by code, from a browser that tells. */
let printed: ReadonlyMap<string, string> = new Map();

/** For tests, and `readLayout`. */
export const useLayout = (map: ReadonlyMap<string, string>): void => void (printed = map);

/** Asks the browser what is on the keys. Returns whether it said; only Chrome and its relatives do. */
export async function readLayout(): Promise<boolean> {
  try {
    const { keyboard } = navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } };
    const map = await keyboard?.getLayoutMap?.();
    if (map) useLayout(map);
    return map !== undefined;
  } catch {
    // Not in a frame, and not everywhere.
    return false;
  }
}

/** The letter or sign on a key, if that is another one than on an American keyboard. The digits are on theirs everywhere, with something else or without. */
function printedOn(code: string): string | undefined {
  const sign = printed.get(code)?.trim();
  if (!sign || code.startsWith('Digit') || sign === KEYS[code]?.[0]) return undefined;
  const capital = sign.toUpperCase();
  // The capital of ß is two letters.
  return capital.length === 1 ? capital : sign;
}

/** Without word from the browser as on a keyboard with American letters: then all there is to go by is where a key is. */
export const keyLabel = (code: string): string => printedOn(code) ?? KEYS[code]?.[0] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'NUM ').toUpperCase();

export function padLabel(control: PadControl): string {
  if ('button' in control) return BUTTONS[control.button] ?? `B${control.button}`;
  const arrow = control.axis % 2 ? (control.direction > 0 ? '↓' : '↑') : control.direction > 0 ? '→' : '←';
  return `${control.axis < 2 ? 'L' : 'R'}${arrow}`;
}

/** For somebody who hears it. */
export const spokenControl = (control: string | PadControl): string => {
  if (typeof control === 'string') return (printedOn(control) ? undefined : KEYS[control]?.[1]) ?? keyLabel(control).toLowerCase();
  if ('button' in control) return ARROWS[padLabel(control)] ? `d-pad ${ARROWS[padLabel(control)]}` : `${padLabel(control)} button`;
  return `${control.axis < 2 ? 'left' : 'right'} stick ${ARROWS[padLabel(control)[1]]}`;
};

/** What to print for these actions, one after the other, for each device. None for a device that cannot do all of them. */
export function capsFor(bindings: Bindings, actions: readonly Action[]): { keys: string[]; pad: string[] } {
  const keys = actions.flatMap((action) => bindings[action].keys.slice(0, 1));
  const pad = actions.flatMap((action) => bindings[action].pad.slice(0, 1));
  const [first] = pad;
  // Both ways along a stick are one thing to get hold of. Up and down are drawn, to tell them from across.
  const stick = pad.length === 2 && 'axis' in first && pad.every((c) => 'axis' in c && c.axis === first.axis);
  const labels = !stick ? pad.map(padLabel) : first.axis % 2 ? ['↑', '↓'] : [first.axis < 2 ? 'STICK' : 'R STICK'];
  return { keys: keys.length === actions.length ? keys.map(keyLabel) : [], pad: pad.length === actions.length ? labels : [] };
}
