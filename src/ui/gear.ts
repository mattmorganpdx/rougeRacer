import { shiftLight } from '../car/gears';
import type { GameView } from '../core/game';
import { CAPS, el, keyCaps, Readout } from './dom';

/** The gear, between the controls that change it; the one to press lights up. Hidden in an automatic. */
export class GearReadout {
  private root: HTMLElement;
  private gear: Readout;
  private light: -1 | 0 | 1 = 0;

  constructor(parent: HTMLElement) {
    this.root = el('rr-plate rr-gear', parent);
    keyCaps(el('rr-gear-down', this.root), CAPS.shiftDown);
    this.gear = new Readout('rr-gear-value', this.root);
    keyCaps(el('rr-gear-up', this.root), CAPS.shiftUp);
  }

  update({ car, player }: GameView): void {
    this.root.hidden = car.gear === 0;
    this.gear.set(String(car.gear));
    const light = shiftLight(car, player.spec);
    if (light === this.light) return;
    this.light = light;
    this.root.dataset.light = light === 0 ? '' : light > 0 ? 'up' : 'down';
  }
}
