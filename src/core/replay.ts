import type { Frame } from '../race/ghost/tape';
import { RecordBook } from '../race/records';
import { EventBus, type GameEvents } from './events';
import { Heat, type HeatSetup } from './heat';
import { STEP } from './loop';

/** What of a race is seen or heard again when it is replayed. The rest was news once. */
const HEARD = ['wallHit', 'contact', 'checkpoint', 'showtimeStart'] as const satisfies readonly (keyof GameEvents)[];
/** Seconds it runs on after the end. */
const TAIL = 3;

/** A race driven again from what was done in it: the same cars do the same things, and nothing comes of it. */
export class Replay {
  readonly heat: Heat;
  private at = 0;
  private muted = false;

  constructor(setup: HeatSetup, private frames: readonly Frame[], bus: EventBus) {
    const own = new EventBus();
    const pass = <K extends (typeof HEARD)[number]>(type: K) => own.on(type, (e) => this.muted || bus.emit(type, e));
    HEARD.forEach(pass);
    this.heat = new Heat(setup, own, new RecordBook(setup.track));
  }

  get over(): boolean {
    return this.at >= this.frames.length + TAIL / STEP;
  }

  /** 0..1 */
  get progress(): number {
    return Math.min(1, this.at / this.frames.length);
  }

  update(): void {
    if (this.over) return;
    if (this.at < this.frames.length) this.heat.update(STEP, this.frames[this.at]);
    else {
      if (this.at === this.frames.length) this.heat.endEffects();
      this.heat.rollOn(STEP);
    }
    this.at++;
  }

  /** Goes on ahead, in silence. */
  skip(seconds: number): void {
    this.muted = true;
    for (let i = 0; i < Math.round(seconds / STEP) && this.at < this.frames.length - 1; i++) this.update();
    this.muted = false;
  }
}
