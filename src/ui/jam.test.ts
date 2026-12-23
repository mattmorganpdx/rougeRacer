import { describe, expect, it } from 'vitest';
import { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import { TRICKS } from '../race/tricks';
import { garble, Jam, lost } from './jam';
import { TRICK_TEXT } from './trick-text';

describe('the jammer', () => {
  const setup = () => {
    const bus = new EventBus();
    const game = { player: { id: 'glim' }, race: { elapsed: 0 }, hazards: [{ kind: 'feedback', decoyed: false }] };
    const jam = new Jam(bus, game as unknown as GameView);
    return { bus, game, tick: (calm = false) => jam.tick(game as unknown as GameView, calm) };
  };
  const caught = { id: 'feedback', by: 'cortina', who: 'glim', result: 'hit' } as const;

  it('scrambles the HUD from when it catches the player until it is over', () => {
    const { bus, tick } = setup();
    expect(tick()).toBeNull();
    bus.emit('trickResult', { ...caught, who: 'kit' });
    bus.emit('trickResult', { ...caught, result: 'dodged' });
    expect(tick()).toBeNull();
    bus.emit('trickResult', caught);
    expect(tick()).not.toBeNull();
    bus.emit('trick', { id: 'feedback', by: 'cortina', target: 'glim', phase: 'end', at: 0 });
    expect(tick()).toBeNull();
  });

  it('is over at once when a hologram takes it, or the race starts again', () => {
    const { bus, game, tick } = setup();
    bus.emit('trickResult', caught);
    game.hazards[0].decoyed = true;
    expect(tick()).toBeNull();
    game.hazards[0].decoyed = false;
    bus.emit('gridReset', { player: 'glim' });
    expect(tick()).toBeNull();
  });

  it('does not flicker for somebody who has asked for less of that', () => {
    const { bus, game, tick } = setup();
    bus.emit('trickResult', caught);
    const seen = (calm: boolean) => new Set(Array.from({ length: 60 }, (_, i) => ((game.race.elapsed = i / 20), tick(calm))));
    expect(seen(false).size).toBeGreaterThan(10);
    expect(seen(true).size).toBe(1);
  });

  it('leaves nothing legible, in the space there was', () => {
    for (let tick = 0; tick < 50; tick++) {
      expect(garble('CORTINA 1.2s', tick)).toMatch(/^[^\w\s]{7} [^\w\s]{4}$/);
      const { x, y } = lost(tick % 9, tick);
      for (const v of [x, y]) expect(v >= 0 && v < 1).toBe(true);
    }
  });
});

it('has words for every trick that can be aimed at the player, short enough for a small window', () => {
  for (const [id, { name, warn, result }] of Object.entries(TRICK_TEXT)) {
    expect(name.length, id).toBeLessThanOrEqual(9);
    if ('answers' in TRICKS[id as keyof typeof TRICKS]) continue;
    for (const text of [...warn, ...Object.values(result)]) expect(text, id).not.toBe('');
    expect(warn.join(' ').length, id).toBeLessThanOrEqual(43);
  }
});
