import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options } from '../core/options';
import { type Caps, CAPS, el, keyCaps, Readout } from './dom';

/** What somebody in their first race has done so far, in seconds of it where it says when. */
export interface Lesson {
  elapsed: number;
  /** m/s */
  speed: number;
  /** The gas is the player's own business. */
  gas: boolean;
  touch: boolean;
  /** When the first real slide ended or had gone on for long enough; null before. */
  slidAt: number | null;
  /** When the first checkpoint was. */
  gateAt: number | null;
  /** The meter is full. */
  full: boolean;
  /** Showtime has been had. */
  shone: boolean;
}

export interface Tip {
  text: string;
  caps?: Caps;
}

/** Seconds a tip stays that nothing has to be done about. */
const READ = 4.5;
/** After this long without a slide, they have read it. */
const PATIENCE = 50;

/** The one thing to know now: first how to go, then how to slide, and then what that is good for. */
export function tipFor({ elapsed, speed, gas, touch, slidAt, gateAt, full, shone }: Lesson): Tip | null {
  if (gas && speed < 12 && elapsed > 1.5) return { text: touch ? 'HOLD GAS TO GO' : 'TO GO', caps: CAPS.throttle };
  if (full && !shone) return { text: touch ? 'TAP SHOWTIME!' : 'FOR SHOWTIME!', caps: CAPS.showtime };
  if (gateAt !== null && elapsed - gateAt < READ) return { text: 'EVERY GATE PUTS TIME ON THE CLOCK' };
  if (slidAt !== null) return elapsed - slidAt < READ ? { text: 'THAT WAS A DRIFT: IT FILLS THE METER' } : null;
  if (elapsed < 4 || elapsed > PATIENCE) return null;
  return { text: touch ? 'TO DRIFT: TAP THE BRAKE, STEER, FLOOR IT' : 'TO DRIFT: LIFT OFF, STEER, FLOOR IT' };
}

/** Seconds of sliding that are more than a twitch. */
const REAL = 0.6;

/** Whether nobody has finished anything here yet, on tour or off it. */
export const isNew = ({ venueLog, tour, tourHistory }: Pick<GameView, 'venueLog' | 'tour' | 'tourHistory'>): boolean =>
  Object.keys(venueLog).length === 0 && tourHistory.length === 0 && !tour?.state.results.length;

/** Under the clock, a line at a time, for as long as somebody has not finished a race. */
export class Coach {
  private root: HTMLElement;
  private keys: HTMLElement;
  private text: Readout;
  private shown: string | null = null;
  /** Null for somebody who knows. */
  private lesson: Lesson | null = null;
  /** The race time until which something more urgent has the place. */
  private quietUntil = 0;

  constructor(bus: EventBus, parent: HTMLElement, private game: GameView, private options: Pick<Options, 'autoAccelerate' | 'touchLayout'>) {
    this.root = el('rr-coach', parent);
    this.keys = el('rr-coach-keys', this.root);
    this.text = new Readout('rr-coach-text', this.root);
    bus.on('raceStart', () => {
      this.quietUntil = 0;
      this.lesson = isNew(game) ? { elapsed: 0, speed: 0, gas: true, touch: false, slidAt: null, gateAt: null, full: false, shone: false } : null;
    });
    bus.on('gridReset', () => (this.lesson = null));
    bus.on('checkpoint', () => this.lesson && (this.lesson.gateAt ??= game.race.elapsed));
    bus.on('showtimeStart', () => this.lesson && (this.lesson.shone = true));
    bus.on('trick', ({ target }) => target === game.player.id && (this.quietUntil = game.race.elapsed + 4));
  }

  /** Call once per rendered frame. */
  update(device: string): void {
    const { lesson, game } = this;
    let tip: Tip | null = null;
    if (lesson && game.phase === 'racing') {
      const { car, race } = game;
      const touch = device === 'touch';
      Object.assign(lesson, { elapsed: race.elapsed, speed: car.speed, touch, gas: !this.options.autoAccelerate && !(touch && this.options.touchLayout !== 'buttons'), full: car.glam >= 1 });
      if (car.drifting && car.driftTime > REAL) lesson.slidAt ??= race.elapsed;
      if (race.elapsed > this.quietUntil) tip = tipFor(lesson);
    }
    if ((tip?.text ?? null) === this.shown) return;
    this.shown = tip?.text ?? null;
    this.root.classList.toggle('rr-on', tip !== null);
    if (!tip) return;
    this.text.set(tip.text);
    this.keys.replaceChildren();
    if (tip.caps) keyCaps(this.keys, tip.caps);
  }
}
