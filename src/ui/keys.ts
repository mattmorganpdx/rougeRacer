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

/** As on a keyboard with American letters: the browser says where a key is, not what is on it. */
export const keyLabel = (code: string): string => KEYS[code]?.[0] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'NUM ').toUpperCase();

export function padLabel(control: PadControl): string {
  if ('button' in control) return BUTTONS[control.button] ?? `B${control.button}`;
  const arrow = control.axis % 2 ? (control.direction > 0 ? '↓' : '↑') : control.direction > 0 ? '→' : '←';
  return `${control.axis < 2 ? 'L' : 'R'}${arrow}`;
}

/** For somebody who hears it. */
export const spokenControl = (control: string | PadControl): string => {
  if (typeof control === 'string') return KEYS[control]?.[1] ?? keyLabel(control).toLowerCase();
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
