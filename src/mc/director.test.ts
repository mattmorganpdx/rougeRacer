import { beforeEach, expect, it, vi } from 'vitest';
import { EventBus } from '../core/events';
import { McDirector } from './director';
import { loadLines } from './lines';

vi.mock('./captions', () => ({
  CaptionCards: class {
    announce(): void {}
    show(): void {}
  },
}));
await loadLines();

const DT = 1 / 60;
let bus: EventBus;
let away: boolean;
let heard: (string | null)[];
let mc: McDirector;
const run = (seconds: number) => {
  for (let t = 0; t < seconds; t += DT) mc.update(DT);
};

beforeEach(() => {
  bus = new EventBus();
  away = false;
  heard = [];
  mc = new McDirector(bus, null as never, { random: () => 0.5, speaking: () => 5 }, () => away);
  mc.onCaption((c) => heard.push(c?.text ?? null));
  bus.emit('phase', { phase: 'tour', previous: 'results' });
});

it('stops the voices when something else has the screen, and does not start the line again', () => {
  bus.emit('stopAnnounced', { stop: 1, rival: 'razz' });
  run(0.3);
  const { text } = mc.current!;
  away = true;
  run(2);
  expect(heard).toEqual([text, null]);
  expect(mc.current!.duration).toBeLessThan(5);
  away = false;
  run(0.3);
  expect(mc.current!.text).toBe(text);
  expect(heard).toHaveLength(2);
});

it('keeps a line that comes up meanwhile until there is room for it', () => {
  away = true;
  run(1);
  bus.emit('stopAnnounced', { stop: 1, rival: 'razz' });
  run(3);
  expect(heard).toEqual([null]);
  away = false;
  run(DT);
  expect(heard).toEqual([null, mc.current!.text]);
  expect(mc.current!.duration).toBe(5);
});
