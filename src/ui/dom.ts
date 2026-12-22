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

/** `[KEY] label`; the key cap is left out when there is no key for the action. */
export function prompt(parent: HTMLElement, key: string | null, label: string, onClick: () => void): HTMLButtonElement {
  const node = button('rr-prompt', parent, onClick);
  if (key) el('rr-key', node, key);
  el('rr-prompt-label', node, label);
  return node;
}
