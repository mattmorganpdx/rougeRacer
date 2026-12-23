import { describe, expect, it } from 'vitest';
import { ACTIONS, type BindingDevice, type Bindings, bindingsFrom, clashes, DEFAULT_BINDINGS, PAD, rebind } from './bindings';

/** Every pair that would go off at the same time. */
const allClashes = (bindings: Bindings) =>
  ACTIONS.flatMap((action) => (['keys', 'pad'] as BindingDevice[]).flatMap((device) => bindings[action][device].flatMap((control) => clashes(bindings, action, device, control).map((other) => `${action} ${other}`))));

describe('clashes', () => {
  it('there are none to begin with', () => {
    expect(allClashes(DEFAULT_BINDINGS)).toEqual([]);
  });

  it('are only between things that can be done in the same place', () => {
    expect(clashes(DEFAULT_BINDINGS, 'trick', 'keys', 'Space')).toEqual(['showtime']);
    expect(clashes(DEFAULT_BINDINGS, 'next', 'keys', 'Space')).toEqual(['confirm']);
    expect(clashes(DEFAULT_BINDINGS, 'trick', 'keys', 'KeyR')).toEqual([]);
    expect(clashes(DEFAULT_BINDINGS, 'mute', 'pad', PAD.A)).toEqual(['throttle', 'confirm']);
  });
});

describe('rebind', () => {
  it('takes a free key', () => {
    const { bindings, moved } = rebind(DEFAULT_BINDINGS, 'throttle', 'keys', 1, 'KeyI')!;
    expect(bindings.throttle).toEqual({ keys: ['ArrowUp', 'KeyI'], pad: DEFAULT_BINDINGS.throttle.pad });
    expect(moved).toEqual([]);
    expect(DEFAULT_BINDINGS.throttle.keys).toEqual(['ArrowUp', 'KeyW']);
  });

  it('adds a second one', () => {
    expect(rebind(DEFAULT_BINDINGS, 'trick', 'keys', 1, 'KeyG')!.bindings.trick.keys).toEqual(['KeyF', 'KeyG']);
  });

  it('swaps with whoever has it', () => {
    const { bindings, moved } = rebind(DEFAULT_BINDINGS, 'showtime', 'keys', 0, 'KeyF')!;
    expect([bindings.showtime.keys, bindings.trick.keys, moved]).toEqual([['KeyF'], ['Space'], ['trick']]);
    expect(allClashes(bindings)).toEqual([]);
  });

  it('gives nobody a key that is no good to them', () => {
    // Confirm cannot have the up arrow in exchange, which is Up on the same screens. It has Enter left.
    const { bindings, moved } = rebind(DEFAULT_BINDINGS, 'next', 'keys', 1, 'Space')!;
    expect([bindings.next.keys, bindings.confirm.keys, moved]).toEqual([['KeyN', 'Space'], ['Enter'], ['confirm']]);
  });

  it('leaves nobody without', () => {
    expect(rebind(DEFAULT_BINDINGS, 'throttle', 'keys', 2, 'KeyF')).toBeNull();
  });

  it('changes round the two of one action', () => {
    expect(rebind(DEFAULT_BINDINGS, 'left', 'keys', 0, 'KeyA')!.bindings.left.keys).toEqual(['KeyA', 'ArrowLeft']);
    expect(rebind(DEFAULT_BINDINGS, 'trick', 'keys', 1, 'KeyF')!.bindings.trick.keys).toEqual(['KeyF']);
  });

  it('works for half an axis and for buttons', () => {
    const { bindings, moved } = rebind(DEFAULT_BINDINGS, 'throttle', 'pad', 0, PAD.LT)!;
    expect([bindings.throttle.pad, bindings.brake.pad, moved]).toEqual([[PAD.LT, PAD.A], [PAD.RT, PAD.X], ['brake']]);
    expect(rebind(DEFAULT_BINDINGS, 'throttle', 'pad', 0, { axis: 3, direction: -1 })!.moved).toEqual([]);
  });

  it('never ends in a clash or with nothing, whatever is pressed', () => {
    const controls = { keys: [...new Set(ACTIONS.flatMap((a) => DEFAULT_BINDINGS[a].keys)), 'KeyZ'], pad: Object.values(PAD) };
    let bindings = DEFAULT_BINDINGS;
    let seed = 7;
    const roll = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let i = 0; i < 3000; i++) {
      const device = roll(2) ? 'keys' : 'pad';
      bindings = rebind(bindings, ACTIONS[roll(ACTIONS.length)], device, roll(2), controls[device][roll(controls[device].length)])?.bindings ?? bindings;
      expect(allClashes(bindings)).toEqual([]);
    }
    for (const action of ACTIONS) expect(bindings[action].keys.length).toBeGreaterThan(0);
  });
});

it('reads back what makes sense of what was saved', () => {
  const saved = { trick: { keys: ['KeyG'], pad: 'all' }, brake: { keys: [3], pad: [{ button: 1 }] }, fly: { keys: ['KeyX'] }, next: null };
  const bindings = bindingsFrom(JSON.parse(JSON.stringify(saved)));
  expect(bindings).toEqual({ ...DEFAULT_BINDINGS, trick: { keys: ['KeyG'], pad: [PAD.Y] }, brake: { keys: DEFAULT_BINDINGS.brake.keys, pad: [{ button: 1 }] } });
});
