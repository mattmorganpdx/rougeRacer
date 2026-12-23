import { describe, expect, it } from 'vitest';
import { createCar, stepCar } from '../car/physics';
import { comet } from '../car/specs';
import type { CarInput } from '../car/types';
import { buildTrack } from '../track/build';
import { type Action, DEFAULT_BINDINGS, PAD } from './bindings';
import { Input, type InputOptions, type Pad } from './input';
import { rampSteer, stickCurve, triggerCurve } from './input-curves';

const DT = 1 / 60;

interface PadState {
  x?: number;
  y?: number;
  buttons?: Record<number, number>;
  mapping?: GamepadMappingType;
}

function pad({ x = 0, y = 0, buttons = {}, mapping = 'standard' }: PadState = {}): Pad {
  return {
    mapping,
    axes: [x, y, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ value: buttons[i] ?? 0, pressed: (buttons[i] ?? 0) > 0.1 })),
  };
}

function setup(options: Pick<InputOptions, 'bindings' | 'reserved'> = {}) {
  const target = new EventTarget();
  const slots: (Pad | null)[] = [null, null, null, null];
  const input = new Input({ target, pads: () => slots, ...options });
  const key = (type: 'keydown' | 'keyup', code: string, repeat = false) =>
    target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, repeat }));
  return {
    slots,
    input,
    down: (code: string, repeat = false) => key('keydown', code, repeat),
    up: (code: string) => key('keyup', code),
    blur: () => target.dispatchEvent(new Event('blur')),
    /** Read for `steps` steps and return the last frame. */
    read(steps = 1) {
      for (let i = 1; i < steps; i++) input.read(DT);
      return input.read(DT);
    },
  };
}

describe('curves', () => {
  it('ignores stick drift, reaches full lock early and is finer near the centre', () => {
    expect(stickCurve(0.15)).toBe(0);
    expect(stickCurve(0.95)).toBe(1);
    expect(stickCurve(1)).toBe(1);
    expect(stickCurve(0.55)).toBeCloseTo(0.354, 3);
  });

  it('leaves triggers linear past a small deadzone', () => {
    expect(triggerCurve(0.05)).toBe(0);
    expect(triggerCurve(0.525)).toBeCloseTo(0.5);
    expect(triggerCurve(1)).toBe(1);
  });
});

describe('rampSteer', () => {
  const stepsTo = (from: number, target: number) => {
    let steer = from;
    let steps = 0;
    while (Math.abs(steer - target) > 1e-9 && steps < 100) {
      steer = rampSteer(steer, target, DT);
      steps++;
    }
    return steps;
  };

  it('is faster to centre than to lock', () => {
    expect(stepsTo(0, 1)).toBe(6);
    expect(stepsTo(1, 0)).toBe(4);
    expect(stepsTo(-1, 0)).toBe(4);
  });

  it('unwinds at the centring speed, then winds on, when reversed', () => {
    // 0.1 takes 1/160 s to unwind; the remaining 1/60 - 1/160 s winds on at 10 per second.
    expect(rampSteer(0.1, -1, DT)).toBeCloseTo(-(DT - 1 / 160) * 10);
    expect(stepsTo(1, -1)).toBeLessThan(stepsTo(1, 0) + stepsTo(0, -1) + 1);
  });

  it('stops at a partial target from either side', () => {
    expect(stepsTo(0, 0.5)).toBeLessThan(100);
    expect(stepsTo(1, 0.5)).toBeLessThan(100);
  });
});

describe('default bindings', () => {
  const keyboard: [string, Action][] = Object.entries(DEFAULT_BINDINGS).flatMap(([action, { keys }]) =>
    keys.map((code): [string, Action] => [code, action as Action]),
  );

  const active = (frame: ReturnType<Input['read']>): Action[] => [
    ...(frame.car.steer < 0 ? (['left'] as const) : []),
    ...(frame.car.steer > 0 ? (['right'] as const) : []),
    ...(frame.car.throttle > 0 ? (['throttle'] as const) : []),
    ...(frame.car.brake > 0 ? (['brake'] as const) : []),
    ...(frame.car.showtime ? (['showtime'] as const) : []),
    ...(frame.car.shift === 1 ? (['shiftUp'] as const) : []),
    ...(frame.car.shift === -1 ? (['shiftDown'] as const) : []),
    ...(frame.car.trick ? (['trick'] as const) : []),
    ...(['confirm', 'pause', 'back', 'retry', 'up', 'down', 'transmission', 'next', 'options', 'camera', 'mute'] as const).filter((action) => frame.pressed[action]),
  ];

  it.each(keyboard)('key %s triggers %s', (code, action) => {
    const t = setup();
    t.down(code);
    expect(active(t.read())).toContain(action);
  });

  // GDD §3.4, spelled out so that a change to the table has to be deliberate.
  it.each<[string, PadState, Action[]]>([
    ['stick left', { x: -1 }, ['left']],
    ['stick right', { x: 1 }, ['right']],
    ['d-pad left', { buttons: { 14: 1 } }, ['left']],
    ['d-pad right', { buttons: { 15: 1 } }, ['right']],
    ['stick up', { y: -1 }, ['up']],
    ['stick down', { y: 1 }, ['down']],
    ['d-pad up', { buttons: { 12: 1 } }, ['up']],
    ['d-pad down', { buttons: { 13: 1 } }, ['down']],
    ['RT', { buttons: { 7: 1 } }, ['throttle']],
    ['A', { buttons: { 0: 1 } }, ['throttle', 'confirm']],
    ['LT', { buttons: { 6: 1 } }, ['brake']],
    ['X', { buttons: { 2: 1 } }, ['brake', 'next']],
    ['B', { buttons: { 1: 1 } }, ['showtime']],
    ['RB', { buttons: { 5: 1 } }, ['shiftUp']],
    ['LB', { buttons: { 4: 1 } }, ['shiftDown']],
    ['Start', { buttons: { 9: 1 } }, ['pause']],
    ['right stick pressed', { buttons: { 11: 1 } }, ['camera']],
    ['View', { buttons: { 8: 1 } }, ['back']],
    ['Y', { buttons: { 3: 1 } }, ['trick', 'retry', 'transmission']],
  ])('pad %s', (_name, state, actions) => {
    const t = setup();
    t.slots[0] = pad(state);
    expect(active(t.read())).toEqual(actions);
  });

  it('can be replaced, including after a round trip through JSON', () => {
    const bindings = { ...DEFAULT_BINDINGS, throttle: { keys: ['KeyI'], pad: [PAD.B] } };
    const t = setup({ bindings: JSON.parse(JSON.stringify(bindings)) });
    t.down('ArrowUp');
    expect(t.read().car.throttle).toBe(0);
    t.down('KeyI');
    expect(t.read().car.throttle).toBe(1);
  });
});

describe('driving', () => {
  it('ramps keys and d-pad but passes the stick straight through', () => {
    const t = setup();
    t.down('ArrowRight');
    expect(t.read().car.steer).toBeCloseTo(1 / 6);
    expect(t.read(5).car.steer).toBeCloseTo(1);
    t.up('ArrowRight');
    expect(t.read(4).car.steer).toBeCloseTo(0);
    t.slots[0] = pad({ buttons: { 14: 1 } });
    expect(t.read().car.steer).toBeCloseTo(-1 / 6);
    t.slots[0] = pad({ x: 1 });
    expect(t.read().car.steer).toBe(1);
  });

  it('cancels opposite keys and reads triggers as analog', () => {
    const t = setup();
    t.down('ArrowLeft');
    t.down('KeyD');
    t.slots[0] = pad({ buttons: { 7: 0.525, 6: 0.05 } });
    expect(t.read(10).car).toMatchObject({ steer: 0, throttle: expect.closeTo(0.5), brake: 0 });
  });

  it('counts every press of a key, even two between one read and the next', () => {
    const t = setup();
    for (let i = 0; i < 2; i++) {
      t.down('ArrowDown');
      t.up('ArrowDown');
    }
    t.down('ArrowRight');
    expect(t.read().pressed).toMatchObject({ down: true, right: true });
    expect(t.read().pressed).toMatchObject({ down: true, right: false });
    expect(t.read().pressed.down).toBe(false);
  });

  it('lets go of everything on blur', () => {
    const t = setup();
    t.down('ArrowUp');
    t.down('Enter');
    t.blur();
    const frame = t.read();
    expect(frame.car.throttle).toBe(0);
    expect(frame.pressed.confirm).toBe(false);
  });
});

describe('pads coming and going', () => {
  it('takes the strongest of several pads, in any slot', () => {
    const t = setup();
    t.slots[1] = pad({ x: 0.05 });
    t.slots[3] = pad({ x: -1, buttons: { 7: 1 } });
    expect(t.read().car).toMatchObject({ steer: -1, throttle: 1 });
  });

  it('releases the controls when a pad is unplugged mid-corner', () => {
    const t = setup();
    t.slots[0] = pad({ x: 1, buttons: { 7: 1 } });
    t.read();
    t.slots[0] = null;
    expect(t.read().car).toMatchObject({ steer: 0, throttle: 0 });
  });

  it('ignores devices without the standard mapping and pads with missing parts', () => {
    const t = setup();
    t.slots[0] = pad({ x: 1, buttons: { 0: 1 }, mapping: '' });
    t.slots[1] = { mapping: 'standard', axes: [], buttons: [] };
    const frame = t.read();
    expect(frame.car).toEqual({ steer: 0, throttle: 0, brake: 0, showtime: false, shift: 0, trick: false });
    expect(frame.pressed.confirm).toBe(false);
  });

  it('works where the Gamepad API does not exist', () => {
    const input = new Input({ target: new EventTarget() });
    expect(input.read(DT).car.throttle).toBe(0);
  });
});

describe('menu actions', () => {
  it('fires once per key press, ignoring auto-repeat', () => {
    const t = setup();
    t.down('Escape');
    expect(t.read().pressed.pause).toBe(true);
    t.down('Escape', true);
    expect(t.read().pressed.pause).toBe(false);
    t.up('Escape');
    t.down('Escape');
    expect(t.read().pressed.pause).toBe(true);
  });

  it('keeps a key tapped between two reads', () => {
    const t = setup();
    t.down('Enter');
    t.up('Enter');
    expect(t.read().pressed.confirm).toBe(true);
    expect(t.read().pressed.confirm).toBe(false);
  });

  it('fires once per pad press', () => {
    const t = setup();
    const start = pad({ buttons: { 9: 1 } });
    t.slots[0] = start;
    expect(t.read().pressed.pause).toBe(true);
    expect(t.read(30).pressed.pause).toBe(false);
    t.slots[0] = pad();
    t.read();
    t.slots[0] = start;
    expect(t.read().pressed.pause).toBe(true);
  });
});

describe('changing gear', () => {
  it('happens on one step per press, however long it is held', () => {
    const t = setup();
    t.down('KeyE');
    expect(t.read().car.shift).toBe(1);
    t.down('KeyE', true);
    expect(t.read().car.shift).toBe(0);
    t.up('KeyE');
    t.slots[0] = pad({ buttons: { 4: 1 } });
    expect(t.read().car.shift).toBe(-1);
    expect(t.read(30).car.shift).toBe(0);
  });

  it('does nothing for both at once', () => {
    const t = setup();
    t.down('KeyE');
    t.down('KeyQ');
    expect(t.read().car.shift).toBe(0);
  });

  it('shares no key with anything else', () => {
    for (const mine of ['shiftUp', 'shiftDown', 'transmission'] as const) {
      const others = Object.entries(DEFAULT_BINDINGS).filter(([action]) => action !== mine);
      for (const key of DEFAULT_BINDINGS[mine].keys) expect(others.flatMap(([, { keys }]) => keys)).not.toContain(key);
    }
  });
});

describe('moving a highlight', () => {
  it('counts one press per push of a key or the stick, while still steering', () => {
    const t = setup();
    t.down('ArrowRight');
    const first = t.read();
    expect(first.pressed).toMatchObject({ right: true, left: false });
    expect(first.car.steer).toBeGreaterThan(0);
    expect(t.read().pressed.right).toBe(false);
    t.up('ArrowRight');
    t.slots[0] = pad({ x: -1 });
    expect(t.read().pressed.left).toBe(true);
    expect(t.read(30).pressed.left).toBe(false);
  });

  it('does not count a stick wavering round the threshold as several', () => {
    const t = setup();
    let presses = 0;
    for (const x of [0.5, 0.6, 0.7, 0.78, 0.8, 0.75, 0.7, 0.8, 0.74, 0.82]) {
      t.slots[0] = pad({ x });
      if (t.read().pressed.right) presses++;
    }
    expect(presses).toBe(1);
  });
});

describe('moving a highlight both ways', () => {
  const directions = ['left', 'right', 'up', 'down'] as const;
  /** Every press reported while the stick goes through these places. */
  const presses = (path: [x: number, y: number][]) => {
    const t = setup();
    return path.flatMap(([x, y]) => {
      t.slots[0] = pad({ x, y });
      const { pressed } = t.read();
      return directions.filter((d) => pressed[d]);
    });
  };

  it('takes a push that is not quite straight for the way it mostly goes', () => {
    expect(presses([[-0.9, 0.7], [-1, 0.8]])).toEqual(['left']);
    expect(presses([[0.7, 0.8], [0.7, 0.95]])).toEqual(['down']);
    expect(presses([[0.8, 0.8]])).toEqual(['right']);
  });

  it('does not flicker on a diagonal', () => {
    expect(presses([[0.8, 0.79], [0.79, 0.8], [0.8, 0.79], [0.78, 0.81], [0.81, 0.78]])).toEqual(['right', 'down']);
  });

  it('turns the car on a diagonal all the same', () => {
    const t = setup();
    t.slots[0] = pad({ x: 0.8, y: -0.9 });
    const { car, pressed } = t.read();
    expect(pressed).toMatchObject({ up: true, right: false });
    expect(car.steer).toBeGreaterThan(0);
    expect(car.throttle).toBe(0);
  });
});

describe('last-used device', () => {
  it('follows whichever was pressed last, ignoring a pad that is only plugged in', () => {
    const t = setup();
    t.slots[0] = pad({ x: 0.1 });
    t.read();
    expect(t.input.device).toBe('keyboard');
    t.slots[0] = pad({ x: 0.9 });
    t.read();
    expect(t.input.device).toBe('pad');
    t.slots[0] = pad();
    t.read();
    expect(t.input.device).toBe('pad');
    t.down('ArrowUp');
    expect(t.input.device).toBe('keyboard');
  });
});

describe('drifting from the keyboard', () => {
  const track = buildTrack({
    id: 'test',
    name: 'Test', theme: '', song: '',
    laps: 1,
    defaultWidth: 1600,
    startTime: 60,
    checkpointBonus: 0,
    checkpoints: [],
    nodes: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1000 },
      { x: 0, y: 0, z: 2000 },
      { x: 1000, y: 0, z: 2500 },
      { x: 1000, y: 0, z: -500 },
      { x: 0, y: 0, z: -500 },
    ],
  });

  /** Steps from pressing steer (as the throttle goes back on after a lift) to the drift, and the angle half a second in. */
  function drift(read: () => CarInput) {
    const car = createCar(track, 20);
    car.vx = Math.sin(car.heading) * 45;
    car.vz = Math.cos(car.heading) * 45;
    car.speed = 45;
    stepCar(car, { throttle: 0, brake: 0, steer: 0, showtime: false }, comet, track, DT);
    let entry = -1;
    for (let i = 0; i < 30; i++) {
      stepCar(car, read(), comet, track, DT);
      if (car.drifting && entry < 0) entry = i;
    }
    return { entry, angle: car.driftAngle };
  }

  it('starts within 50 ms of snapped steering and reaches nearly the same angle', () => {
    const t = setup();
    t.down('ArrowUp');
    t.down('ArrowRight');
    const ramped = drift(() => t.read().car);
    const snapped = drift(() => ({ throttle: 1, brake: 0, steer: 1, showtime: false }));
    expect(snapped.entry).toBe(0);
    expect(ramped.entry).toBeGreaterThanOrEqual(0);
    expect(ramped.entry * DT).toBeLessThanOrEqual(0.05);
    expect(ramped.angle / snapped.angle).toBeGreaterThan(0.9);
  });
});

describe('asking for a control', () => {
  const asked = () => {
    const t = setup();
    const got: unknown[] = [];
    return { ...t, got, ask: (device: 'keys' | 'pad') => t.input.ask(device, (control) => got.push(control)) };
  };

  it('gets the next key, which then does nothing else', () => {
    const t = asked();
    t.down('ArrowUp');
    t.ask('keys');
    expect(t.read().car.throttle).toBe(0);
    t.down('Enter');
    expect(t.got).toEqual(['Enter']);
    expect(t.read().pressed.confirm).toBe(false);
    t.up('Enter');
    t.down('Enter');
    expect(t.read().pressed.confirm).toBe(true);
    expect(t.got).toHaveLength(1);
  });

  it('gets nothing by way of Escape, and turns down keys that are spoken for', () => {
    const t = asked();
    t.ask('keys');
    for (const code of ['Tab', 'F5', 'MetaLeft']) t.down(code);
    expect(t.got).toEqual([]);
    t.down('Escape');
    expect(t.got).toEqual([null]);
    expect(t.read().pressed.pause).toBe(false);
  });

  it('gets a pad button or half a stick, but not one that was down already', () => {
    const t = asked();
    t.slots[0] = pad({ buttons: { 0: 1 } });
    t.read();
    t.ask('pad');
    t.down('KeyJ');
    t.read(3);
    expect(t.got).toEqual([]);
    t.slots[0] = pad({ buttons: { 0: 1, 9: 1 } });
    expect(t.read().pressed.pause).toBe(false);
    expect(t.got).toEqual([PAD.START]);
    // Still down, and still not a press.
    expect(t.read().pressed.pause).toBe(false);
    t.slots[0] = pad();
    t.read();
    t.ask('pad');
    t.read();
    t.slots[0] = pad({ y: -1 });
    t.read();
    expect(t.got).toEqual([PAD.START, PAD.STICK_UP]);
  });

  it('can be called off', () => {
    const t = asked();
    t.ask('keys')();
    t.down('KeyR');
    expect(t.got).toEqual([]);
    expect(t.read().pressed.retry).toBe(true);
  });
});

it('leaves a key alone that the browser has a use for', () => {
  const t = setup({ reserved: ({ code }) => code === 'Enter' });
  t.down('Enter');
  t.down('KeyN');
  expect(t.read().pressed).toMatchObject({ confirm: false, next: true });
});

it('forgets a key that has done its job until it is pressed again', () => {
  const t = setup();
  t.down('Space');
  t.down('ArrowUp');
  expect(t.read().car.showtime).toBe(true);
  t.input.spend('confirm');
  t.down('Space', true);
  expect(t.read().car).toMatchObject({ showtime: false, throttle: 1 });
  t.up('Space');
  t.down('Space');
  expect(t.read().car.showtime).toBe(true);
});

it('goes by other bindings from the moment it is given them', () => {
  const t = setup();
  t.input.bindings = { ...DEFAULT_BINDINGS, throttle: { keys: ['KeyI'], pad: [] } };
  t.down('KeyI');
  expect(t.read().car.throttle).toBe(1);
});
