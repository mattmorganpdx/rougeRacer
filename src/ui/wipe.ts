import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { CAST } from './cast';
import { el, Readout, replay } from './dom';
import { cssColor } from './field';
import { portrait } from './portraits';

/**
 * The flourish on leaving the venue screen or the tour hub: a title card for the driver that covers the cut to the grid and is swept
 * away as the count begins: `Game` holds the 3 back by `TITLE_CARD` for it, and the last of the bars leaves as it lands.
 */
export class DriverWipe {
  private root: HTMLElement;
  private face: HTMLElement;
  private name: Readout;
  private role: Readout;

  constructor(bus: EventBus, parent: HTMLElement, game: GameView) {
    this.root = el('rr-wipe', parent);
    for (let i = 0; i < 3; i++) el('rr-wipe-bar', this.root);
    const card = el('rr-wipe-card', this.root);
    this.face = el('rr-wipe-face', card);
    const words = el('rr-wipe-words', card);
    this.name = new Readout('rr-headline', words);
    this.role = new Readout('rr-tagline', words);

    bus.on('phase', ({ phase, previous }) => {
      if (phase === 'countdown' && (previous === 'venue' || previous === 'tour')) this.play(game);
      // Pausing hides it; without this it would start again on resuming.
      else this.root.classList.remove('rr-go');
    });
  }

  private play({ driver }: GameView): void {
    this.root.dataset.band = driver.band;
    this.root.style.setProperty('--body', cssColor(driver.colors.body));
    this.root.style.setProperty('--accent', cssColor(driver.colors.accent));
    this.face.innerHTML = portrait(driver.id);
    this.name.set(`${driver.name.toUpperCase()}!`);
    this.role.set(`${CAST[driver.id]?.instrument ?? ''} IN ${driver.car.name.toUpperCase()}`.trim());
    replay(this.root, 'rr-go');
  }
}
