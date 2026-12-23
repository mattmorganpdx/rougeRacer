import { beforeEach, describe, expect, it } from 'vitest';
import { STEP } from './loop';
import { Input } from './input';
import { TouchControls, tiltSteer, type TouchZone, WHEEL_REACH } from './touch';

/** Two pads for steering at the bottom left, two pedals at the bottom right, and what goes above them, each 80 across with 10 between. */
const at = (id: TouchZone['id'], x: number, y: number): TouchZone => ({ id, x, y, width: 80, height: 80 });
const BUTTONS = [at('left', 10, 300), at('right', 100, 300), at('brake', 610, 300), at('throttle', 700, 300), at('showtime', 700, 210), at('trick', 610, 210), at('shiftUp', 100, 210)];
const WHEEL = [{ id: 'wheel', x: 0, y: 100, width: 400, height: 300 } as const, at('shiftUp', 100, 210), at('brake', 700, 300)];
const MIDDLE: Record<string, [number, number]> = { left: [50, 340], right: [140, 340], brake: [650, 340], throttle: [740, 340], showtime: [740, 250], trick: [650, 250], shiftUp: [140, 250], nowhere: [400, 200] };

let touch: TouchControls;
const down = (finger: number, on: string) => touch.down(finger, ...MIDDLE[on]);
const move = (finger: number, to: string) => touch.move(finger, ...MIDDLE[to]);
const held = () => [...touch.read().held].sort();
beforeEach(() => {
  touch = new TouchControls();
  touch.layOut(BUTTONS);
});

describe('buttons on the screen', () => {
  it('are held for as long as the finger is', () => {
    expect(down(1, 'throttle')).toBe(true);
    expect([held(), held()]).toEqual([['throttle'], ['throttle']]);
    touch.up(1);
    expect(held()).toEqual([]);
  });

  it('leave the rest of the screen alone', () => {
    expect(down(1, 'nowhere')).toBe(false);
    move(1, 'throttle');
    expect(held()).toEqual([]);
  });

  it('count a touch that is over before anybody has looked, once', () => {
    down(1, 'showtime');
    touch.up(1);
    expect([held(), held()]).toEqual([['showtime'], []]);
  });

  it('keep two fingers apart', () => {
    down(1, 'left');
    down(2, 'throttle');
    expect(held()).toEqual(['left', 'throttle']);
    // The thumb that steers strays right across the screen, on to the other's pedal and past it.
    move(1, 'throttle');
    expect(held()).toEqual(['throttle']);
    move(1, 'brake');
    expect(held()).toEqual(['throttle']);
    touch.up(2);
    expect(held()).toEqual([]);
    move(1, 'right');
    expect(held()).toEqual(['right']);
  });

  it('let a thumb slide from the gas to the brake and back', () => {
    down(1, 'throttle');
    held();
    move(1, 'brake');
    expect(held()).toEqual(['brake']);
    move(1, 'throttle');
    expect(held()).toEqual(['throttle']);
  });

  it('let go when it leaves, but not at the first pixel, and take it back', () => {
    down(1, 'throttle');
    held();
    touch.move(1, 795, 340);
    expect(held()).toEqual(['throttle']);
    move(1, 'nowhere');
    expect(held()).toEqual([]);
    move(1, 'throttle');
    expect(held()).toEqual(['throttle']);
  });

  it('do not go off when a thumb slides over them', () => {
    down(1, 'throttle');
    held();
    move(1, 'showtime');
    expect(held()).toEqual([]);
    move(1, 'trick');
    expect(touch.read().tapped.size).toBe(0);
  });

  it('fire once per touch, those that do', () => {
    down(1, 'trick');
    down(2, 'shiftUp');
    expect([...touch.read().tapped].sort()).toEqual(['shiftUp', 'trick']);
    expect(touch.read().tapped.size).toBe(0);
    move(1, 'nowhere');
    move(1, 'trick');
    expect(touch.read().tapped.size).toBe(0);
  });

  it('are all let go when the system takes over, and when they are gone', () => {
    down(1, 'left');
    down(2, 'throttle');
    touch.clear();
    expect(held()).toEqual([]);
    down(3, 'left');
    down(4, 'throttle');
    held();
    touch.layOut(WHEEL);
    expect(held()).toEqual([]);
    touch.up(3);
  });
});

describe('the wheel', () => {
  beforeEach(() => touch.layOut(WHEEL));

  it('steers by how far the finger has gone, wherever it came down', () => {
    expect(touch.read().wheel).toBeNull();
    touch.down(1, 200, 300);
    expect(touch.read().wheel).toBe(0);
    touch.move(1, 200 + WHEEL_REACH / 2, 250);
    expect(touch.read().wheel).toBeCloseTo(0.47, 1);
    touch.move(1, 200 - WHEEL_REACH, 250);
    expect(touch.read().wheel).toBe(-1);
    touch.up(1);
    expect(touch.read().wheel).toBeNull();
  });

  it('answers at once to turning back from beyond the end of it', () => {
    touch.down(1, 200, 300);
    touch.move(1, 380, 300);
    expect(touch.read().wheel).toBe(1);
    touch.move(1, 380 - WHEEL_REACH, 300);
    expect(touch.read().wheel).toBe(0);
  });

  it('is under the buttons, and not disturbed by them', () => {
    touch.down(1, 60, 200);
    touch.move(1, 60 + WHEEL_REACH, 200);
    down(2, 'shiftUp');
    down(3, 'throttle');
    const { wheel, tapped, held } = touch.read();
    expect([wheel, [...tapped], [...held]]).toEqual([1, ['shiftUp'], ['brake']]);
  });

  it('is let go when the finger is taken away, with a second one down', () => {
    touch.down(1, 200, 300);
    touch.move(1, 264, 300);
    touch.down(2, 740, 340);
    touch.up(1);
    const state = touch.read();
    expect([state.wheel, [...state.held]]).toEqual([null, ['brake']]);
  });
});

describe('tilting', () => {
  it('is like turning a wheel, whichever way up the machine is', () => {
    // Upright and held level.
    expect(tiltSteer(90, 0, 0)).toBeCloseTo(0);
    // On its left side, leant back by half, then with its left end up; and on the other side.
    expect(tiltSteer(0, -45, 90)).toBeCloseTo(0);
    expect(tiltSteer(13, -45, 90)).toBeCloseTo(0.5, 1);
    expect(tiltSteer(-30, -45, 90)).toBe(-1);
    expect(tiltSteer(-13, 45, 270)).toBeCloseTo(0.5, 1);
  });

  it('works flat on a table', () => {
    expect(tiltSteer(0, 0, 0)).toBeCloseTo(0);
    expect(tiltSteer(0, 13, 0)).toBeCloseTo(0.5, 1);
  });

  it('has some play in it', () => {
    expect(Math.abs(tiltSteer(1.5, -40, 90))).toBe(0);
  });
});

describe('fingers and the rest of the input', () => {
  const setup = () => {
    const target = new EventTarget();
    const input = new Input({ target, pads: () => [] });
    const send = (type: string, more: object) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), more));
    return { input, send };
  };

  it('drive as the same keys would', () => {
    const [keys, screen] = [setup(), setup()];
    screen.input.touches = touch;
    keys.send('keydown', { code: 'ArrowLeft' });
    keys.send('keydown', { code: 'ArrowUp' });
    down(1, 'left');
    down(2, 'throttle');
    for (let i = 0; i < 12; i++) {
      if (i === 8) {
        keys.send('keyup', { code: 'ArrowLeft' });
        touch.up(1);
      }
      expect(screen.input.read(STEP).car).toEqual(keys.input.read(STEP).car);
    }
  });

  it('are what the prompts go by from the first touch to the next key', () => {
    const { input, send } = setup();
    expect(input.device).toBe('keyboard');
    send('pointerdown', { pointerType: 'mouse' });
    expect(input.device).toBe('keyboard');
    send('pointerdown', { pointerType: 'touch' });
    expect(input.device).toBe('touch');
    send('keydown', { code: 'KeyA' });
    expect(input.device).toBe('keyboard');
  });

  it('come before tilting', () => {
    const { input } = setup();
    touch.layOut(WHEEL);
    input.touches = touch;
    input.tilt = 0.6;
    expect(input.read(STEP).car.steer).toBe(0.6);
    touch.down(1, 200, 300);
    expect(input.read(STEP).car.steer).toBe(0);
  });
});
