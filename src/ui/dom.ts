export function el(className: string, parent: HTMLElement, text?: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  if (text !== undefined) node.textContent = text;
  parent.appendChild(node);
  return node;
}

/** A single text node that is written only when its value changes. */
export class Readout {
  readonly el: HTMLElement;
  private node = document.createTextNode('');

  constructor(className: string, parent: HTMLElement, text = '') {
    this.el = el(className, parent);
    this.el.appendChild(this.node);
    this.set(text);
  }

  set(text: string): void {
    if (this.node.data !== text) this.node.data = text;
  }
}

/** Restart the CSS animation that `className` applies. Forces a reflow, so for one-off events only. */
export function replay(node: HTMLElement, className: string): void {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}

/** Mouse and touch only. It never takes focus, or Enter would both click it and reach the game's own menu keys. */
export function button(className: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = `rr-button ${className}`;
  node.tabIndex = -1;
  node.addEventListener('mousedown', (e) => e.preventDefault());
  node.addEventListener('click', onClick);
  parent.appendChild(node);
  return node;
}

/** What to print on the key and on the pad button for an action. Must match `DEFAULT_BINDINGS`. */
export interface Caps {
  keys: string[];
  /** Left out when the pad has no button for it. */
  pad?: string[];
}

export const CAPS = {
  steer: { keys: ['←', '→'], pad: ['STICK'] },
  throttle: { keys: ['↑'], pad: ['RT'] },
  brake: { keys: ['↓'], pad: ['LT'] },
  showtime: { keys: ['SPACE'], pad: ['B'] },
  confirm: { keys: ['ENTER'], pad: ['A'] },
  pause: { keys: ['ESC'], pad: ['START'] },
  back: { keys: ['BKSP'], pad: ['VIEW'] },
  retry: { keys: ['R'], pad: ['Y'] },
  next: { keys: ['N'], pad: ['X'] },
  mute: { keys: ['M'] },
  transmission: { keys: ['T'], pad: ['Y'] },
  /** Not on the pad, where Y is Restart on the pause screen. */
  flashing: { keys: ['T'] },
  livery: { keys: ['↑', '↓'], pad: ['↑', '↓'] },
  trick: { keys: ['F'], pad: ['Y'] },
  shiftUp: { keys: ['E'], pad: ['RB'] },
  shiftDown: { keys: ['Q'], pad: ['LB'] },
} satisfies Record<string, Caps>;

/** Both sets of caps; CSS shows the one for the device last used, from `data-device` on the root. */
export function keyCaps(parent: HTMLElement, { keys, pad = [] }: Caps): void {
  for (const key of keys) el('rr-key rr-for-keyboard', parent, key);
  for (const key of pad) el('rr-key rr-for-pad', parent, key);
}

/** `[KEY] label` */
export function prompt(parent: HTMLElement, caps: Caps, label: string, onClick: () => void): Readout {
  const node = button('rr-prompt', parent, onClick);
  keyCaps(node, caps);
  return new Readout('rr-prompt-label', node, label);
}
