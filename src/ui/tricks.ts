import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { TRICKS } from '../race/tricks';
import { CAPS, el, keyCaps, Readout, replay } from './dom';
import { DECOYED, TRICK_TEXT } from './trick-text';

/** Under the clock: what is being done to the player and what to do about it, and then what came of it. Also whom their own has got, which is often behind them. */
export class TrickAlert {
  private root: HTMLElement;
  private title: Readout;
  private note: Readout;

  constructor(bus: EventBus, parent: HTMLElement, game: GameView) {
    this.root = el('rr-alert', parent);
    this.title = new Readout('rr-alert-title', this.root);
    this.note = new Readout('rr-alert-note', this.root);
    bus.on('trick', ({ id, target, phase }) => {
      if (phase === 'warn' && target === game.player.id) this.show('warn', ...TRICK_TEXT[id].warn);
    });
    bus.on('trickResult', ({ id, by, who, result }) => {
      if (by === game.player.id && who !== by && result === 'hit') {
        const name = game.racers.find((r) => r.id === who)?.driver.name;
        return this.show('dodged', `GOT ${name?.toUpperCase()}!`, '');
      }
      if (who !== game.player.id) return;
      const decoyed = result === 'dodged' && game.hazards.some((h) => (h.kind === id && h.by === by && h.decoyed) || ('answers' in TRICKS[h.kind] && h.by === who));
      this.show(result, decoyed ? DECOYED : TRICK_TEXT[id].result[result], result === 'dodged' && !decoyed ? '+GLAM' : '');
    });
    bus.on('gridReset', () => this.root.classList.remove('rr-flash'));
  }

  private show(kind: 'warn' | 'hit' | 'dodged', title: string, note: string): void {
    this.root.dataset.kind = kind;
    this.title.set(title);
    this.note.set(note);
    replay(this.root, 'rr-flash');
  }
}

/** The player's own trick, or SYNTHIA's answer to those of others, with the button for it. It fills up, and lights when there is somebody to use it on. */
export class GadgetReadout {
  private root: HTMLElement;
  private name: Readout;
  private fill: HTMLElement;
  private shown = '';

  constructor(parent: HTMLElement) {
    this.root = el('rr-plate rr-gadget', parent);
    this.fill = el('rr-gadget-fill', this.root);
    keyCaps(el('rr-gadget-key', this.root), CAPS.trick);
    this.name = new Readout('rr-gadget-name', this.root);
  }

  update({ gadget }: GameView): void {
    this.root.hidden = gadget === null;
    if (!gadget) return;
    const { id, charge, ready } = gadget;
    this.name.set(TRICK_TEXT[id].name);
    const level = `${Math.round(charge * 50) * 2}%`;
    const state = ready ? 'ready' : charge === 1 ? 'charged' : 'charging';
    if (this.shown === level + state) return;
    this.shown = level + state;
    this.fill.style.width = level;
    this.root.dataset.state = state;
  }
}
