import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from '../race/records';
import { DEFAULT_BINDINGS, PAD } from './bindings';
import { EventBus } from './events';
import { CHOICES, MOST_TIMING, type OptionName, Options, OPTIONS_VERSION } from './options';

const KEY = 'rouge-racer:options';
const memory = (saved: Record<string, string> = {}): KeyValueStore & { saved: Record<string, string> } => ({
  saved,
  getItem: (key) => saved[key] ?? null,
  setItem: (key, value) => void (saved[key] = value),
});
const holding = (options: unknown) => memory({ [KEY]: JSON.stringify(options) });

describe('options', () => {
  it('go by what the browser says until the player says otherwise, and remember that', () => {
    const store = memory();
    expect([new Options(store).reducedFlashing, new Options(store, { reducedFlashing: true }).reducedFlashing]).toEqual([false, true]);
    const options = new Options(store, { reducedFlashing: true, highContrast: true });
    options.toggle('reducedFlashing');
    options.adjustTiming(30);
    options.adjustTiming(-10);
    options.cycle('story');
    expect(new Options(store, { reducedFlashing: true })).toMatchObject({ reducedFlashing: false, timing: 20, story: 'all' });
    // Not something the player has said, so it is not held on to.
    expect(new Options(store).highContrast).toBe(false);
  });

  it('stay within reason, and drop junk', () => {
    const options = new Options();
    options.adjustTiming(10_000);
    options.adjust('musicVolume', 3);
    options.adjust('captionBackground', -30);
    expect(options).toMatchObject({ timing: MOST_TIMING, musicVolume: 1, captionBackground: 0 });
    options.set({ timing: 5000, camera: 'sideways' as never });
    expect(options).toMatchObject({ timing: MOST_TIMING, camera: 'standard' });
    for (const junk of ['', 'null', '7', '{oops', '{"timing":9999,"reducedFlashing":"yes","story":"some","musicVolume":4,"bindings":7}']) {
      expect(new Options(memory({ [KEY]: junk }))).toMatchObject({ timing: 0, reducedFlashing: false, story: 'new', musicVolume: 1, bindings: DEFAULT_BINDINGS });
    }
  });

  it('go through the choices either way, and round', () => {
    const options = new Options();
    const seen = Array.from({ length: CHOICES.camera.length }, () => (options.cycle('camera'), options.camera));
    expect(seen).toEqual(['close', 'far', 'standard']);
    options.cycle('camera', -1);
    expect(options.camera).toBe('far');
  });

  it('steps volumes by tenths that add up', () => {
    const options = new Options();
    for (let i = 0; i < 7; i++) options.adjust('musicVolume', -1);
    expect(options.musicVolume).toBe(0.3);
  });

  it('say what has changed, once it has', () => {
    const bus = new EventBus();
    const heard: (readonly OptionName[])[] = [];
    const options = new Options(null, {}, bus);
    bus.on('optionsChanged', ({ changed }) => heard.push([...changed, options.units as never]));
    options.set({ units: 'mph', muted: false });
    options.set({ units: 'mph' });
    expect(heard).toEqual([['units', 'mph']]);
    options.reset('units');
    expect(heard.at(-1)).toEqual(['units', 'kmh']);
  });

  it('keep working without anywhere to put them', () => {
    const full: KeyValueStore = { getItem: () => null, setItem: () => { throw new Error('Quota'); } };
    const blocked: KeyValueStore = { getItem: () => { throw new Error('Blocked'); }, setItem: () => { throw new Error('Blocked'); } };
    for (const store of [null, full, blocked]) {
      const options = new Options(store);
      options.toggle('muted');
      expect(options.muted).toBe(true);
    }
  });

  it('save only the controls that have been changed', () => {
    const store = memory();
    const options = new Options(store);
    options.set({ bindings: { ...options.bindings, trick: { keys: ['KeyG'], pad: [PAD.Y] } } });
    expect(Object.keys(JSON.parse(store.saved[KEY]).bindings)).toEqual(['trick']);
    expect(new Options(store).bindings).toEqual({ ...DEFAULT_BINDINGS, trick: { keys: ['KeyG'], pad: [PAD.Y] } });
    options.reset('bindings');
    expect(new Options(store).bindings).toEqual(DEFAULT_BINDINGS);
  });
});

describe('options from before', () => {
  it('keep what the first version had', () => {
    const store = holding({ reducedFlashing: true, timing: -40, story: 'off' });
    expect(new Options(store)).toMatchObject({ reducedFlashing: true, timing: -40, story: 'off', reducedMotion: false });
  });

  it('take in the sound and the gearbox, which had places of their own', () => {
    const store = memory({ 'rouge-racer.audio': '{"volume":0.4,"muted":true}', 'rouge-racer:transmission': 'manual' });
    expect(new Options(store)).toMatchObject({ muted: true, musicVolume: 0.5, effectsVolume: 0.5, voiceVolume: 0.5, transmission: 'manual' });
    // As loud as it was.
    expect(new Options(memory({ 'rouge-racer.audio': '{"volume":0.8,"muted":false}' })).musicVolume).toBe(1);
    expect(new Options(memory({ 'rouge-racer.audio': '{oops', 'rouge-racer:transmission': 'sequential' }))).toMatchObject({ musicVolume: 1, transmission: 'automatic' });
  });

  it('are left alone once they are up to date', () => {
    const store = memory({ 'rouge-racer:transmission': 'manual' });
    const options = new Options(store);
    options.set({ transmission: 'automatic' });
    expect(JSON.parse(store.saved[KEY]).version).toBe(OPTIONS_VERSION);
    expect(new Options(store).transmission).toBe('automatic');
  });

  it('read what they can of a version still to come', () => {
    expect(new Options(holding({ version: 9, units: 'mph', camera: 'drone' }))).toMatchObject({ units: 'mph', camera: 'standard' });
  });
});
