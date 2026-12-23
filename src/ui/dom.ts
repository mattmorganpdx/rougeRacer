import { type Action, type Bindings, DEFAULT_BINDINGS } from '../core/bindings';
import { capsFor } from './keys';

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

/** What it is to a screen reader, and what it is called there if its text does not say. */
export function mark<T extends Element>(node: T, role: string, label?: string): T {
  node.setAttribute('role', role);
  if (label !== undefined) node.setAttribute('aria-label', label);
  return node;
}

/** Can be tabbed to. A click leaves the focus where it was, or the next Enter would go to the button instead of the game's own menus. */
export function button(className: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = `rr-button ${className}`;
  node.addEventListener('mousedown', (e) => e.preventDefault());
  node.addEventListener('click', onClick);
  parent.appendChild(node);
  return node;
}

/** Whether this key is for whatever has the focus: Enter and Space for a button, and all but Escape for something to type in. Some browsers leave the focus on what has gone out of sight. */
export function isForFocus({ code }: KeyboardEvent): boolean {
  const node = document.activeElement;
  if (!node?.getClientRects().length) return false;
  if (node instanceof HTMLButtonElement) return code === 'Enter' || code === 'Space';
  return (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) && code !== 'Escape';
}

/** The actions that a prompt is about: its keys are those they are bound to. */
export type Caps = readonly Action[];

export const CAPS = {
  steer: ['left', 'right'],
  throttle: ['throttle'],
  brake: ['brake'],
  showtime: ['showtime'],
  confirm: ['confirm'],
  pause: ['pause'],
  back: ['back'],
  retry: ['retry'],
  next: ['next'],
  mute: ['mute'],
  camera: ['camera'],
  options: ['options'],
  transmission: ['transmission'],
  livery: ['up', 'down'],
  trick: ['trick'],
  shiftUp: ['shiftUp'],
  shiftDown: ['shiftDown'],
} as const satisfies Record<string, Caps>;

/** What the keys are labelled by. */
let bound: Bindings = DEFAULT_BINDINGS;

function label(node: Element): void {
  const { keys, pad } = capsFor(bound, (node as HTMLElement).dataset.caps!.split(' ') as Action[]);
  node.replaceChildren();
  for (const key of keys) el('rr-key rr-for-keyboard', node as HTMLElement, key);
  for (const key of pad) el('rr-key rr-for-pad', node as HTMLElement, key);
}

/** Relabels every key there is, and those still to come. */
export function showBindings(root: HTMLElement, bindings: Bindings): void {
  bound = bindings;
  root.querySelectorAll('[data-caps]').forEach(label);
}

/** The keys and the pad buttons; CSS shows those for the device last used, from `data-device` on the root, and none for a finger. */
export function keyCaps(parent: HTMLElement, caps: Caps): void {
  const node = el('rr-caps', parent);
  node.dataset.caps = caps.join(' ');
  node.setAttribute('aria-hidden', 'true');
  label(node);
}

/** `[KEY] label` */
export function prompt(parent: HTMLElement, caps: Caps, text: string, onClick: () => void): Readout {
  const node = button('rr-prompt', parent, onClick);
  keyCaps(node, caps);
  return new Readout('rr-prompt-label', node, text);
}

/** Buttons with a highlight that goes along them, for those without a mouse. It follows the focus, and takes it along. */
export class Menu {
  private at = 0;

  constructor(private items: readonly HTMLElement[] = []) {
    this.set(items);
  }

  set(items: readonly HTMLElement[]): void {
    this.items = items;
    for (const item of items) item.addEventListener('focus', () => this.highlight(items.indexOf(item)));
    this.highlight(0);
  }

  highlight(at: number): void {
    this.at = at;
    this.items.forEach((item, i) => item.classList.toggle('rr-picked', i === at));
  }

  /** To the next one that is there, round the end. */
  move(step: number): void {
    const { length } = this.items;
    let to = this.at;
    do to = (to + step + length) % length;
    while (this.items[to].hidden && to !== this.at);
    const focused = this.items.includes(document.activeElement as HTMLElement);
    this.highlight(to);
    if (focused) this.items[to].focus();
  }

  confirm(): void {
    this.items[this.at]?.click();
  }

  get picked(): HTMLElement | undefined {
    return this.items[this.at];
  }
}
