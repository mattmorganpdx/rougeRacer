import type { EventBus } from '../core/events';
import { CaptionCards } from './captions';
import { Commentary, type CommentaryOptions } from './commentary';
import { loadPlayerLines } from './lines';
import type { McCaption } from './types';

/** Rex & SYNTHIA on air: the pure `Commentary` picks the lines, `CaptionCards` shows them. */
export class McDirector {
  private readonly commentary: Commentary;
  private readonly cards: CaptionCards;

  constructor(bus: EventBus, root: HTMLElement, options?: CommentaryOptions) {
    this.commentary = new Commentary(bus, options);
    this.cards = new CaptionCards(root);
    this.commentary.onCaption((c) => this.cards.announce(c));
    void loadPlayerLines().then(() => this.commentary.refresh());
  }

  get current(): McCaption | null {
    return this.commentary.current;
  }

  /** Hook for voice-over: fires as each line starts, and with null when the MCs fall silent or are cut off. */
  onCaption(listener: (caption: McCaption | null) => void): () => void {
    return this.commentary.onCaption(listener);
  }

  /** Call every step in every phase, including the title screen; it holds still while paused. */
  update(dt: number): void {
    this.commentary.update(dt);
    this.cards.show('rex', this.commentary.card('rex'));
    this.cards.show('synthia', this.commentary.card('synthia'));
  }
}
