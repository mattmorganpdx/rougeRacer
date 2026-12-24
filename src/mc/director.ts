import type { EventBus } from '../core/events';
import { CaptionCards } from './captions';
import { Commentary, type CommentaryOptions } from './commentary';
import { loadLines } from './lines';
import type { McCaption } from './types';

/** Rex & SYNTHIA on air: the pure `Commentary` picks the lines, `CaptionCards` shows them. */
export class McDirector {
  private readonly commentary: Commentary;
  private readonly cards: CaptionCards;

  /** The line to be read out, once there is nobody else talking. */
  private unread: McCaption | null = null;
  /** What the voices have not been told yet, if anything: a line, or that there is silence. */
  private unsaid: McCaption | null | undefined;
  private away = false;
  private listeners: ((caption: McCaption | null) => void)[] = [];

  /** While `hushed`, there is somebody else talking: the cards are away, and what there is to say waits. */
  constructor(bus: EventBus, root: HTMLElement, options?: CommentaryOptions, private readonly hushed: () => boolean = () => false) {
    this.commentary = new Commentary(bus, options);
    this.cards = new CaptionCards(root);
    this.commentary.onCaption((c) => (this.unread = this.unsaid = c));
    void loadLines().then(() => this.commentary.refresh());
  }

  get current(): McCaption | null {
    return this.commentary.current;
  }

  /** Hook for voice-over: fires as each line starts to be shown, and with null when the MCs fall silent, are cut off or have to make way. */
  onCaption(listener: (caption: McCaption | null) => void): void {
    this.listeners.push(listener);
  }

  /** Call every step in every phase, including the title screen; it holds still while paused. */
  update(dt: number): void {
    if (this.hushed()) {
      // What they have begun is over, and only the rest of its card is still to come; what they have not waits with it.
      if (!this.away && this.unsaid === undefined) this.commentary.unheard();
      if (!this.away) this.tell(null);
      this.away = true;
      this.cards.show('rex', null);
      this.cards.show('synthia', null);
      return;
    }
    this.away = false;
    this.commentary.update(dt);
    if (this.unsaid !== undefined) this.tell(this.unsaid);
    this.unsaid = undefined;
    this.cards.announce(this.unread);
    this.unread = null;
    this.cards.show('rex', this.commentary.card('rex'));
    this.cards.show('synthia', this.commentary.card('synthia'));
  }

  private tell(caption: McCaption | null): void {
    for (const l of this.listeners) l(caption);
  }
}
