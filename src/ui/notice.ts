import { el, mark } from './dom';

/** A line across the top of any screen about something outside the game, such as the browser or the graphics card. One at a time. */
export class Notice {
  private node: HTMLElement;
  private timer = 0;
  private passing = false;

  constructor(parent: HTMLElement) {
    this.node = mark(el('rr-notice', parent), 'status');
    this.node.addEventListener('click', () => this.passing && this.hide());
  }

  /** For so many seconds or until it is clicked. Without a time it stays until it is hidden. */
  show(text: string, seconds = Infinity): void {
    window.clearTimeout(this.timer);
    this.node.textContent = text;
    this.passing = seconds < Infinity;
    if (this.passing) this.timer = window.setTimeout(() => this.hide(), seconds * 1000);
  }

  /** CSS hides it while it is empty. */
  hide(): void {
    window.clearTimeout(this.timer);
    this.node.textContent = '';
  }
}
