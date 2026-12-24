import { type Action, type BindingDevice, clashes, rebind } from '../core/bindings';
import type { Input } from '../core/input';
import type { Options } from '../core/options';
import { button, el, mark, Readout } from './dom';
import { keyLabel, padLabel, spokenControl } from './keys';

/** In the order to show them. */
const DRIVING: readonly [Action, string][] = [
  ['left', 'LEFT'],
  ['right', 'RIGHT'],
  ['throttle', 'GAS'],
  ['brake', 'BRAKE'],
  ['showtime', 'SHOWTIME'],
  ['trick', 'TRICK'],
  ['shiftUp', 'GEAR UP'],
  ['shiftDown', 'GEAR DOWN'],
  ['camera', 'CAMERA'],
  ['pause', 'PAUSE'],
];
const MENUS: readonly [Action, string][] = [
  ['confirm', 'CONFIRM'],
  ['back', 'BACK'],
  ['up', 'UP'],
  ['down', 'DOWN'],
  ['retry', 'RETRY'],
  ['next', 'NEXT'],
  ['transmission', 'SWITCH'],
  ['options', 'OPTIONS'],
  ['mute', 'MUTE'],
];
export const NAMES = Object.fromEntries([...DRIVING, ...MENUS]) as Record<Action, string>;
/** Of each action, on each device. */
const SLOTS = 2;
const DEVICES: Record<BindingDevice, { name: string; control: string }> = { keys: { name: 'KEYBOARD', control: 'KEY' }, pad: { name: 'GAMEPAD', control: 'BUTTON' } };

/** Every action with its keys or its pad buttons, each of which can be pressed to be given another. */
export class RemapPage {
  readonly root: HTMLElement;
  private device: BindingDevice = 'keys';
  private which: Readout;
  private slots: { action: Action; slot: number; node: HTMLElement; text: Readout }[] = [];
  /** Calls off the question that is being asked, if any. */
  private callOff: (() => void) | null = null;

  /** `say` is for what came of it. */
  constructor(parent: HTMLElement, private options: Options, private input: Pick<Input, 'ask'>, private say: (text: string) => void) {
    this.root = el('rr-remap', parent);
    const head = el('rr-remap-head', this.root);
    const devices = button('rr-set-button', head, () => {
      this.device = this.device === 'keys' ? 'pad' : 'keys';
      this.fill();
    });
    this.which = new Readout('', devices);
    const reset = button('rr-set-button', head, () => {
      options.reset('bindings');
      this.say('Everything is where it was at first.');
    });
    reset.append('RESET ALL');
    const lists = el('rr-remap-lists', this.root);
    for (const [title, actions] of [['IN A RACE', DRIVING], ['ON THE SCREENS', MENUS]] as const) {
      const list = mark(el('rr-remap-list', lists), 'group', title.toLowerCase());
      el('rr-label', list, title);
      for (const [action, name] of actions) {
        const row = el('rr-remap-row', list);
        el('rr-remap-name', row, name);
        for (let slot = 0; slot < SLOTS; slot++) {
          const node = button('rr-remap-slot', row, () => this.ask(action, slot));
          this.slots.push({ action, slot, node, text: new Readout('', node) });
        }
      }
    }
    this.fill();
  }

  /** Whether the next press is an answer. */
  get asking(): boolean {
    return this.callOff !== null;
  }

  /** Never mind. */
  leave(): void {
    this.callOff?.();
    this.callOff = null;
    this.fill();
  }

  fill(): void {
    const { device, options } = this;
    this.which.set(`${DEVICES[device].name} ⇄`);
    this.which.el.parentElement!.setAttribute('aria-label', `Showing the ${DEVICES[device].name.toLowerCase()}. Press for the other.`);
    for (const { action, slot, node, text } of this.slots) {
      const control = options.bindings[action][device][slot];
      text.set(control === undefined ? '+' : typeof control === 'string' ? keyLabel(control) : padLabel(control));
      node.classList.remove('rr-asking');
      node.classList.toggle('rr-blank', control === undefined);
      node.setAttribute('aria-label', `${NAMES[action].toLowerCase()}, ${control === undefined ? 'nothing' : spokenControl(control)}`);
    }
  }

  private ask(action: Action, slot: number): void {
    const again = this.slots.some((s) => s.action === action && s.slot === slot && s.node.classList.contains('rr-asking'));
    this.leave();
    if (again) return this.say('');
    const { device } = this;
    const { node, text } = this.slots.find((s) => s.action === action && s.slot === slot)!;
    node.classList.add('rr-asking');
    text.set('...');
    this.say(`Press a ${DEVICES[device].control.toLowerCase()} for ${NAMES[action].toLowerCase()}. Escape to leave it.`);
    this.callOff = this.input.ask(device, (control) => {
      this.callOff = null;
      if (control === null) this.say('Left as it was.');
      else {
        const { bindings } = this.options;
        const done = rebind(bindings, action, device, slot, control);
        const what = (typeof control === 'string' ? keyLabel : padLabel)(control as never);
        const list = (actions: readonly Action[]) => actions.map((a) => NAMES[a]).join(' and ');
        const taken = done ? done.moved : clashes(bindings, action, device, control);
        if (!done) this.say(`${what} is all that ${list(taken)} ${taken.length > 1 ? 'have' : 'has'}. Give that another one first.`);
        else {
          this.options.set({ bindings: done.bindings });
          this.say(done.moved.length > 0 ? `${what} was on ${list(done.moved)}, which ${taken.length > 1 ? 'have' : 'has'} moved.` : `${NAMES[action]} is on ${what}.`);
        }
      }
      this.fill();
    });
  }
}
