import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { LOW_TIME } from '../race/race';
import { CAPS, el, keyCaps, Readout, replay } from './dom';
import { clockParts, formatTime, speedKmh } from './format';
import { type GlamMode, glamMode, placeText } from './view';

const GLAM_LABEL: Record<GlamMode, string> = { charging: 'GLAM', ready: 'SHOWTIME', showtime: 'SHOWTIME!' };

/**
 * The race overlay. Laps and place top-left, clock top-centre, speed top-right and the Glam Meter bottom-centre:
 * the bottom corners belong to the MC cards.
 */
export class Hud {
  private lapPlate: HTMLElement;
  private lap: Readout;
  private lapTime: Readout;
  private best: Readout;

  private placePlate: HTMLElement;
  private place: Readout;

  private clock: HTMLElement;
  private clockWhole: Readout;
  private clockTenth: Readout;
  private bonus: Readout;

  private banner: HTMLElement;
  private bannerTitle: Readout;
  private bannerTime: Readout;
  private bannerNote: Readout;

  private speedPlate: HTMLElement;
  private speed: Readout;

  private glam: HTMLElement;
  private glamLabel: Readout;
  private glamFill: HTMLElement;
  private glamLevel = -1;

  private count: HTMLElement;
  private countText: Readout;
  private countShown: number | null | undefined;

  constructor(
    bus: EventBus,
    root: HTMLElement,
    private checkpoints: number,
  ) {
    const hud = el('rr-hud', root);

    this.lapPlate = el('rr-plate rr-lap', hud);
    const lapRow = el('rr-row', this.lapPlate);
    el('rr-label', lapRow, 'LAP');
    this.lap = new Readout('rr-lap-count', lapRow);
    const timeRow = el('rr-row', this.lapPlate);
    el('rr-label', timeRow, 'TIME');
    this.lapTime = new Readout('rr-time', timeRow);
    const bestRow = el('rr-row rr-row-best', this.lapPlate);
    el('rr-label', bestRow, 'BEST');
    this.best = new Readout('rr-time', bestRow);

    this.placePlate = el('rr-plate rr-place', hud);
    this.place = new Readout('rr-place-value', this.placePlate);

    this.clock = el('rr-clock', hud);
    const face = el('rr-clock-face', this.clock);
    this.clockWhole = new Readout('rr-clock-whole', face);
    this.clockTenth = new Readout('rr-clock-tenth', face);
    this.bonus = new Readout('rr-bonus', this.clock);

    this.banner = el('rr-banner', hud);
    this.bannerTitle = new Readout('rr-banner-title', this.banner);
    this.bannerTime = new Readout('rr-banner-time', this.banner);
    this.bannerNote = new Readout('rr-banner-note', this.banner);

    this.speedPlate = el('rr-plate rr-speed', hud);
    this.speed = new Readout('rr-speed-value', this.speedPlate);
    el('rr-label', this.speedPlate, 'KM/H');

    this.glam = el('rr-glam', hud);
    const head = el('rr-glam-head', this.glam);
    this.glamLabel = new Readout('rr-glam-label', head);
    keyCaps(el('rr-glam-key', head), CAPS.showtime);
    const tube = el('rr-glam-tube', this.glam);
    this.glamFill = el('rr-glam-fill', tube);
    for (let i = 0; i < 5; i++) el('rr-spark', this.glam);

    this.count = el('rr-count', hud);
    this.countText = new Readout('rr-count-text', this.count);
    const lamps = el('rr-lamps', this.count);
    for (let i = 0; i < 3; i++) el('rr-lamp', lamps);

    bus.on('gridReset', () => this.clearFlashes());
    bus.on('checkpoint', ({ index, bonus }) => this.onCheckpoint(index, bonus));
    bus.on('lap', ({ lap, lapTime, best }) => this.flash(`LAP ${lap}`, formatTime(lapTime), best ? 'NEW BEST!' : ''));
  }

  update(game: GameView): void {
    const { car, race } = game;
    this.lap.set(`${race.lap}/${race.laps}`);
    this.lapPlate.classList.toggle('rr-final', race.lap === race.laps);
    this.lapTime.set(formatTime(race.lapTime));
    this.best.set(formatTime(game.records.bestLap));

    const place = placeText(game.player.position, game.racers.length);
    this.place.set(place ?? '');
    this.placePlate.hidden = place === null;

    const { whole, tenth } = clockParts(race.clock);
    this.clockWhole.set(whole);
    this.clockTenth.set(tenth);
    this.clock.classList.toggle('rr-low', race.clock < LOW_TIME);

    this.speed.set(String(speedKmh(car)));
    this.updateGlam(glamMode(car), car.glam);
    this.updateCount(game.countdown);
  }

  private updateGlam(mode: GlamMode, level: number): void {
    if (this.glam.dataset.mode !== mode) {
      this.glam.dataset.mode = mode;
      this.speedPlate.classList.toggle('rr-boost', mode === 'showtime');
      this.glamLabel.set(GLAM_LABEL[mode]);
    }
    const rounded = Math.round(level * 500) / 500;
    if (rounded === this.glamLevel) return;
    this.glamLevel = rounded;
    this.glamFill.style.clipPath = `inset(0 ${((1 - rounded) * 100).toFixed(1)}% 0 0)`;
  }

  private updateCount(n: number | null): void {
    if (n === this.countShown) return;
    this.countShown = n;
    this.count.dataset.n = n === null ? '' : String(n);
    if (n === null) return;
    this.countText.set(n === 0 ? 'SHOWTIME!' : String(n));
    replay(this.countText.el, 'rr-pop');
  }

  private onCheckpoint(index: number, bonus: number): void {
    this.bonus.set(`+${bonus}`);
    replay(this.bonus.el, 'rr-flash');
    // At the start line the lap split has the banner.
    if (index < this.checkpoints) this.flash('CHECKPOINT', '', '');
  }

  private flash(title: string, time: string, note: string): void {
    this.bannerTitle.set(title);
    this.bannerTime.set(time);
    this.bannerNote.set(note);
    replay(this.banner, 'rr-flash');
  }

  /** The HUD is hidden, not removed, between races; a leftover class would replay its flash on the next grid. */
  private clearFlashes(): void {
    this.banner.classList.remove('rr-flash');
    this.bonus.el.classList.remove('rr-flash');
  }
}
