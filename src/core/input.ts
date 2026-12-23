import type { CarInput } from '../car/types';
import { type Action, type Bindings, DEFAULT_BINDINGS, type PadAxis, type PadButton, type PressAction } from './bindings';
import { rampSteer, stickCurve, triggerCurve } from './input-curves';

/** The part of the browser's `Gamepad` that is read. */
export type Pad = Pick<Gamepad, 'mapping' | 'axes'> & { readonly buttons: readonly Pick<GamepadButton, 'pressed' | 'value'>[] };

export interface InputFrame {
  /** For the physics: held controls, and a gear change or a trick on the step it is pressed. */
  car: CarInput;
  /** Pressed since the previous read, or before it if the same key was pressed twice. Directions fire once per push however long they are held, and drive the car as well. */
  pressed: Readonly<Record<PressAction, boolean>>;
}

export type InputDevice = 'keyboard' | 'pad';

export interface InputOptions {
  /** Source of `keydown`, `keyup` and `blur`. */
  target?: EventTarget;
  /** Polled on every read, so pads can come and go at any time. */
  pads?: () => readonly (Pad | null)[];
  bindings?: Bindings;
}

/** Browsers without the API lack the method; an embedding page that forbids gamepads makes it throw. */
function browserPads(): readonly (Pad | null)[] {
  try {
    return navigator.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}

/** Stick deflection that counts as a press, and the less it has to fall to before it can be another. */
const STICK_PRESS = 0.5;
const STICK_RELEASE = 0.25;

const ACTIONS = Object.keys(DEFAULT_BINDINGS) as Action[];

const isButton = (control: PadAxis | PadButton): control is PadButton => 'button' in control;

/** How much of the stick's other axis this one has to match to stay pressed, so that a diagonal does not flicker. */
const STICK_LEAD = 0.6;

/** Each stick pointing only the way it is mostly pushed, or one push on a menu could go both across and along. */
function squareUp(pad: Pad, held: boolean): Pad {
  const axes = pad.axes.map((value, axis) => {
    const other = Math.abs(pad.axes[axis ^ 1] ?? 0) * (held ? STICK_LEAD : 1);
    // On an exact diagonal, across.
    return Math.abs(value) > other || (axis % 2 === 0 && Math.abs(value) === other) ? value : 0;
  });
  return { mapping: pad.mapping, buttons: pad.buttons, axes };
}

/** Keyboard and every connected pad, merged: the strongest input for each action wins. */
export class Input {
  private down = new Set<string>();
  /** Presses still to be reported, by key: two that land in one slow frame are two presses. */
  private newKeys = new Map<string, number>();
  private padHeld = new Set<Action>();
  private digitalSteer = 0;
  private lastDevice: InputDevice = 'keyboard';
  private pollPads: () => readonly (Pad | null)[];
  private bindings: Bindings;

  constructor({ target = window, pads = browserPads, bindings = DEFAULT_BINDINGS }: InputOptions = {}) {
    this.pollPads = pads;
    this.bindings = bindings;
    target.addEventListener('keydown', (event) => {
      const e = event as KeyboardEvent;
      if (!e.repeat) this.newKeys.set(e.code, (this.newKeys.get(e.code) ?? 0) + 1);
      this.lastDevice = 'keyboard';
      this.down.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.down.delete((e as KeyboardEvent).code));
    target.addEventListener('blur', () => {
      this.down.clear();
      this.newKeys.clear();
    });
  }

  /** What the player last touched, for labelling prompts. */
  get device(): InputDevice {
    return this.lastDevice;
  }

  /** Call exactly once per fixed step, in every phase: it advances the steering ramp and consumes presses. */
  read(dt: number): InputFrame {
    // Only the standard mapping says which button is which.
    const pads = this.pollPads().filter((pad): pad is Pad => pad?.mapping === 'standard');
    if (ACTIONS.some((action) => this.padDown(pads, action))) this.lastDevice = 'pad';
    const frame = {
      car: {
        steer: this.steer(pads, dt),
        throttle: Math.max(this.key('throttle'), this.button(pads, 'throttle'), this.axis(pads, 'throttle')),
        brake: Math.max(this.key('brake'), this.button(pads, 'brake'), this.axis(pads, 'brake')),
        showtime: this.key('showtime') > 0 || this.padDown(pads, 'showtime'),
        shift: this.shift(pads),
        trick: this.press(pads, 'trick'),
      },
      pressed: {
        confirm: this.press(pads, 'confirm'),
        pause: this.press(pads, 'pause'),
        back: this.press(pads, 'back'),
        retry: this.press(pads, 'retry'),
        left: this.press(pads, 'left'),
        right: this.press(pads, 'right'),
        up: this.press(pads, 'up'),
        down: this.press(pads, 'down'),
        transmission: this.press(pads, 'transmission'),
        next: this.press(pads, 'next'),
      },
    };
    for (const [code, count] of this.newKeys) {
      if (count > 1) this.newKeys.set(code, count - 1);
      else this.newKeys.delete(code);
    }
    return frame;
  }

  private steer(pads: Pad[], dt: number): number {
    const digital = (action: Action) => Math.max(this.key(action), this.button(pads, action));
    this.digitalSteer = rampSteer(this.digitalSteer, digital('right') - digital('left'), dt);
    const analog = this.axis(pads, 'right') - this.axis(pads, 'left');
    return Math.abs(analog) > Math.abs(this.digitalSteer) ? analog : this.digitalSteer;
  }

  private shift(pads: Pad[]): -1 | 0 | 1 {
    const up = this.press(pads, 'shiftUp');
    const down = this.press(pads, 'shiftDown');
    if (up === down) return 0;
    return up ? 1 : -1;
  }

  private key(action: Action): number {
    return this.bindings[action].keys.some((code) => this.down.has(code)) ? 1 : 0;
  }

  private button(pads: Pad[], action: Action): number {
    const values = pads.flatMap((pad) => this.bindings[action].pad.filter(isButton).map((c) => pad.buttons[c.button]?.value ?? 0));
    return triggerCurve(Math.max(0, ...values));
  }

  private axis(pads: Pad[], action: Action): number {
    const values = pads.flatMap((pad) =>
      this.bindings[action].pad.flatMap((c) => (isButton(c) ? [] : [(pad.axes[c.axis] ?? 0) * c.direction])),
    );
    return stickCurve(Math.max(0, ...values));
  }

  private padDown(pads: Pad[], action: Action, threshold = STICK_PRESS): boolean {
    const deflected = this.axis(pads, action) > threshold;
    return deflected || pads.some((pad) => this.bindings[action].pad.some((c) => isButton(c) && pad.buttons[c.button]?.pressed));
  }

  private press(pads: Pad[], action: Action): boolean {
    const was = this.padHeld.has(action);
    const held = this.padDown(pads.map((pad) => squareUp(pad, was)), action, was ? STICK_RELEASE : STICK_PRESS);
    const padPress = held && !was;
    if (held) this.padHeld.add(action);
    else this.padHeld.delete(action);
    return padPress || this.bindings[action].keys.some((code) => this.newKeys.has(code));
  }
}
