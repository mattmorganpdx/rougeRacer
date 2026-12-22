import './captions.css';
import { rexPortrait, synthiaPortrait } from './portraits';
import type { McCaption, McCard, McSpeaker } from './types';

interface CardView {
  root: HTMLElement;
  typed: Text;
  rest: Text;
  id: number;
  shown: number;
  active: boolean;
  up: boolean;
}

function el(className: string, parent: HTMLElement): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  parent.appendChild(node);
  return node;
}

/** The two portrait cards. Touches the DOM only when something on a card changed. */
export class CaptionCards {
  private readonly views: Record<McSpeaker, CardView>;
  private readonly live: HTMLElement;

  constructor(root: HTMLElement) {
    const stage = el('mc-stage', root);
    this.views = {
      rex: this.build(stage, 'rex', 'REX', rexPortrait()),
      synthia: this.build(stage, 'synthia', 'SYNTHIA', synthiaPortrait()),
    };
    // Screen readers get each line once, whole, instead of the typewriter.
    this.live = el('mc-live', stage);
    this.live.setAttribute('aria-live', 'polite');
  }

  announce(caption: McCaption | null): void {
    if (caption) this.live.textContent = `${caption.who === 'rex' ? 'Rex' : 'Synthia'}: ${caption.text}`;
  }

  show(who: McSpeaker, card: McCard | null): void {
    const v = this.views[who];
    if (!card) {
      if (v.up) {
        v.up = false;
        v.root.classList.remove('mc-up', 'mc-talking');
      }
      return;
    }
    if (!v.up) {
      v.up = true;
      v.root.classList.add('mc-up');
    }
    if (v.id === card.id && v.shown === card.shown && v.active === card.active) return;
    v.id = card.id;
    v.shown = card.shown;
    v.active = card.active;
    v.typed.data = card.text.slice(0, card.shown);
    v.rest.data = card.text.slice(card.shown);
    v.root.classList.toggle('mc-talking', card.shown < card.text.length);
    v.root.classList.toggle('mc-done', !card.active);
  }

  private build(stage: HTMLElement, who: McSpeaker, name: string, portrait: HTMLElement): CardView {
    const root = el(`mc-card mc-${who}`, stage);
    root.setAttribute('aria-hidden', 'true');
    root.appendChild(portrait);
    const panel = el('mc-panel', root);
    el('mc-name', panel).textContent = name;
    const text = el('mc-text', panel);
    const typed = text.appendChild(document.createTextNode(''));
    // The untyped remainder holds its space invisibly so words never jump between lines.
    const hidden = text.appendChild(document.createElement('span'));
    const rest = hidden.appendChild(document.createTextNode(''));
    return { root, typed, rest, id: 0, shown: -1, active: false, up: false };
  }
}
