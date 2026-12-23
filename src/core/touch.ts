/** Held for as long as the finger is on them. */
export type HeldTouch = 'left' | 'right' | 'throttle' | 'brake' | 'showtime';
/** Fire once per touch. */
export type TappedTouch = 'shiftUp' | 'shiftDown' | 'trick';
export type TouchButton = HeldTouch | TappedTouch;

/** Something to put a finger on, in pixels. `wheel` steers by how far the finger has gone since it came down. */
export interface TouchZone {
  id: TouchButton | 'wheel';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TouchState {
  /** Buttons held now, and those touched and let go again since the last read. */
  held: ReadonlySet<HeldTouch>;
  /** Touched since the last read. */
  tapped: ReadonlySet<TappedTouch>;
  /** -1..1 from the wheel, or null with no finger on it. */
  wheel: number | null;
}

/** A finger can slide from one button to another of the same group, and never on to those of another. */
const GROUP: Readonly<Record<TouchZone['id'], 'steering' | 'pedals' | null>> = {
  left: 'steering',
  right: 'steering',
  wheel: 'steering',
  throttle: 'pedals',
  brake: 'pedals',
  showtime: null,
  trick: null,
  shiftUp: null,
  shiftDown: null,
};
/** How far off a button a finger that is on it already can stray, in pixels: thumbs roll. */
const STRAY = 22;
/** Pixels from where the finger came down to full lock. */
export const WHEEL_REACH = 64;
/** Pixels before there is any lock at all. */
const WHEEL_SLACK = 4;

const isTapped = (id: TouchZone['id']): id is TappedTouch => id === 'shiftUp' || id === 'shiftDown' || id === 'trick';

interface Finger {
  /** Where it came down. */
  home: TouchZone;
  /** The button under it, or null while it has strayed. */
  on: TouchZone['id'] | null;
  /** For the wheel: where it is, and where straight ahead is. */
  x: number;
  centre: number;
}

/**
 * What the fingers on the touch controls are doing. Each belongs to where it came down until it is lifted: a thumb that wanders off
 * the wheel does not press the gas, and a second finger takes nothing from the first. Knows nothing of the screen but the zones it is given.
 */
export class TouchControls {
  private zones: readonly TouchZone[] = [];
  private fingers = new Map<number, Finger>();
  /** Since the last read, so that a touch that starts and ends between two steps still counts. */
  private brief = new Set<HeldTouch>();
  private taps = new Set<TappedTouch>();

  /** Fingers on something that is no longer there let go of it. */
  layOut(zones: readonly TouchZone[]): void {
    this.zones = zones;
    for (const [id, { home }] of this.fingers) if (!zones.some((z) => z.id === home.id)) this.fingers.delete(id);
  }

  /** Whether there was anything there. */
  down(finger: number, x: number, y: number): boolean {
    const home = this.zoneAt(x, y);
    if (!home) return false;
    this.fingers.set(finger, { home, on: home.id, x, centre: x });
    this.press(home.id);
    return true;
  }

  move(finger: number, x: number, y: number): void {
    const f = this.fingers.get(finger);
    if (!f) return;
    f.x = x;
    if (f.home.id === 'wheel') {
      // Straight ahead comes along behind, so that turning back works at once.
      f.centre = Math.min(x + WHEEL_REACH, Math.max(x - WHEEL_REACH, f.centre));
      return;
    }
    const before = f.on;
    const group = GROUP[f.home.id];
    const mine = this.zones.filter((z) => z.id === f.home.id || (group !== null && z.id !== 'wheel' && GROUP[z.id] === group));
    f.on = (this.zoneAt(x, y, mine) ?? this.zoneAt(x, y, mine.filter((z) => z.id === before), STRAY))?.id ?? null;
    // A finger that slides on to one of those that fire once has not touched it.
    if (f.on !== null && f.on !== before && !isTapped(f.on)) this.press(f.on);
  }

  /** Lifted, or taken away by the system. */
  up(finger: number): void {
    this.fingers.delete(finger);
  }

  /** Everything is let go. */
  clear(): void {
    this.fingers.clear();
    this.brief.clear();
    this.taps.clear();
  }

  /** What is held right now, for showing it. */
  get touched(): ReadonlySet<TouchZone['id']> {
    return new Set([...this.fingers.values()].flatMap(({ on }) => on ?? []));
  }

  /** Call once per step: it uses up the taps. */
  read(): TouchState {
    const held = new Set(this.brief);
    for (const id of this.touched) if (id !== 'wheel' && !isTapped(id)) held.add(id);
    const state = { held, tapped: new Set(this.taps), wheel: this.wheel };
    this.brief.clear();
    this.taps.clear();
    return state;
  }

  /** Of the last finger to come down on it. */
  private get wheel(): number | null {
    const finger = [...this.fingers.values()].filter(({ home }) => home.id === 'wheel').at(-1);
    if (!finger) return null;
    const off = finger.x - finger.centre;
    return Math.sign(off) * Math.min(1, Math.max(0, (Math.abs(off) - WHEEL_SLACK) / (WHEEL_REACH - WHEEL_SLACK)));
  }

  private press(id: TouchZone['id']): void {
    if (id === 'wheel') return;
    if (isTapped(id)) this.taps.add(id);
    else this.brief.add(id);
  }

  /** The nearest one there, by its middle, if any: the edges of two can overlap once they are let stray. The wheel is under everything else. */
  private zoneAt(x: number, y: number, zones = this.zones, slack = 0): TouchZone | undefined {
    const inside = zones.filter((z) => x >= z.x - slack && x <= z.x + z.width + slack && y >= z.y - slack && y <= z.y + z.height + slack);
    const far = (z: TouchZone) => (z.id === 'wheel' ? Infinity : Math.hypot(x - z.x - z.width / 2, y - z.y - z.height / 2));
    return inside.sort((a, b) => far(a) - far(b))[0];
  }
}

/** Degrees the machine is turned like a wheel for full lock, and those that count as holding it straight. */
const TILT_LOCK = 24;
const TILT_SLACK = 2;

/**
 * -1..1 from how the machine is held: `beta` and `gamma` as in `DeviceOrientationEvent`, and `turned` the angle of the screen as in
 * `screen.orientation`. Goes by which way is down along the picture, so it works held upright and lying flat.
 */
export function tiltSteer(beta: number, gamma: number, turned: number): number {
  const [b, g, a] = [beta, gamma, turned].map((d) => (d * Math.PI) / 180);
  // Gravity along the right-hand side of the picture. The machine's own right is that of the picture turned back by `turned`.
  const down = [Math.cos(b) * Math.sin(g), -Math.sin(b)];
  const right = [Math.cos(a), -Math.sin(a)];
  const tilt = (Math.asin(Math.min(1, Math.max(-1, down[0] * right[0] + down[1] * right[1]))) * 180) / Math.PI;
  return Math.sign(tilt) * Math.min(1, Math.max(0, (Math.abs(tilt) - TILT_SLACK) / (TILT_LOCK - TILT_SLACK)));
}
