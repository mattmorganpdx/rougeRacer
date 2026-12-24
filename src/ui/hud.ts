import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options } from '../core/options';
import { LOW_TIME } from '../race/race';
import { Coach } from './coach';
import { CAPS, el, keyCaps, Readout, replay } from './dom';
import { clockParts, formatSplit, formatTime, ordinalSuffix, SPEED, speedIn } from './format';
import { GearReadout } from './gear';
import { ghostName } from './ghost-text';
import { garble, Jam } from './jam';
import { MiniMap } from './minimap';
import { portrait } from './portraits';
import type { RaceTiming } from './timing';
import { Tower } from './tower';
import { GadgetReadout, TrickAlert } from './tricks';
import { type GlamMode, glamMode } from './view';

const GLAM_LABEL: Record<GlamMode, string> = { charging: 'GLAM', ready: 'SHOWTIME', showtime: 'SHOWTIME!' };

/**
 * The race overlay. Place and running order down the left, clock top-centre, speed, laps and map down the right and the
 * Glam Meter bottom-centre: the bottom corners belong to the MC cards.
 */
export class Hud {
  private root: HTMLElement;
  private lapPlate: HTMLElement;
  private lap: Readout;
  private lapTime: Readout;
  private best: Readout;

  private badge: HTMLElement;
  private placeRoot: HTMLElement;
  private placeNumber: Readout;
  private placeSuffix: Readout;
  private placeTotal: Readout;
  /** Who there is to beat in Time Attack, by what, and how that is going. */
  private ghost: HTMLElement;
  private ghostName: Readout;
  private ghostTime: Readout;
  private ghostSplit: Readout;
  /** The last place announced. `Racer.position` flickers when cars run side by side. */
  private place = 0;
  /** The field that `place` is about. */
  private field: GameView['racers'] | null = null;
  private tower: Tower;
  private map: MiniMap;

  private clock: HTMLElement;
  private clockWhole: Readout;
  private clockTenth: Readout;
  private bonus: Readout;
  private fine: Readout;

  private banner: HTMLElement;
  private bannerTitle: Readout;
  private bannerTime: Readout;
  private bannerNote: Readout;
  private bannerSplit: Readout;

  private speedPlate: HTMLElement;
  private speed: Readout;
  private units: Readout;
  private gear: GearReadout;
  private gadget: GadgetReadout;
  private coach: Coach;
  private jam: Jam;
  private jammed: number | null = null;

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
    game: GameView,
    private timing: RaceTiming,
    private options: Pick<Options, 'reducedFlashing' | 'units' | 'autoAccelerate' | 'touchLayout'>,
  ) {
    const hud = (this.root = el('rr-hud', root));
    // The race itself is told by Rex and SYNTHIA.
    hud.setAttribute('aria-hidden', 'true');
    const left = el('rr-side rr-side-left', hud);
    const right = el('rr-side rr-side-right', hud);

    const top = el('rr-side-top', left);
    this.placeRoot = el('rr-place', top);
    this.placeNumber = new Readout('rr-place-number', this.placeRoot);
    this.placeSuffix = new Readout('rr-place-suffix', this.placeRoot);
    this.placeTotal = new Readout('rr-place-total', this.placeRoot);
    this.badge = el('rr-badge', top);
    this.tower = new Tower(bus, left, game);
    this.ghost = el('rr-plate rr-ghost', left);
    this.ghost.hidden = true;
    this.ghostName = new Readout('rr-label', this.ghost);
    this.ghostTime = new Readout('rr-time', this.ghost);
    this.ghostSplit = new Readout('rr-split', this.ghost);

    this.speedPlate = el('rr-plate rr-speed', right);
    this.speed = new Readout('rr-speed-value', this.speedPlate);
    this.units = new Readout('rr-label', this.speedPlate);
    this.gear = new GearReadout(right);
    this.gadget = new GadgetReadout(right);
    this.jam = new Jam(bus, game);

    this.lapPlate = el('rr-plate rr-lap', right);
    const lapRow = el('rr-row', this.lapPlate);
    el('rr-label', lapRow, 'LAP');
    this.lap = new Readout('rr-lap-count', lapRow);
    const timeRow = el('rr-row', this.lapPlate);
    el('rr-label', timeRow, 'TIME');
    this.lapTime = new Readout('rr-time', timeRow);
    const bestRow = el('rr-row rr-row-best', this.lapPlate);
    el('rr-label', bestRow, 'BEST');
    this.best = new Readout('rr-time', bestRow);

    this.map = new MiniMap(right, game.track);

    this.clock = el('rr-clock', hud);
    const face = el('rr-clock-face', this.clock);
    this.clockWhole = new Readout('rr-clock-whole', face);
    this.clockTenth = new Readout('rr-clock-tenth', face);
    this.bonus = new Readout('rr-bonus', this.clock);
    this.fine = new Readout('rr-fine', this.clock);

    this.banner = el('rr-banner', hud);
    this.bannerTitle = new Readout('rr-banner-title', this.banner);
    this.bannerTime = new Readout('rr-banner-time', this.banner);
    this.bannerNote = new Readout('rr-banner-note', this.banner);
    this.bannerSplit = new Readout('rr-split', this.banner);

    new TrickAlert(bus, hud, game);
    this.coach = new Coach(bus, hud, game, options);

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

    bus.on('venueSelected', ({ track }) => this.map.setTrack(track));
    bus.on('gridReset', () => {
      this.clearFlashes();
      this.ghost.hidden = true;
      this.ghostSplit.set('');
    });
    bus.on('ghostReady', ({ kind, driver, seconds }) => {
      this.ghost.hidden = false;
      this.ghostName.set(ghostName(kind, driver, game.roster));
      this.ghostTime.set(seconds === null ? '' : formatTime(seconds));
    });
    // Just after what it belongs to.
    bus.on('split', ({ seconds }) => {
      for (const readout of [this.ghostSplit, this.bannerSplit]) {
        readout.set(formatSplit(seconds));
        readout.el.dataset.side = seconds < 0 ? 'ahead' : 'behind';
      }
    });
    bus.on('position', ({ position, previous }) => this.onPosition(position, position < previous));
    bus.on('checkpoint', ({ index, bonus }) => this.onCheckpoint(index === game.track.def.checkpoints.length, bonus));
    bus.on('lap', ({ lap, lapTime, best }) => this.flash(`LAP ${lap}`, formatTime(lapTime), best ? 'NEW BEST!' : ''));
  }

  update(game: GameView, device: string): void {
    const { car, race } = game;
    this.coach.update(device);
    this.lap.set(`${race.lap}/${race.laps}`);
    this.lapPlate.classList.toggle('rr-final', race.lap === race.laps);
    this.lapTime.set(formatTime(race.lapTime));
    this.best.set(formatTime(game.records.bestLap));

    if (this.field !== game.racers) {
      this.field = game.racers;
      this.badge.innerHTML = portrait(game.driver.id, true);
      this.placeRoot.hidden = game.racers.length < 2;
      this.placeTotal.set(`/${game.racers.length}`);
      this.setPlace(game.player.position);
    }
    this.scramble(this.jam.tick(game, this.options.reducedFlashing));
    if (this.jammed === null) {
      this.tower.update(game, this.place, this.timing);
      this.map.update(game.racers, game.ghost);
    }

    const { whole, tenth } = clockParts(race.clock);
    this.clockWhole.set(whole);
    this.clockTenth.set(tenth);
    this.clock.classList.toggle('rr-low', race.clock < LOW_TIME);
    this.fine.set(game.fine > 0 ? `FINE −${game.fine}` : '');

    const { units } = this.options;
    this.speed.set(String(speedIn(units, car)));
    this.units.set(SPEED[units].label);
    this.gear.update(game);
    this.gadget.update(game);
    this.updateGlam(glamMode(car), car.glam);
    this.updateCount(game.countdown);
  }

  /** What SYNTHIA knows about the others, as it looks with a jammer on it: at `tick` null, as it should. */
  private scramble(tick: number | null): void {
    if (tick === this.jammed) return;
    this.jammed = tick;
    this.root.classList.toggle('rr-jammed', tick !== null);
    if (tick === null) {
      this.setPlace(this.place);
      this.tower.unscramble();
      return;
    }
    this.placeNumber.set(garble('0', tick));
    this.placeSuffix.set(garble('00', tick + 3));
    this.tower.scramble(tick);
    this.map.scramble(tick);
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

  private setPlace(position: number): void {
    this.place = position;
    if (this.jammed !== null) return;
    this.placeNumber.set(String(position));
    this.placeSuffix.set(ordinalSuffix(position).toUpperCase());
    this.placeRoot.classList.toggle('rr-leading', position === 1);
  }

  private onPosition(position: number, gained: boolean): void {
    this.setPlace(position);
    this.placeRoot.classList.remove('rr-gained', 'rr-lost');
    replay(this.placeRoot, gained ? 'rr-gained' : 'rr-lost');
  }

  private onCheckpoint(startLine: boolean, bonus: number): void {
    this.bonus.set(`+${bonus}`);
    replay(this.bonus.el, 'rr-flash');
    // At the start line the lap split has the banner.
    if (!startLine) this.flash('CHECKPOINT', '', '');
  }

  private flash(title: string, time: string, note: string): void {
    this.bannerTitle.set(title);
    this.bannerTime.set(time);
    this.bannerNote.set(note);
    this.bannerSplit.set('');
    replay(this.banner, 'rr-flash');
  }

  /** The HUD is hidden, not removed, between races; a leftover class would replay its flash on the next grid. */
  private clearFlashes(): void {
    this.banner.classList.remove('rr-flash');
    this.bonus.el.classList.remove('rr-flash');
    this.placeRoot.classList.remove('rr-gained', 'rr-lost');
  }
}
