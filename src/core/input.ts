import type { CarInput } from '../car/types';
import { type Action, ACTIONS, type BindingDevice, type Bindings, type Control, DEFAULT_BINDINGS, type PadAxis, type PadButton, type PressAction, sameControl } from './bindings';
import { rampSteer, stickCurve, triggerCurve } from './input-curves';
import type { HeldTouch, TouchControls, TouchState } from './touch';

/** The part of the browser's `Gamepad` that is read. */
export type Pad = Pick<Gamepad, 'mapping' | 'axes'> & { readonly buttons: readonly Pick<GamepadButton, 'pressed' | 'value'>[] };

export interface InputFrame {
  /** For the physics: held controls, and a gear change or a trick on the step it is pressed. */
  car: CarInput;
  /** Pressed since the previous read, or before it if the same key was pressed twice. Directions fire once per push however long they are held, and drive the car as well. */
  pressed: Readonly<Record<PressAction, boolean>>;
}

export type InputDevice = 'keyboard' | 'pad' | 'touch';

export interface InputOptions {
  /** Source of `keydown`, `keyup`, `pointerdown` and `blur`. */
  target?: EventTarget;
  /** Polled on every read, so pads can come and go at any time. */
  pads?: () => readonly (Pad | null)[];
  /** Can be changed later: `Input.bindings`. */
  bindings?: Bindings;
  /** Whether the browser has a use of its own for this key press: a button that has the focus takes Enter, for example. The game then never hears of it. */
  reserved?: (event: KeyboardEvent) => boolean;
  /** What to go by until something is touched. */
  device?: InputDevice;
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

/** Every button that is down and half of an axis that is pushed, on any of the pads. */
function controlsDown(pads: readonly Pad[]): Control[] {
  return pads.flatMap(({ buttons, axes }) => [
    ...buttons.flatMap(({ pressed }, button): Control[] => (pressed ? [{ button }] : [])),
    ...axes.flatMap((value, axis): Control[] => (Math.abs(value) > STICK_PRESS ? [{ axis, direction: value > 0 ? 1 : -1 }] : [])),
  ]);
}

/** Keys that cannot be given anything to do: the browser or the system has something for them, or it is the way out of asking for one. */
const NOT_A_CHOICE = /^(Escape|Tab|F\d+|Meta.*|ContextMenu|Unidentified|)$/;

const NO_TOUCH: TouchState = { held: new Set(), tapped: new Set(), wheel: null };

/** Keyboard, every connected pad and the touch controls, merged: the strongest input for each action wins. */
export class Input {
  private down = new Set<string>();
  /** Presses still to be reported, by key: two that land in one slow frame are two presses. */
  private newKeys = new Map<string, number>();
  /** Down, but of no use until they come up. */
  private spent = new Set<string>();
  private padHeld = new Set<Action>();
  private digitalSteer = 0;
  private lastDevice: InputDevice;
  private pollPads: () => readonly (Pad | null)[];
  private touch = NO_TOUCH;
  /** Waiting to be told a control, from which device, and with the pad buttons that were down already. */
  private asking: { device: BindingDevice; done: (control: Control | null) => void; before: Control[] | null } | null = null;

  bindings: Bindings;
  /** Read along with the rest for as long as it is set. */
  touches: TouchControls | null = null;
  /** -1..1 from tilting the machine; null for one that does not say, or is not to be asked. */
  tilt: number | null = null;

  constructor({ target = window, pads = browserPads, bindings = DEFAULT_BINDINGS, reserved = () => false, device = 'keyboard' }: InputOptions = {}) {
    this.lastDevice = device;
    this.pollPads = pads;
    this.bindings = bindings;
    target.addEventListener('keydown', (event) => {
      const e = event as KeyboardEvent;
      this.lastDevice = 'keyboard';
      if (this.asking) {
        e.preventDefault();
        if (!e.repeat) this.offer(e.code);
        return;
      }
      if (reserved(e)) return;
      if (!e.repeat) this.newKeys.set(e.code, (this.newKeys.get(e.code) ?? 0) + 1);
      this.down.add(e.code);
      // Arrows and Space scroll the page, and what else a key does to it depends on the browser.
      if (this.isBound(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
    });
    target.addEventListener('keyup', (e) => {
      const { code } = e as KeyboardEvent;
      this.down.delete(code);
      this.spent.delete(code);
    });
    target.addEventListener('pointerdown', (e) => {
      if ((e as PointerEvent).pointerType === 'touch') this.lastDevice = 'touch';
    });
    target.addEventListener('blur', () => {
      this.down.clear();
      this.spent.clear();
      this.newKeys.clear();
      this.touches?.clear();
    });
  }

  /**
   * The next key or pad button to be pressed goes to `done` and does nothing else; until then nothing does anything. Null if they press
   * Escape instead. Returns what calls it off.
   */
  ask(device: BindingDevice, done: (control: Control | null) => void): () => void {
    this.down.clear();
    this.newKeys.clear();
    const asking = (this.asking = { device, done, before: null });
    return () => {
      if (this.asking === asking) this.asking = null;
    };
  }

  /** Keys of this action that are down have done what they were pressed for: they hold nothing until they are pressed again. */
  spend(action: Action): void {
    for (const code of this.bindings[action].keys) if (this.down.has(code)) this.spent.add(code);
  }

  private offer(code: string): void {
    const { device, done } = this.asking!;
    if (code !== 'Escape' && (device === 'pad' || NOT_A_CHOICE.test(code))) return;
    this.asking = null;
    done(code === 'Escape' ? null : code);
  }

  private offerPad(pads: readonly Pad[]): void {
    const asking = this.asking!;
    const now = controlsDown(pads);
    const held = asking.before?.filter((b) => now.some((c) => sameControl(b, c)));
    asking.before = held ?? now;
    const fresh = held && now.find((c) => !held.some((b) => sameControl(b, c)));
    if (asking.device !== 'pad' || !fresh) return;
    this.asking = null;
    // It is still down, which is not a press of whatever it does from now on.
    for (const action of ACTIONS) this.padHeld.add(action);
    asking.done(fresh);
  }

  /** What the player last touched, for labelling prompts. */
  get device(): InputDevice {
    return this.lastDevice;
  }

  /** Call exactly once per fixed step, in every phase: it advances the steering ramp and consumes presses. */
  read(dt: number): InputFrame {
    // Only the standard mapping says which button is which.
    const found = this.pollPads().filter((pad): pad is Pad => pad?.mapping === 'standard');
    if (this.asking) this.offerPad(found);
    const pads = this.asking ? [] : found;
    this.touch = this.touches?.read() ?? NO_TOUCH;
    if (ACTIONS.some((action) => this.padDown(pads, action))) this.lastDevice = 'pad';
    const frame = {
      car: {
        steer: this.steer(pads, dt),
        throttle: Math.max(this.held('throttle'), this.button(pads, 'throttle'), this.axis(pads, 'throttle')),
        brake: Math.max(this.held('brake'), this.button(pads, 'brake'), this.axis(pads, 'brake')),
        showtime: this.held('showtime') > 0 || this.padDown(pads, 'showtime'),
        shift: this.shift(pads),
        trick: this.press(pads, 'trick') || this.touch.tapped.has('trick'),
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
        options: this.press(pads, 'options'),
        camera: this.press(pads, 'camera'),
        mute: this.press(pads, 'mute'),
      },
    };
    for (const [code, count] of this.newKeys) {
      if (count > 1) this.newKeys.set(code, count - 1);
      else this.newKeys.delete(code);
    }
    return frame;
  }

  private steer(pads: Pad[], dt: number): number {
    const digital = (action: 'left' | 'right') => Math.max(this.held(action), this.button(pads, action));
    this.digitalSteer = rampSteer(this.digitalSteer, digital('right') - digital('left'), dt);
    const analog = [this.axis(pads, 'right') - this.axis(pads, 'left'), this.touch.wheel ?? this.tilt ?? 0];
    return analog.reduce((most, v) => (Math.abs(v) > Math.abs(most) ? v : most), this.digitalSteer);
  }

  private shift(pads: Pad[]): -1 | 0 | 1 {
    const { tapped } = this.touch;
    const up = this.press(pads, 'shiftUp') || tapped.has('shiftUp');
    const down = this.press(pads, 'shiftDown') || tapped.has('shiftDown');
    if (up === down) return 0;
    return up ? 1 : -1;
  }

  private isBound(code: string): boolean {
    return ACTIONS.some((action) => this.bindings[action].keys.includes(code));
  }

  private key(action: Action): number {
    return this.bindings[action].keys.some((code) => this.down.has(code) && !this.spent.has(code)) ? 1 : 0;
  }

  /** By key or by finger. */
  private held(action: HeldTouch): number {
    return this.touch.held.has(action) ? 1 : this.key(action);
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
