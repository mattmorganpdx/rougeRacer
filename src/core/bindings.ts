/** For the car. Read continuously, but for the gear changes and the dirty trick, which fire once per press. */
export type DriveAction = 'left' | 'right' | 'throttle' | 'brake' | 'showtime' | 'shiftUp' | 'shiftDown' | 'trick';
/** Fire once per press. All but `camera`, `pause` and `mute` are for the menus only. */
export type MenuAction = 'confirm' | 'pause' | 'back' | 'retry' | 'up' | 'down' | 'transmission' | 'next' | 'options' | 'camera' | 'mute';
export type Action = DriveAction | MenuAction;
/** What `InputFrame.pressed` reports: the menu actions, and steering for moving a highlight. */
export type PressAction = MenuAction | 'left' | 'right';

/** Half of a stick axis, in one direction. */
export interface PadAxis {
  axis: number;
  direction: 1 | -1;
}

export interface PadButton {
  button: number;
}

export type PadControl = PadAxis | PadButton;

/** Plain data, saved as JSON with the options. */
export interface Binding {
  /** `KeyboardEvent.code` values. */
  keys: readonly string[];
  pad: readonly PadControl[];
}

export type Bindings = Readonly<Record<Action, Binding>>;
/** The two halves of a `Binding`. */
export type BindingDevice = keyof Binding;
export type Control = string | PadControl;

/** Indices from the Gamepad API's "standard" mapping. */
export const PAD = {
  A: { button: 0 },
  B: { button: 1 },
  X: { button: 2 },
  Y: { button: 3 },
  LB: { button: 4 },
  RB: { button: 5 },
  LT: { button: 6 },
  RT: { button: 7 },
  VIEW: { button: 8 },
  START: { button: 9 },
  L3: { button: 10 },
  R3: { button: 11 },
  DPAD_UP: { button: 12 },
  DPAD_DOWN: { button: 13 },
  DPAD_LEFT: { button: 14 },
  DPAD_RIGHT: { button: 15 },
  STICK_LEFT: { axis: 0, direction: -1 },
  STICK_RIGHT: { axis: 0, direction: 1 },
  STICK_UP: { axis: 1, direction: -1 },
  STICK_DOWN: { axis: 1, direction: 1 },
} as const satisfies Record<string, PadControl>;

/** GDD §3.4. */
export const DEFAULT_BINDINGS: Bindings = {
  left: { keys: ['ArrowLeft', 'KeyA'], pad: [PAD.STICK_LEFT, PAD.DPAD_LEFT] },
  right: { keys: ['ArrowRight', 'KeyD'], pad: [PAD.STICK_RIGHT, PAD.DPAD_RIGHT] },
  throttle: { keys: ['ArrowUp', 'KeyW'], pad: [PAD.RT, PAD.A] },
  brake: { keys: ['ArrowDown', 'KeyS'], pad: [PAD.LT, PAD.X] },
  showtime: { keys: ['Space'], pad: [PAD.B] },
  // Not Shift and Ctrl: Ctrl+W closes the tab, and tapping Shift brings up Sticky Keys.
  shiftUp: { keys: ['KeyE'], pad: [PAD.RB] },
  shiftDown: { keys: ['KeyQ'], pad: [PAD.LB] },
  // Shares Y with Retry and the gearbox, which do nothing in a race.
  trick: { keys: ['KeyF'], pad: [PAD.Y] },
  confirm: { keys: ['Enter', 'Space'], pad: [PAD.A] },
  pause: { keys: ['Escape', 'KeyP'], pad: [PAD.START] },
  // Not B: that is Showtime, and a late boost would throw away the results screen.
  back: { keys: ['Backspace'], pad: [PAD.VIEW] },
  retry: { keys: ['KeyR'], pad: [PAD.Y] },
  // On the keys of the pedals, which do nothing in a menu. Not so on the pad, where A would be both Confirm and Up.
  up: { keys: ['ArrowUp', 'KeyW'], pad: [PAD.STICK_UP, PAD.DPAD_UP] },
  down: { keys: ['ArrowDown', 'KeyS'], pad: [PAD.STICK_DOWN, PAD.DPAD_DOWN] },
  // Shares Y with Retry, which does nothing on the select screen.
  transmission: { keys: ['KeyT'], pad: [PAD.Y] },
  next: { keys: ['KeyN'], pad: [PAD.X] },
  // On the menus of the title and the pause screen as well, which is how a pad gets there.
  options: { keys: ['KeyO'], pad: [] },
  camera: { keys: ['KeyC'], pad: [PAD.R3] },
  mute: { keys: ['KeyM'], pad: [] },
};
export const ACTIONS = Object.keys(DEFAULT_BINDINGS) as Action[];

/** Where a control can be pressed: in a race, on the way to one, or on the screens that come after it or in between. */
type Place = 'race' | 'before' | 'after';
/** Two actions can share a control if they have no place in common. */
const PLACES: Readonly<Record<Action, readonly Place[]>> = {
  left: ['race', 'before', 'after'],
  right: ['race', 'before', 'after'],
  throttle: ['race'],
  brake: ['race'],
  showtime: ['race'],
  shiftUp: ['race'],
  shiftDown: ['race'],
  trick: ['race'],
  // After a race it is for watching it again.
  camera: ['race', 'after'],
  pause: ['race', 'after'],
  mute: ['race', 'before', 'after'],
  confirm: ['before', 'after'],
  back: ['before', 'after'],
  up: ['before', 'after'],
  down: ['before', 'after'],
  next: ['before', 'after'],
  options: ['before', 'after'],
  transmission: ['before'],
  retry: ['after'],
};
const meet = (a: Action, b: Action) => a !== b && PLACES[a].some((place) => PLACES[b].includes(place));

export const sameControl = (a: Control, b: Control): boolean =>
  typeof a === 'string' || typeof b === 'string' ? a === b : 'button' in a ? 'button' in b && a.button === b.button : 'axis' in b && a.axis === b.axis && a.direction === b.direction;

const holds = (binding: Binding, device: BindingDevice, control: Control) => binding[device].some((c) => sameControl(c, control));

/** Those that would go off together with `action` if it were on this control. */
export const clashes = (bindings: Bindings, action: Action, device: BindingDevice, control: Control): Action[] =>
  ACTIONS.filter((other) => meet(action, other) && holds(bindings[other], device, control));

export interface Rebound {
  bindings: Bindings;
  /** Who had the control before, and has the one it replaces instead, or one fewer. */
  moved: Action[];
}

/**
 * Puts a control on an action, in place of its `slot`th one if it has that many. Whoever had it there gets the old one in exchange, so
 * that no two ever clash. Null if that would leave somebody with none at all: who that is, `clashes` says.
 */
export function rebind(bindings: Bindings, action: Action, device: BindingDevice, slot: number, control: Control): Rebound | null {
  const mine: Control[] = [...bindings[action][device]];
  const old: Control | undefined = mine[slot];
  const twin = mine.findIndex((c) => sameControl(c, control));
  // Already on it: the two change places.
  if (twin >= 0 && old !== undefined) mine[twin] = old;
  if (twin < 0 || old !== undefined) mine[Math.min(slot, mine.length)] = control;
  const next: Record<Action, Binding> = { ...bindings, [action]: { ...bindings[action], [device]: mine } };
  const moved = twin >= 0 ? [] : clashes(bindings, action, device, control);
  for (const other of moved) {
    const free = old !== undefined && !holds(next[other], device, old) && clashes(next, other, device, old).length === 0;
    const theirs = (next[other][device] as readonly Control[]).flatMap((c) => (!sameControl(c, control) ? [c] : free ? [old] : []));
    if (theirs.length === 0) return null;
    next[other] = { ...next[other], [device]: theirs };
  }
  return { bindings: next, moved };
}

const isKeys = (v: unknown): v is string[] => Array.isArray(v) && v.every((k) => typeof k === 'string');
const isPad = (v: unknown): v is PadControl[] =>
  Array.isArray(v) && v.every((c) => Number.isInteger(c?.button) || (Number.isInteger(c?.axis) && (c.direction === 1 || c.direction === -1)));

/** The usual ones, but for those in `saved` that make sense. */
export function bindingsFrom(saved: object = {}): Bindings {
  const read = (action: Action): Binding => {
    const { keys, pad } = Object((saved as Partial<Record<Action, unknown>>)[action]);
    const usual = DEFAULT_BINDINGS[action];
    return { keys: isKeys(keys) ? keys : usual.keys, pad: isPad(pad) ? pad : usual.pad };
  };
  return Object.fromEntries(ACTIONS.map((action) => [action, read(action)])) as Record<Action, Binding>;
}

/** Whether this is how the action comes. */
export const isUsual = (action: Action, binding: Binding): boolean => {
  const usual = DEFAULT_BINDINGS[action];
  return (['keys', 'pad'] as const).every((d) => binding[d].length === usual[d].length && (binding[d] as readonly Control[]).every((c, i) => sameControl(c, usual[d][i])));
};
