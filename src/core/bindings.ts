/** For the car. Read continuously, but for the gear changes and the dirty trick, which fire once per press. */
export type DriveAction = 'left' | 'right' | 'throttle' | 'brake' | 'showtime' | 'shiftUp' | 'shiftDown' | 'trick';
/** Fire once per press. */
export type MenuAction = 'confirm' | 'pause' | 'back' | 'retry' | 'up' | 'down' | 'transmission' | 'next';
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

/** Plain data, so a rebind screen can edit a copy and save it as JSON. */
export interface Binding {
  /** `KeyboardEvent.code` values. */
  keys: readonly string[];
  pad: readonly PadControl[];
}

export type Bindings = Readonly<Record<Action, Binding>>;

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
};
