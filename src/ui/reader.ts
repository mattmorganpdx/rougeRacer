import { type CreditBlock, CreditsRoll } from './credits';
import { type Caps, CAPS, el, keyCaps, mark } from './dom';

export type Leaflet = 'how' | 'credits';
export const LEAFLETS: Readonly<Record<Leaflet, string>> = { how: 'HOW TO PLAY', credits: 'CREDITS' };

/** How to play, in the order it comes up. */
const HOW: readonly { title: string; text: string; keys?: readonly [Caps, string][] }[] = [
  { title: 'THE IDEA', text: 'Nine cars, about three minutes, one clock. Every checkpoint puts time on it. When it gets to nothing, so has your race.' },
  { title: 'DRIVING', text: 'Mostly gas. Now and then the brake.', keys: [[CAPS.steer, 'STEER'], [CAPS.throttle, 'GAS'], [CAPS.brake, 'BRAKE']] },
  { title: 'DRIFTING', text: 'Corners are taken sideways. Lift off the gas or tap the brake, steer into the bend, and get back on the gas. Steer more for more angle; let go to straighten up.' },
  { title: 'SHOWTIME', text: 'Sliding fills the Glam Meter, and walls knock some of it out again. Once it is full it is yours to keep, for three seconds of everything when you want them.', keys: [[CAPS.showtime, 'SHOWTIME']] },
  { title: 'DIRTY TRICKS', text: 'The Misfires cheat, on tour, and in Free Race if you let them. There is always a warning, which says what to do. Getting out of the way fills the meter. You have a trick of your own as well.', keys: [[CAPS.trick, 'YOURS']] },
  { title: 'WHERE TO START', text: 'Free Race at Neon Boardwalk, until a slide holds. Time Attack has a rookie to chase. The tour is twelve races and a story, and it keeps your place.' },
  { title: 'IF IT IS TOO MUCH', text: 'Showtime and the Music Videos flash. Under PICTURE you can have less of that, and less shaking. Under DRIVING there is help with the steering, and gas that looks after itself.' },
];

/** Something to read, in place of the pages of the options. */
export class Reader {
  private root: HTMLElement;
  private how: HTMLElement;
  private credits: CreditsRoll;
  private open: Leaflet | null = null;

  constructor(private parent: HTMLElement, private blocks: () => readonly CreditBlock[]) {
    this.root = el('rr-reader', parent);
    this.how = mark(el('rr-how', this.root), 'document', 'How to play');
    this.how.tabIndex = 0;
    const sheet = el('rr-how-sheet', this.how);
    for (const { title, text, keys } of HOW) {
      const part = el('rr-how-part', sheet);
      mark(el('rr-how-title', part, title), 'heading');
      el('rr-how-text', part, text);
      if (!keys) continue;
      const row = el('rr-how-keys rr-for-hands', part);
      for (const [caps, label] of keys) {
        const item = el('rr-control', row);
        keyCaps(item, caps);
        el('', item, label);
      }
    }
    this.credits = new CreditsRoll(this.root);
  }

  get isOpen(): boolean {
    return this.open !== null;
  }

  show(leaflet: Leaflet | null): void {
    this.open = leaflet;
    this.parent.dataset.reading = leaflet ?? '';
    if (leaflet === 'credits') this.credits.start(this.blocks());
    if (leaflet !== 'how') return;
    this.how.scrollTop = 0;
    this.how.focus();
  }

  scroll(step: number): void {
    if (this.open === 'credits') this.credits.scroll(step);
    else this.how.scrollBy({ top: step * this.how.clientHeight * 0.4 });
  }
}
