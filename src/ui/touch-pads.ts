import { shiftLight } from '../car/gears';
import type { Game } from '../core/game';
import type { Input, InputDevice } from '../core/input';
import type { Options } from '../core/options';
import { TouchControls, type TouchZone, tiltSteer } from '../core/touch';
import { button, el, Readout } from './dom';
import { TRICK_TEXT } from './trick-text';
import './touch.css';

type Zone = TouchZone['id'];

const LABELS: Readonly<Record<Exclude<Zone, 'trick' | 'wheel'>, string>> = { left: '◄', right: '►', throttle: 'GAS', brake: 'BRAKE', showtime: 'SHOWTIME', shiftDown: '−', shiftUp: '+' };

/** iOS asks the player before it says how the phone is held, and only right after they have touched something. */
type TiltEvent = typeof DeviceOrientationEvent & { requestPermission?(): Promise<string> };

/**
 * The controls on the screen, for as long as fingers are what the game is played with. They are drawn here and laid out in CSS; which finger
 * holds what is up to `TouchControls`, which is told where they have ended up.
 */
export class TouchPads {
  private root: HTMLElement;
  private controls = new TouchControls();
  private zones = new Map<Zone, HTMLElement>();
  private trick: Readout;
  private hint: HTMLElement;
  /** What the zones were last measured for. */
  private measured = '';
  /** Whether they can be used at all right now. */
  private up = false;
  private tilting = false;
  private raced = false;

  constructor(parent: HTMLElement, private options: Options, private input: Input, private game: Game, pause: () => void) {
    const root = (this.root = el('rr-touch', parent));
    root.setAttribute('aria-hidden', 'true');
    root.hidden = true;
    this.zone('wheel', el('rr-touch-wheel', root));
    const left = el('rr-touch-side rr-touch-left', root);
    const right = el('rr-touch-side rr-touch-right', root);
    for (const id of ['shiftDown', 'shiftUp', 'left', 'right'] as const) this.zone(id, el(`rr-touch-pad rr-touch-${id}`, left, LABELS[id]));
    const trick = this.zone('trick', el('rr-touch-pad rr-touch-trick', right));
    this.trick = new Readout('', trick);
    for (const id of ['showtime', 'brake', 'throttle'] as const) this.zone(id, el(`rr-touch-pad rr-touch-${id}`, right, LABELS[id]));
    const stop = button('rr-touch-pause', root, () => {});
    stop.tabIndex = -1;
    // There is no click from a finger while another one is down.
    stop.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      pause();
    });
    stop.append('II');
    this.hint = el('rr-touch-hint', root, 'TURN YOUR PHONE: THERE IS MORE TO SEE');

    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') this.controls.down(e.pointerId, e.clientX, e.clientY);
    });
    root.addEventListener('pointermove', (e) => this.controls.move(e.pointerId, e.clientX, e.clientY));
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => this.controls.up(e.pointerId));
    // No loupe, no menu and no zoom from a thumb that stays or taps twice.
    root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('deviceorientation', ({ beta, gamma }) => {
      if (this.tilting && beta !== null && gamma !== null) this.input.tilt = tiltSteer(beta, gamma, screen.orientation?.angle ?? 0);
    });
    window.addEventListener('touchend', () => this.askForTilt(), true);
  }

  private zone(id: Zone, node: HTMLElement): HTMLElement {
    node.dataset.zone = id;
    this.zones.set(id, node);
    return node;
  }

  private askForTilt(): void {
    const { requestPermission } = (globalThis.DeviceOrientationEvent ?? {}) as TiltEvent;
    if (this.options.touchLayout !== 'tilt' || this.tilting || !requestPermission) return;
    // Refused, there is still the wheel.
    void requestPermission.call(DeviceOrientationEvent).catch(() => {});
  }

  /** Call once per rendered frame. */
  update(device: InputDevice): void {
    const { game, options, controls, root } = this;
    const { phase, bonus, car, gadget } = game;
    const playing = phase === 'racing' || phase === 'countdown' || (phase === 'bonus' && bonus?.result === null);
    const up = device === 'touch' && playing;
    this.tilting = up && !bonus && options.touchLayout === 'tilt';
    if (!this.tilting) this.input.tilt = null;
    if (up !== this.up) {
      this.up = up;
      root.hidden = !up;
      controls.clear();
      this.input.touches = up ? controls : null;
    }
    if (!up) return;
    // Lanes are changed by the tap, whatever a race is steered with.
    const layout = bonus ? 'lanes' : options.touchLayout === 'buttons' ? 'buttons' : 'wheel';
    if (phase === 'racing') this.raced = true;
    this.hint.hidden = this.raced || phase !== 'countdown';
    const now = [layout, car.gear > 0, gadget !== null, innerWidth, innerHeight].join();
    if (now !== this.measured) {
      this.measured = now;
      root.dataset.layout = layout;
      root.dataset.manual = String(!bonus && car.gear > 0);
      root.dataset.gadget = String(!bonus && gadget !== null);
      this.measure();
    }
    const { touched } = controls;
    for (const [id, node] of this.zones) node.classList.toggle('rr-on', touched.has(id));
    const lit = (id: Zone, on: boolean) => this.zones.get(id)!.classList.toggle('rr-lit', on);
    lit('showtime', car.glam >= 1 && car.showtime === 0);
    const light = shiftLight(car, game.player.spec);
    lit('shiftUp', light > 0);
    lit('shiftDown', light < 0);
    if (!gadget) return;
    lit('trick', gadget.ready);
    this.trick.set(TRICK_TEXT[gadget.id].name);
  }

  private measure(): void {
    this.controls.layOut(
      [...this.zones].flatMap(([id, node]) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return width > 0 ? [{ id, x, y, width, height }] : [];
      }),
    );
  }
}
