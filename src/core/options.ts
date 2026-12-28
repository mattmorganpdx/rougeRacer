import type { KeyValueStore } from '../race/records';
import { type Bindings, bindingsFrom, isUsual } from './bindings';
import type { EventBus } from './events';

const KEY = 'rouge-racer:options';
/** Of what is saved. Raise it when something that is already there changes its meaning, and add to `MIGRATIONS`; a new option needs neither. */
export const OPTIONS_VERSION = 2;
/** Milliseconds, either way. */
export const MOST_TIMING = 300;

export type Transmission = 'automatic' | 'manual';

/** What there is to choose from, in the order to go through it. */
export const CHOICES = {
  /** Which scenes are played backstage before a stop of the tour: all, those that have not been told on an earlier tour, or none. */
  story: ['new', 'all', 'off'],
  transmission: ['automatic', 'manual'],
  /** How much Rex and SYNTHIA have to say about a race: what matters, everything, or nothing. */
  commentary: ['highlights', 'full', 'off'],
  captionSize: ['normal', 'large', 'huge'],
  camera: ['standard', 'close', 'far'],
  replayCamera: ['tv', 'chase'],
  /** How much there is to draw. `auto` finds out what the machine can take. */
  quality: ['auto', 'high', 'medium', 'low'],
  units: ['kmh', 'mph'],
  steeringAssist: ['off', 'light', 'strong'],
  touchLayout: ['buttons', 'drag', 'tilt'],
} as const;
export type Choice = keyof typeof CHOICES;
export type StoryOption = (typeof CHOICES.story)[number];
export type CommentaryOption = (typeof CHOICES.commentary)[number];
export type CaptionSize = (typeof CHOICES.captionSize)[number];
export type CameraView = (typeof CHOICES.camera)[number];
export type ReplayCamera = (typeof CHOICES.replayCamera)[number];
export type QualityOption = (typeof CHOICES.quality)[number];
export type SpeedUnits = (typeof CHOICES.units)[number];
export type AssistLevel = (typeof CHOICES.steeringAssist)[number];
export type TouchLayout = (typeof CHOICES.touchLayout)[number];

export interface OptionValues {
  muted: boolean;
  /** 0..1 each. */
  musicVolume: number;
  effectsVolume: number;
  voiceVolume: number;
  /** Whether Rex and SYNTHIA are heard to talk, as opposed to only read. */
  voices: boolean;
  commentary: CommentaryOption;
  /** Milliseconds later than the machine says that music is heard, by headphones with a delay for example. Negative if it is earlier. */
  timing: number;

  /** No sudden changes of brightness, and nothing that blinks. */
  reducedFlashing: boolean;
  /** No camera shake, and nothing that swoops, zooms or slides across the screen. */
  reducedMotion: boolean;
  camera: CameraView;
  /** What a replay is seen from. */
  replayCamera: ReplayCamera;
  quality: QualityOption;

  captionSize: CaptionSize;
  /** 0..1, how solid what is behind the words of the MCs is. */
  captionBackground: number;
  /** The race HUD on solid black. */
  highContrast: boolean;
  /** Shapes, patterns and signs wherever a colour says something. */
  colourSafe: boolean;
  units: SpeedUnits;

  /** For the next grid: a race under way keeps the gearbox it started with. */
  transmission: Transmission;
  steeringAssist: AssistLevel;
  autoAccelerate: boolean;
  touchLayout: TouchLayout;
  /** All of them, those the player has changed included. Only the changes are saved. */
  bindings: Bindings;

  story: StoryOption;
}

export type OptionName = keyof OptionValues;
export type Switch = { [K in OptionName]: OptionValues[K] extends boolean ? K : never }[OptionName];
export type Level = 'musicVolume' | 'effectsVolume' | 'voiceVolume' | 'captionBackground';

/** An option until it is changed, and what a saved one is worth: undefined for junk. */
interface Rule<T> {
  first: T;
  read(saved: unknown): T | undefined;
}

const onOff = (first: boolean): Rule<boolean> => ({ first, read: (v) => (typeof v === 'boolean' ? v : undefined) });
const level = (first: number): Rule<number> => ({ first, read: (v) => (typeof v === 'number' && v >= 0 && v <= 1 ? tenth(v) : undefined) });
const oneOf = <K extends Choice>(name: K): Rule<OptionValues[K]> => {
  const all = CHOICES[name] as readonly unknown[];
  return { first: all[0] as OptionValues[K], read: (v) => (all.includes(v) ? (v as OptionValues[K]) : undefined) };
};
const tenth = (v: number) => Math.round(v * 10) / 10;

/** Every option there is. */
const RULES: { readonly [K in OptionName]: Rule<OptionValues[K]> } = {
  muted: onOff(false),
  musicVolume: level(1),
  effectsVolume: level(1),
  voiceVolume: level(1),
  voices: onOff(true),
  commentary: oneOf('commentary'),
  timing: { first: 0, read: (v) => (typeof v === 'number' && Math.abs(v) <= MOST_TIMING ? Math.round(v) : undefined) },
  reducedFlashing: onOff(false),
  reducedMotion: onOff(false),
  camera: oneOf('camera'),
  replayCamera: oneOf('replayCamera'),
  quality: oneOf('quality'),
  captionSize: oneOf('captionSize'),
  captionBackground: level(0.9),
  highContrast: onOff(false),
  colourSafe: onOff(false),
  units: oneOf('units'),
  transmission: oneOf('transmission'),
  steeringAssist: oneOf('steeringAssist'),
  autoAccelerate: onOff(false),
  touchLayout: oneOf('touchLayout'),
  bindings: { first: bindingsFrom(), read: (v) => (v && typeof v === 'object' ? bindingsFrom(v) : undefined) },
  story: oneOf('story'),
};
const NAMES = Object.keys(RULES) as OptionName[];

type Saved = Record<string, unknown>;

function parse(json: string | null | undefined): Saved {
  try {
    return Object(JSON.parse(json ?? '{}'));
  } catch {
    return {};
  }
}

/** What each version has to have done to it to become the next, from version 1 on. */
const MIGRATIONS: readonly ((saved: Saved, store: KeyValueStore) => Saved)[] = [
  // The sound and the gearbox were kept by themselves. There was one volume, of which 0.8 was as loud as it is now at 1.
  (saved, store) => {
    const { volume, muted } = parse(store.getItem('rouge-racer.audio'));
    const level = typeof volume === 'number' ? Math.min(1, Math.max(0, volume / 0.8)) : undefined;
    return { musicVolume: level, effectsVolume: level, voiceVolume: level, muted, transmission: store.getItem('rouge-racer:transmission'), ...saved };
  },
];

function load(store: KeyValueStore | null): Partial<OptionValues> {
  try {
    if (!store) return {};
    let saved = parse(store.getItem(KEY));
    const version = typeof saved.version === 'number' ? saved.version : 1;
    for (const migrate of MIGRATIONS.slice(version - 1)) saved = migrate(saved, store);
    return Object.fromEntries(NAMES.map((name) => [name, RULES[name].read(saved[name])]).filter(([, value]) => value !== undefined));
  } catch {
    // Blocked: as if for the first time.
    return {};
  }
}

const same = (a: unknown, b: unknown): boolean => a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));

export interface Options extends Readonly<OptionValues> {}

/**
 * What the player has set to suit their eyes, ears, hands and machine, remembered across visits. Read an option off it as a field, and
 * change it with `set`, which says so on the bus (`optionsChanged`). Keeps working in memory if the store is missing, full or blocked.
 */
export class Options {
  /** What the player has said, as opposed to what they have been given. Only this is saved. */
  private chosen: Partial<OptionValues>;

  /** `firstRun` is what goes until the player says otherwise, where that is not the usual: what the browser says they would like, for example. */
  constructor(
    private store: KeyValueStore | null = null,
    private firstRun: Partial<OptionValues> = {},
    private bus?: EventBus,
  ) {
    this.chosen = load(store);
    for (const name of NAMES) this.put(name, this.chosen[name] ?? this.usual(name));
  }

  set(changes: Partial<OptionValues>): void {
    const names = (Object.keys(changes) as OptionName[]).filter((name) => RULES[name].read(changes[name]) !== undefined);
    for (const name of names) this.chosen = { ...this.chosen, [name]: RULES[name].read(changes[name]) };
    this.apply(names);
  }

  toggle(name: Switch): void {
    this.set({ [name]: !this[name] });
  }

  /** The next choice, or the one before, round the end. */
  cycle(name: Choice, step = 1): void {
    const all = CHOICES[name] as readonly OptionValues[Choice][];
    this.set({ [name]: all[(all.indexOf(this[name]) + step + all.length) % all.length] });
  }

  /** Up or down by `steps` tenths. */
  adjust(name: Level, steps: number): void {
    this.set({ [name]: Math.min(1, Math.max(0, tenth(this[name] + steps / 10))) });
  }

  adjustTiming(by: number): void {
    this.set({ timing: Math.max(-MOST_TIMING, Math.min(MOST_TIMING, this.timing + by)) });
  }

  /** Back to how they were on the first visit. */
  reset(...names: OptionName[]): void {
    this.chosen = Object.fromEntries(Object.entries(this.chosen).filter(([name]) => !names.includes(name as OptionName)));
    this.apply(names);
  }

  private usual<K extends OptionName>(name: K): OptionValues[K] {
    return this.firstRun[name] ?? RULES[name].first;
  }

  private put(name: OptionName, value: unknown): void {
    (this as Record<string, unknown>)[name] = value;
  }

  private apply(names: readonly OptionName[]): void {
    const changed = names.filter((name) => !same(this[name], this.chosen[name] ?? this.usual(name)));
    for (const name of changed) this.put(name, this.chosen[name] ?? this.usual(name));
    this.save();
    if (changed.length > 0) this.bus?.emit('optionsChanged', { changed });
  }

  private save(): void {
    const { bindings } = this.chosen;
    // A control added to the game later has its usual keys for somebody who has only changed others.
    const moved = bindings && Object.fromEntries(Object.entries(bindings).filter(([action, binding]) => !isUsual(action as keyof Bindings, binding)));
    try {
      this.store?.setItem(KEY, JSON.stringify({ version: OPTIONS_VERSION, ...this.chosen, bindings: moved }));
    } catch {
      // Quota or privacy mode: the choice still stands for this session.
    }
  }
}
