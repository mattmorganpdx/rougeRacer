import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus, type GamePhase } from '../core/events';
import { findDriver, rivalsOf, ROSTER } from '../race/roster';
import { venueTrack } from '../track/tracks';
import { Commentary } from './commentary';
import { linesFor, loadLines } from './lines';
import { BAND_LINES } from './lines-bands';
import { PLAYER_LINES } from './lines-players';
import { PRESENCE_LINES } from './lines-presence';
import { seeded } from './seeded';
import { type TimedEvent, transcribe } from './transcript';
import type { McBank, McCaption } from './types';

await loadLines();

const RIVALS = rivalsOf('glim');
const LINES = linesFor('glim');

const DT = 1 / 60;

describe('Commentary', () => {
  let bus: EventBus;
  let mc: Commentary;
  let heard: McCaption[];

  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) mc.update(DT);
  };
  const categories = () => heard.map((c) => c.category).filter((c, i, a) => c !== a[i - 1]);
  const lap = (n: number, best = false, final = false) => bus.emit('lap', { lap: n, lapTime: 60, best, fastest: best, final });
  const startRace = () => {
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
  };

  beforeEach(() => {
    bus = new EventBus();
    mc = new Commentary(bus, { random: seeded(7) });
    heard = [];
    mc.onCaption((c) => c && heard.push(c));
  });

  it('chats on the title screen, with pauses, and stops when the race begins', () => {
    run(2.5);
    expect(mc.current).toBeNull();
    run(1);
    expect(mc.current?.category).toBe('titleIdle');
    run(30);
    expect(heard.length).toBeGreaterThan(2);
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    expect(mc.current).toBeNull();
    heard = [];
    run(30);
    expect(heard).toEqual([]);
  });

  it('introduces a ghost, says how it went after the flag, and in a replay has said it all', () => {
    bus.emit('gridReset', { player: 'glim', rivals: [] });
    bus.emit('ghostReady', { kind: 'staff', driver: 'kit', seconds: 180 });
    bus.emit('phase', { phase: 'countdown', previous: 'venue' });
    bus.emit('countdown', { n: 3 });
    expect(mc.current?.slot).toBe('countdown.ghost');
    run(3);
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('raceStart', {});
    run(20);
    heard = [];
    bus.emit('raceFinish', { totalTime: 179, bestLap: 59, record: false, position: 1, total: 1 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('ghostResult', { kind: 'staff', driver: 'kit', seconds: -1, unlocked: true });
    run(25);
    expect(categories()).toEqual(['finish', 'ghostBeaten', 'ghostNew']);
    heard = [];
    bus.emit('gridReset', { player: 'glim', rivals: RIVALS.map((r) => r.id) });
    bus.emit('phase', { phase: 'replay', previous: 'results' });
    bus.emit('wallHit', { speed: 20 });
    bus.emit('checkpoint', { index: 0, bonus: 20 });
    run(10);
    expect(heard).toEqual([]);
    // Nobody to be seen through on the next grid.
    bus.emit('gridReset', { player: 'glim', rivals: [] });
    bus.emit('phase', { phase: 'countdown', previous: 'results' });
    bus.emit('countdown', { n: 3 });
    expect(mc.current?.slot).not.toBe('countdown.ghost');
  });

  it('introduces the venue once the highlight has come to rest on it, over whatever was being said, and then goes back to chatting', () => {
    const track = venueTrack('neon-boardwalk', 'night');
    run(3.5);
    expect(mc.current?.category).toBe('titleIdle');
    heard = [];
    bus.emit('phase', { phase: 'venue', previous: 'select' });
    for (let i = 0; i < 5; i++) {
      bus.emit('gridReset', { player: 'glim' });
      bus.emit('venueSelected', { venue: 'neon-boardwalk', variant: 'night', track });
      run(0.8);
    }
    expect(heard).toEqual([]);
    run(0.4);
    expect(mc.current?.category).toBe('venueIntro');
    run(30);
    expect(categories().slice(0, 2)).toEqual(['venueIntro', 'titleIdle']);
    expect(categories().filter((c) => c === 'venueIntro')).toHaveLength(1);
  });

  it('introduces the venue remembered from the last visit, and says nothing where there is nothing to say', () => {
    const quiet = new Commentary(bus, { random: seeded(7), venue: 'nowhere' });
    const known = new Commentary(bus, { random: seeded(7), venue: 'neon-boardwalk' });
    bus.emit('phase', { phase: 'venue', previous: 'select' });
    for (let i = 0; i < 90; i++) for (const c of [quiet, known]) c.update(DT);
    expect(quiet.current).toBeNull();
    expect(known.current?.category).toBe('venueIntro');
  });

  it('calls the final lap by the length of the race at the venue picked', () => {
    const { def, ...track } = venueTrack('neon-boardwalk');
    bus.emit('venueSelected', { venue: 'neon-boardwalk', variant: 'standard', track: { ...track, def: { ...def, laps: 5 } } });
    startRace();
    lap(2);
    run(10);
    expect(categories()).toEqual(['lapComplete']);
    heard = [];
    lap(4);
    run(10);
    expect(categories()).toEqual(['finalLap']);
  });

  it('chats on the select screen too, once the highlight has come to rest', () => {
    bus.emit('phase', { phase: 'select', previous: 'title' });
    for (let i = 0; i < 10; i++) {
      bus.emit('gridReset', { player: i % 2 ? 'glim' : 'kit' });
      bus.emit('driverSelected', { id: i % 2 ? 'glim' : 'kit' });
      run(1);
    }
    expect(heard).toEqual([]);
    run(3);
    expect(mc.current?.category).toBe('titleIdle');
  });

  it('holds its tongue while the liveries go by', () => {
    bus.emit('phase', { phase: 'select', previous: 'title' });
    for (let i = 0; i < 10; i++) {
      bus.emit('gridReset', { player: 'glim' });
      bus.emit('liverySelected', { driver: 'glim', livery: i % 2 ? 'house' : 'tour', locked: false });
      run(1);
    }
    expect(heard).toEqual([]);
    run(3);
    expect(mc.current?.category).toBe('titleIdle');
  });

  it('gets to a new livery after the result and the record, by name, and to the best of two', () => {
    startRace();
    bus.emit('raceFinish', { totalTime: 190, bestLap: 62, record: true, position: 1, total: 9 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('unlock', { driver: 'glim', livery: 'tour' });
    bus.emit('unlock', { driver: 'glim', livery: 'encore' });
    run(30);
    expect(categories().at(-1)).toBe('unlock');
    expect(categories().filter((c) => c === 'unlock')).toHaveLength(1);
    const said = heard.filter((c) => c.category === 'unlock').map((c) => c.text).join(' ');
    expect(said).toContain('Hologram');
    expect(said).not.toContain('After Hours');
  });

  it('forgets a new livery if the player is off again at once', () => {
    startRace();
    bus.emit('raceFinish', { totalTime: 190, bestLap: 62, record: false, position: 5, total: 9 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('unlock', { driver: 'glim', livery: 'tour' });
    run(1);
    bus.emit('gridReset', { player: 'glim' });
    run(30);
    expect(categories()).not.toContain('unlock');
  });

  it('calls the countdown once, then the start cuts in', () => {
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    for (const n of [3, 2, 1]) {
      bus.emit('countdown', { n });
      run(1);
    }
    bus.emit('countdown', { n: 0 });
    bus.emit('raceStart', {});
    expect(categories()).toEqual(['countdown', 'raceStart']);
    expect(mc.current?.category).toBe('raceStart');
  });

  it('plays an exchange in order, keeping the first card up during the reply', () => {
    const line = { who: 'rex' as const, text: 'Ready?' };
    const reply = { who: 'synthia' as const, text: 'Always.' };
    mc = new Commentary(bus, { lines: { ...LINES, checkpoint: [[line, reply]] } });
    startRace();
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    expect(mc.current).toMatchObject(line);
    expect(mc.card('rex')).toMatchObject({ shown: 0, active: true });
    expect(mc.card('synthia')).toBeNull();
    run(1);
    expect(mc.current).toMatchObject(reply);
    expect(mc.card('rex')).toMatchObject({ text: 'Ready?', shown: 6, active: false });
    expect(mc.card('synthia')).toMatchObject({ text: 'Always.', active: true });
    run(3);
    expect(mc.current).toBeNull();
    expect(mc.card('rex')).toBeNull();
  });

  it('lets a finish cut off a checkpoint, and nothing cut off the finish', () => {
    startRace();
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    run(0.2);
    lap(3, false, true);
    bus.emit('raceFinish', { totalTime: 180, bestLap: 60, record: false, position: 1, total: 1 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('checkpoint', { index: 1, bonus: 25 });
    run(20);
    expect(categories()).toEqual(['checkpoint', 'finish']);
  });

  it('distinguishes a record finish, and still speaks if results come first', () => {
    startRace();
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('raceFinish', { totalTime: 170, bestLap: 55, record: true, position: 1, total: 1 });
    expect(mc.current?.category).toBe('newRecord');
  });

  it('makes lesser cues wait their turn, and drops chatter that went stale', () => {
    startRace();
    run(1);
    bus.emit('glamFull', {});
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    bus.emit('wallHit', { speed: 12 });
    expect(mc.current?.category).toBe('glamFull');
    run(12);
    expect(categories()).not.toContain('wallHit');
  });

  it('gives the floor to the highest-priority cue waiting', () => {
    const short = [[{ who: 'rex' as const, text: 'Hi' }]];
    mc = new Commentary(bus, { lines: { ...LINES, glamFull: short, checkpoint: short, showtime: short } });
    mc.onCaption((c) => c && heard.push(c));
    startRace();
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    run(0.3);
    bus.emit('glamFull', {});
    bus.emit('showtimeStart', {});
    run(5);
    expect(categories()).toEqual(['checkpoint', 'showtime']);
  });

  it('drops the glam-full prompt the moment Showtime fires', () => {
    startRace();
    bus.emit('glamFull', {});
    run(0.3);
    bus.emit('showtimeStart', {});
    expect(mc.current?.category).toBe('showtime');
  });

  it('calls the best lap first and then the final lap', () => {
    startRace();
    lap(1);
    expect(mc.current?.category).toBe('lapComplete');
    run(10);
    lap(2, true);
    run(12);
    expect(categories()).toEqual(['lapComplete', 'bestLap', 'finalLap']);
  });

  it('calls a first lap that beats a record from an earlier race', () => {
    startRace();
    lap(1, true);
    run(12);
    expect(categories()).toEqual(['bestLap']);
  });

  it('remarks on the first drift once a race, and on long drifts', () => {
    startRace();
    bus.emit('driftStart', {});
    run(0.4);
    expect(heard).toEqual([]);
    run(0.2);
    expect(mc.current?.category).toBe('firstDrift');
    bus.emit('driftEnd', { duration: 0.6 });
    run(15);
    bus.emit('driftStart', {});
    run(2.4);
    expect(categories()).toEqual(['firstDrift']);
    run(0.2);
    expect(categories()).toEqual(['firstDrift', 'longDrift']);
  });

  it.each([
    ['before', () => ['driftEnd', 'wallHit']],
    ['after', () => ['wallHit', 'driftEnd']],
  ])('spots a drift ended by a wall when driftEnd arrives %s the hit', (_, order) => {
    startRace();
    bus.emit('driftStart', {});
    run(0.3);
    for (const e of order()) {
      if (e === 'driftEnd') bus.emit('driftEnd', { duration: 0.3 });
      else bus.emit('wallHit', { speed: 12 });
    }
    expect(mc.current?.category).toBe('driftWall');
  });

  it('does not nag: light brushes are ignored and wall remarks share a cooldown', () => {
    startRace();
    bus.emit('wallHit', { speed: 3.5 });
    expect(mc.current).toBeNull();
    for (let i = 0; i < 80; i++) {
      bus.emit('wallHit', { speed: 12 });
      run(0.1);
    }
    expect(categories()).toEqual(['wallHit']);
    expect(new Set(heard.map((c) => c.id)).size).toBeLessThanOrEqual(2);
  });

  it('plays every beat before repeating, and never the same one twice running', () => {
    startRace();
    const firsts: string[] = [];
    mc.onCaption((c) => {
      if (c && LINES.checkpoint.some((b) => b[0].text === c.text)) firsts.push(c.text);
    });
    for (let i = 0; i < LINES.checkpoint.length * 5; i++) {
      bus.emit('checkpoint', { index: 0, bonus: 25 });
      run(8);
    }
    const n = LINES.checkpoint.length;
    expect(firsts).toHaveLength(n * 5);
    expect(new Set(firsts.slice(0, n)).size).toBe(n);
    expect(firsts.some((t, i) => t === firsts[i - 1])).toBe(false);
  });

  it('holds its place while paused, and forgets the race on restart', () => {
    startRace();
    bus.emit('raceStart', {});
    run(0.5);
    const before = mc.card(mc.current!.who);
    bus.emit('phase', { phase: 'paused', previous: 'racing' });
    run(20);
    expect(mc.card(mc.current!.who)).toEqual(before);
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'paused' });
    expect(mc.current).toBeNull();
    bus.emit('countdown', { n: 3 });
    expect(mc.current?.category).toBe('countdown');
  });

  it('resumes a paused countdown without starting over', () => {
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    bus.emit('countdown', { n: 3 });
    run(0.5);
    const id = mc.current?.id;
    bus.emit('phase', { phase: 'paused', previous: 'countdown' });
    bus.emit('phase', { phase: 'countdown', previous: 'paused' });
    expect(mc.current?.id).toBe(id);
  });

  it('calls low time, then drops the worry when a checkpoint adds seconds', () => {
    startRace();
    bus.emit('lowTime', { remaining: 10 });
    run(0.5);
    expect(mc.current?.category).toBe('lowTime');
    bus.emit('checkpoint', { index: 0, bonus: 25 });
    expect(mc.current?.category).toBe('checkpoint');
    bus.emit('timeUp', {});
    expect(mc.current?.category).toBe('timeUp');
  });

  it('works before any phase has been announced', () => {
    lap(1);
    expect(mc.current?.category).toBe('lapComplete');
  });

  it('is repeatable for a given seed', () => {
    const play = () => {
      const b = new EventBus();
      const c = new Commentary(b, { random: seeded(42) });
      const texts: string[] = [];
      c.onCaption((l) => l && texts.push(l.text));
      for (let i = 0; i < 60 * 60; i++) c.update(DT);
      return texts;
    };
    expect(play()).toEqual(play());
    expect(play().length).toBeGreaterThan(5);
  });
});

describe('Commentary on the field', () => {
  let bus: EventBus;
  let mc: Commentary;
  let heard: McCaption[];

  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) mc.update(DT);
  };
  const categories = () => heard.map((c) => c.category).filter((c, i, a) => c !== a[i - 1]);
  const place = (position: number, previous: number, rival: string | null = null) =>
    bus.emit('position', { position, previous, total: 9, rival });
  const hit = (a: string, b: string, speed = 10, by: string | null = b) => bus.emit('contact', { a, b, speed, by });
  const finish = (position: number, record = false) => {
    bus.emit('raceFinish', { totalTime: 180, bestLap: 60, record, position, total: 9 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
  };
  const grid = (previous: GamePhase, player = 'glim') => {
    bus.emit('gridReset', { player });
    bus.emit('phase', { phase: 'countdown', previous });
    bus.emit('countdown', { n: 3 });
    run(3);
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('raceStart', {});
  };
  /** The sets drawn from since the last call. */
  const slots = (): string[] => {
    const found = [...new Set(heard.map((c) => c.slot))];
    heard = [];
    return found;
  };

  beforeEach(() => {
    bus = new EventBus();
    mc = new Commentary(bus, { random: seeded(7), total: 9 });
    heard = [];
    mc.onCaption((c) => c && heard.push(c));
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
  });

  it('introduces a new driver, then the field on a fresh grid, and neither again on a retry', () => {
    grid('title');
    expect(slots()).toEqual(['countdown.pick', 'raceStart.field']);
    grid('select');
    expect(slots()).toEqual(['countdown.grid', 'raceStart.field']);
    for (const from of ['results', 'paused'] as const) {
      grid(from);
      expect(slots()).toEqual(['countdown.retry', 'raceStart']);
    }
    grid('title');
    expect(slots()).toEqual(['countdown.grid', 'raceStart.field']);
  });

  it('introduces whoever the highlight came to rest on, once, and nobody it passed on the way', () => {
    grid('select');
    slots();
    bus.emit('phase', { phase: 'select', previous: 'results' });
    for (const id of ['kit', 'azure', 'shay', 'rev', 'razz']) {
      bus.emit('gridReset', { player: id });
      bus.emit('driverSelected', { id });
      run(0.3);
    }
    expect(heard).toEqual([]);
    grid('select', 'razz');
    expect(slots()).toEqual(['countdown.pick', 'raceStart.field']);
    // There and back again is no change of driver.
    bus.emit('phase', { phase: 'select', previous: 'results' });
    bus.emit('gridReset', { player: 'moxie' });
    grid('select', 'razz');
    expect(slots()).toEqual(['countdown.grid', 'raceStart.field']);
  });

  it('is not fooled into a retry by pausing the countdown', () => {
    bus.emit('gridReset', { player: 'glim' });
    bus.emit('phase', { phase: 'countdown', previous: 'title' });
    bus.emit('phase', { phase: 'paused', previous: 'countdown' });
    bus.emit('phase', { phase: 'countdown', previous: 'paused' });
    bus.emit('raceStart', {});
    expect(slots()).toEqual(['raceStart.field']);
  });

  it.each(RIVALS.map((r) => r.id))('has something to say about passing %s, and being passed', (id) => {
    place(6, 7, id);
    run(10);
    expect(slots()).toEqual([`overtake.${id}`]);
    place(7, 6, id);
    run(10);
    expect(slots()).toEqual([`overtaken.${id}`]);
  });

  it('falls back to general lines when it cannot name one rival', () => {
    place(6, 8);
    run(10);
    expect(slots()).toEqual(['overtake']);
    place(8, 6);
    run(10);
    expect(slots()).toEqual(['overtaken']);
    place(7, 8, 'a stranger');
    run(10);
    expect(slots()).toEqual(['overtake']);
  });

  it('waits for a fight to settle and reports how it ended', () => {
    place(7, 8, 'squall');
    run(0.5);
    place(8, 7, 'squall');
    run(0.5);
    place(7, 8, 'squall');
    run(0.5);
    place(6, 7, 'shay');
    run(0.9);
    expect(heard).toEqual([]);
    run(10);
    expect(slots()).toEqual(['overtake.shay']);
  });

  it('says nothing about a fight that changed nothing', () => {
    place(7, 8, 'squall');
    run(0.5);
    place(8, 7, 'squall');
    run(10);
    expect(heard).toEqual([]);
  });

  it('withdraws news that is overtaken before it airs', () => {
    bus.emit('checkpoint', { index: 0, bonus: 21 });
    place(7, 8, 'kit');
    run(1.2);
    expect(mc.current?.category).toBe('checkpoint');
    place(8, 7, 'kit');
    run(12);
    expect(categories()).toEqual(['checkpoint']);
  });

  it('calls the landmarks, but the top three only once', () => {
    const steps: [number, number, string][] = [
      [3, 4, 'topThree'], [1, 3, 'lead'], [2, 1, 'leadLost'], [4, 2, 'overtaken'], [3, 4, 'overtake'], [9, 3, 'lastPlace'],
    ];
    for (const [to, from, category] of steps) {
      heard = [];
      place(to, from);
      run(16);
      expect(categories()).toEqual([category]);
    }
  });

  it('boos when it is a Misfire who takes the lead', () => {
    place(2, 1, 'razz');
    run(10);
    expect(slots()).toEqual(['leadLost.misfires']);
    place(1, 2, 'razz');
    run(20);
    heard = [];
    place(2, 1, 'azure');
    run(10);
    expect(slots()).toEqual(['leadLost']);
  });

  it.each([
    ['glamFull', () => bus.emit('glamFull', {})],
    ['showtime', () => bus.emit('showtimeStart', {})],
    ['lowTime', () => bus.emit('lowTime', { remaining: 10 })],
    ['firstDrift', () => (bus.emit('driftStart', {}), run(0.6))],
  ])('lets %s cut off talk about the field', (category, teach) => {
    place(1, 2, 'razz');
    run(1.2);
    expect(mc.current?.category).toBe('lead');
    teach();
    expect(mc.current?.category).toBe(category);
  });

  it('lets no talk about the field cut off a lesson, or jump the queue ahead of one', () => {
    bus.emit('glamFull', {});
    place(1, 2, 'razz');
    hit('glim', 'moxie');
    bus.emit('racerFinish', { id: 'azure', position: 1, time: 170 });
    run(1.2);
    expect(mc.current?.category).toBe('glamFull');
    bus.emit('showtimeStart', {});
    expect(mc.current?.category).toBe('showtime');
  });

  it('remarks on hard contact with the player, by name and speed', () => {
    hit('moxie', 'rev');
    hit('glim', 'moxie', 3);
    expect(mc.current).toBeNull();
    hit('glim', 'moxie', 10);
    run(6);
    expect(slots()).toEqual(['contact.moxie']);
    mc = new Commentary(bus, { total: 9, lines: { ...LINES, contact: [[{ who: 'synthia', text: '{rival}, {speed}.' }]] } });
    bus.emit('gridReset', { player: 'glim' });
    hit('glim', 'kit', 10);
    expect(mc.current?.text).toBe('Kit, 36 km/h.');
  });

  it('follows whoever is the player', () => {
    bus.emit('gridReset', { player: 'moxie' });
    hit('glim', 'kit', 10);
    bus.emit('racerFinish', { id: 'moxie', position: 1, time: 180 });
    expect(mc.current).toBeNull();
    hit('moxie', 'glim', 10, 'moxie');
    run(6);
    expect(slots()).toEqual(['contact.own']);
    place(6, 7, 'glim');
    run(20);
    expect(slots()).toEqual(['overtake.glim']);
  });

  it.each(ROSTER.map((d) => d.id))('sides with the Lumigrams and keeps to the right driver when the player is %s', (player) => {
    const texts = (bank: McBank) => Object.values(bank).flat(2).map((l) => l.text);
    const { band } = findDriver(player)!;
    const other = band === 'misfires' ? 'lumigrams' : 'misfires';
    const foreign = new Set([
      ...texts(BAND_LINES[other]),
      ...Object.entries(PLAYER_LINES).flatMap(([id, bank]) => (id === player ? [] : texts(bank))),
    ]);
    const own = new Set([...texts(BAND_LINES[band]), ...texts(PLAYER_LINES[player])]);
    const said: string[] = [];
    for (let seed = 0; seed < 20; seed++) {
      bus = new EventBus();
      mc = new Commentary(bus, { random: seeded(seed), total: 9 });
      // Slots that name a rival or a place fill them in, so compare only what is said word for word.
      mc.onCaption((c) => c && said.push(c.text));
      grid('select', player);
      run(6);
      bus.emit('wallHit', { speed: 12 });
      run(6);
      place(1, 2);
      run(8);
      bus.emit('showtimeStart', {});
      run(8);
      finish(1, true);
      run(16);
    }
    expect(said.length).toBeGreaterThan(100);
    expect(said.filter((t) => foreign.has(t))).toEqual([]);
    expect(said.filter((t) => own.has(t)).length).toBeGreaterThan(20);
  });

  it('mostly opens with lines about the driver, where there are any', () => {
    const own = new Set(PLAYER_LINES.azure.firstDrift!.map(([line]) => line.text));
    let count = 0;
    for (let seed = 0; seed < 100; seed++) {
      bus = new EventBus();
      mc = new Commentary(bus, { random: seeded(seed), total: 9 });
      bus.emit('gridReset', { player: 'azure' });
      bus.emit('driftStart', {});
      run(0.6);
      if (own.has(mc.current!.text)) count++;
    }
    expect(count).toBeGreaterThan(55);
    expect(count).toBeLessThan(90);
  });

  it('remembers what it has said through a look along the line-up', () => {
    const starts: string[] = [];
    for (let i = 0; i < LINES.firstDrift.length; i++) {
      for (const player of ['kit', 'azure', 'rev']) bus.emit('gridReset', { player });
      bus.emit('phase', { phase: 'countdown', previous: 'select' });
      bus.emit('phase', { phase: 'racing', previous: 'countdown' });
      heard = [];
      bus.emit('driftStart', {});
      run(0.6);
      starts.push(heard[0].text);
    }
    expect(new Set(starts).size).toBe(starts.length);
  });

  it('has Rex worry about Glim when she is the rival', () => {
    bus.emit('gridReset', { player: 'kit' });
    hit('kit', 'glim');
    run(20);
    expect(slots()).toEqual(['contact.glim']);
    bus.emit('racerFinish', { id: 'glim', position: 1, time: 180 });
    run(8);
    expect(slots()).toEqual(['rivalWin.glim']);
  });

  it('knows when it was the player who did the hitting', () => {
    hit('glim', 'moxie', 10, 'glim');
    run(20);
    expect(slots()).toEqual(['contact.own.misfires']);
    hit('glim', 'kit', 10, 'glim');
    run(20);
    expect(slots()).toEqual(['contact.own']);
    hit('glim', 'moxie', 10, null);
    run(20);
    expect(slots()).toEqual(['contact.moxie']);
  });

  it('only calls a personal best the fastest lap when no rival has been quicker', () => {
    const lap = (n: number, fastest: boolean) => bus.emit('lap', { lap: n, lapTime: 60, best: true, fastest, final: false });
    lap(1, false);
    run(20);
    expect(slots()).toEqual(['bestLap']);
    lap(1, true);
    run(20);
    expect(slots()).toEqual(['bestLap.fastest']);
  });

  it('has lines of its own for the Zingers: Rex takes no side about them', () => {
    hit('glim', 'ruckus', 10, 'glim');
    run(20);
    expect(slots()).toEqual(['contact.own.zingers']);
    hit('glim', 'velour', 10, 'velour');
    run(20);
    expect(slots()).toEqual(['contact.zingers']);
    bus.emit('racerFinish', { id: 'fugue', position: 1, time: 180 });
    run(8);
    expect(slots()).toEqual(['rivalWin.zingers']);
  });

  it('calls the winner home, then the odd one of the rest, but never the player', () => {
    bus.emit('racerFinish', { id: 'cortina', position: 1, time: 180 });
    run(8);
    expect(slots()).toEqual(['rivalWin.misfires']);
    bus.emit('racerFinish', { id: 'kit', position: 2, time: 188 });
    bus.emit('racerFinish', { id: 'rev', position: 3, time: 188 });
    run(6);
    expect(categories()).toEqual(['rivalHome']);
    expect(heard.length).toBeLessThanOrEqual(2);
    heard = [];
    run(10);
    bus.emit('racerFinish', { id: 'glim', position: 4, time: 200 });
    run(6);
    expect(heard).toEqual([]);
  });

  it.each([
    [1, 'win'],
    [2, 'podium'],
    [3, 'podium'],
    [5, 'midfield'],
    [9, 'last'],
  ])('has a send-off for finishing %i', (position, rank) => {
    place(position, position + 1, 'kit');
    finish(position);
    run(20);
    expect(slots()).toEqual([`finish.${rank}`]);
  });

  it('adds a record after the classification, without claiming nobody was quicker', () => {
    finish(1, true);
    run(20);
    expect(slots()).toEqual(['finish.win', 'newRecord']);
    grid('results');
    heard = [];
    finish(5, true);
    run(20);
    expect(slots()).toEqual(['finish.midfield', 'newRecord.beaten']);
  });

  it.each([
    [1, 'timeUp.podium'],
    [3, 'timeUp.podium'],
    [6, 'timeUp.midfield'],
    [9, 'timeUp.last'],
  ])('knows the place when time runs out in %i', (position, slot) => {
    if (position < 9) place(position, 9);
    bus.emit('timeUp', {});
    run(10);
    expect(slots()).toEqual([slot]);
  });

  it('never says the same thing about a rival twice running', () => {
    for (let i = 0; i < 12; i++) {
      place(6, 7, 'razz');
      run(10);
      place(7, 6, 'razz');
      run(10);
    }
    const texts = heard.map((c) => c.text);
    expect(texts.length).toBeGreaterThan(24);
    expect(texts.some((t, i) => texts.slice(Math.max(0, i - 4), i).includes(t))).toBe(false);
  });
});

describe('on tour', () => {
  let bus: EventBus;
  let mc: Commentary;
  let slots: string[];
  let texts: string[];
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) mc.update(1 / 60);
  };
  beforeEach(() => {
    bus = new EventBus();
    mc = new Commentary(bus, { random: seeded(3), total: 9, venue: 'neon-boardwalk' });
    [slots, texts] = [[], []];
    mc.onCaption((c) => {
      if (!c) return;
      slots.push(c.slot);
      texts.push(c.text);
    });
    bus.emit('gridReset', { player: 'kit' });
  });
  const hub = (rival: string | null) => {
    bus.emit('phase', { phase: 'tour', previous: 'results' });
    bus.emit('stopAnnounced', { stop: 1, rival });
  };
  const once = () => slots.filter((s, i) => s !== slots[i - 1]);

  it('welcomes the player to the hub, names the rival, and then introduces the venue', () => {
    hub('moxie');
    run(14);
    expect(once().slice(0, 2)).toEqual(['rivalNamed', 'venueIntro']);
    expect(texts.slice(0, 2).join()).toContain('Moxie');
  });

  it('has no rival to name before the first stop', () => {
    hub(null);
    run(1);
    expect(slots).toEqual(['tourHub']);
  });

  it('follows the result with the standings', () => {
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('raceFinish', { totalTime: 190, bestLap: 62, record: false, position: 2, total: 9 });
    bus.emit('phase', { phase: 'results', previous: 'racing' });
    bus.emit('stopFinished', { points: 9, standingsBefore: 4, standingsAfter: 2 });
    run(14);
    expect(once()).toEqual(['finish.podium', 'standings.up']);
    expect(texts.join()).toContain('second');
  });

  it('starts an encore as one', () => {
    bus.emit('encoreUsed', { left: 1 });
    bus.emit('gridReset', { player: 'kit' });
    bus.emit('phase', { phase: 'countdown', previous: 'results' });
    bus.emit('countdown', { n: 3 });
    expect(slots).toEqual(['countdown.encore']);
  });

  it.each([
    [{ place: 1, bandPlace: 1, cut: false }, 'tourWon'],
    [{ place: 4, bandPlace: 1, cut: false }, 'tourLost'],
    [{ place: 1, bandPlace: 1, cut: true }, 'tourLost.cut'],
  ])('has the last word on a tour that ends with %o', (end, slot) => {
    bus.emit('phase', { phase: 'tour', previous: 'results' });
    bus.emit('tourFinished', end);
    run(1);
    expect(slots).toEqual([slot]);
  });

  it('warns the player of a trick, over anything less urgent, and says what came of it', () => {
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('checkpoint', { index: 0, bonus: 20 });
    run(0.2);
    const cones = { id: 'cone-spill', by: 'moxie', target: 'kit', at: 100 } as const;
    bus.emit('trick', { ...cones, phase: 'warn' });
    run(0.2);
    bus.emit('trick', { ...cones, phase: 'active' });
    run(1);
    bus.emit('trickResult', { id: 'cone-spill', by: 'moxie', who: 'kit', result: 'hit' });
    run(8);
    expect(once()).toEqual(['checkpoint', 'trickWarn.cone-spill', 'trickHit.cone-spill']);
    expect(texts.join()).toContain('Moxie');
  });

  it('has something to say about the player doing one, instead of what came of it', () => {
    bus.emit('gridReset', { player: 'squall' });
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('trick', { id: 'slick', by: 'squall', target: 'rev', phase: 'warn', at: 100 });
    run(0.2);
    bus.emit('trick', { id: 'slick', by: 'squall', target: 'rev', phase: 'active', at: 100 });
    bus.emit('trickResult', { id: 'slick', by: 'squall', who: 'rev', result: 'hit' });
    run(8);
    expect(once()).toEqual(['trickOwn.slick']);
  });

  it('cuts its own warning short when SYNTHIA has the answer', () => {
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('trick', { id: 'slick', by: 'squall', target: 'kit', phase: 'warn', at: 100 });
    run(0.6);
    bus.emit('trick', { id: 'synthia-encore', by: 'kit', target: null, phase: 'active', at: 100 });
    bus.emit('trickResult', { id: 'slick', by: 'squall', who: 'kit', result: 'dodged' });
    run(1);
    expect(once()).toEqual(['trickWarn.slick', 'trickOwn.synthia-encore']);
  });

  it('leaves tricks on others alone', () => {
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });
    bus.emit('trick', { id: 'cone-spill', by: 'moxie', target: 'rev', phase: 'warn', at: 100 });
    bus.emit('trickResult', { id: 'cone-spill', by: 'moxie', who: 'rev', result: 'dodged' });
    run(3);
    expect(slots).toEqual([]);
  });

  it('only talks about who is there', () => {
    const [gag] = PRESENCE_LINES.glim.raceStart!;
    expect(linesFor('kit', true).raceStart).toContain(gag);
    expect(linesFor('kit', true, undefined, ['razz', 'moxie']).raceStart).not.toContain(gag);
  });
});

describe('a bonus stage', () => {
  const start: TimedEvent[] = [
    { t: 0, type: 'phase', payload: { phase: 'bonus', previous: 'results' } },
    { t: 0, type: 'bonusStart', payload: { stage: 'video-1', again: false } },
  ];
  const said = (events: TimedEvent[], tail?: number) => transcribe([...start, ...events], { total: 9, random: seeded(3) }, tail).map(({ slot, t }) => ({ slot, t }));

  it('is introduced at once, and then left to the music', () => {
    const lines = said([], 60);
    expect(new Set(lines.map((l) => l.slot))).toEqual(new Set(['videoIntro']));
    expect(lines[0].t).toBeLessThan(0.1);
  });

  it('has a word for a full combo, the drop and the grade, and for a long combo lost', () => {
    const slots = said([
      { t: 20, type: 'bonusComboLost', payload: { combo: 3 } },
      { t: 30, type: 'bonusDrop', payload: {} },
      { t: 40, type: 'bonusShowtime', payload: {} },
      { t: 50, type: 'bonusComboLost', payload: { combo: 20 } },
      { t: 60, type: 'bonusShowtime', payload: {} },
      { t: 75, type: 'bonusGraded', payload: { stage: 'video-1', grade: 'S', best: true, points: 3, encores: 1 } },
    ]).map((l) => l.slot);
    expect([...new Set(slots)]).toEqual(['videoIntro', 'videoDrop', 'videoCombo', 'videoMiss', 'videoGrade.s']);
    expect(slots.filter((s, i) => s === 'videoCombo' && slots[i - 1] !== s)).toHaveLength(1);
  });

  it.each([['A', 'videoGrade'], ['B', 'videoGrade'], ['C', 'videoGrade.c']] as const)('takes a %s as it should', (grade, slot) => {
    expect(said([{ t: 75, type: 'bonusGraded', payload: { stage: 'video-1', grade, best: false, points: 0, encores: 0 } }]).at(-1)?.slot).toBe(slot);
  });
});
