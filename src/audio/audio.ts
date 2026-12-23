import type { EventBus, GamePhase } from '../core/events';
import { unlockMoment } from '../core/unlock-timing';
import type { Racer } from '../race/racers';
import type { Track } from '../track/types';
import { engineStyle, inferThrottle } from './car-tone';
import { contactHit } from './contact-hit';
import { isIndoors, mixFor } from './mix';
import { PlaceCues } from './place-cues';
import { AudioRig } from './rig';
import { loadSettings, saveSettings } from './settings';
import { songFor } from './songs';
import { type StingerName, finishStinger } from './stingers';

const PUMP_MS = 30;
const WALL_HIT_GAP = 0.12;
/** A trick that lands on the player sounds like a wall hit at this speed, m/s. */
const TRICK_THUMP = 7;
/** Seconds between knocks: the player's own, and those overheard from the pack. */
const CONTACT_GAP = { own: 0.12, others: 0.3 };
/** How long a browser may take to start the sound after a gesture. */
const WAKE_MS = 300;

/** Connects the game to the sound graph: browser gestures, events in, and the per-frame car state. */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private rig: AudioRig | null = null;
  private settings = loadSettings();
  /** null until the first `phase` event; then the car moving is what tells racing from the title screen. */
  private phase: GamePhase | null = null;
  private hasMoved = false;
  private throttle: number | null = null;
  private inferredThrottle = 0;
  private lastSpeed = 0;
  private lastTime = 0;
  private lastWallHit = -1;
  private lastContact = { own: -1, others: -1 };
  /** As of the last frame, player first. */
  private racers: readonly Readonly<Racer>[] = [];
  private places = new PlaceCues();
  /** When to celebrate each livery earned in the race just finished. */
  private unlocks: number[] = [];
  private raceOverAt = 0;
  private gestureAt = -Infinity;
  private hasRun = false;

  /** Takes its song from the track, and follows the player to other venues. */
  constructor(
    bus: EventBus,
    private track: Track,
  ) {
    // Browsers only allow sound after a gesture, and may take it away again, so keep listening.
    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, () => this.wake(true), true);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.setMuted(!this.settings.muted);
    });
    // Hidden tabs get no frames and throttled timers: silence beats a stuck engine note.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend();
      else void this.ctx?.resume();
    });

    bus.on('phase', ({ phase, previous }) => this.onPhase(phase, previous));
    bus.on('countdown', ({ n }) => this.sting(n > 0 ? 'countdown' : 'go'));
    for (const moved of ['driverSelected', 'liverySelected'] as const) bus.on(moved, () => this.sting('move'));
    bus.on('venueSelected', ({ track }) => {
      this.setTrack(track);
      this.sting('move');
    });
    bus.on('raceStart', () => this.rig?.startMusic(this.now() + 0.03));
    bus.on('checkpoint', () => this.sting('checkpoint'));
    bus.on('lap', ({ best, final }) => {
      if (!final) this.sting(best ? 'bestLap' : 'lap');
    });
    bus.on('glamFull', () => this.sting('glamFull'));
    bus.on('showtimeStart', () => this.sting('showtime'));
    bus.on('lowTime', () => this.sting('lowTime'));
    bus.on('timeUp', () => this.sting('timeUp'));
    bus.on('raceFinish', ({ record, position, total }) => {
      this.sting(finishStinger(position, total));
      if (record) this.sting('record');
    });
    bus.on('unlock', () => {
      if (this.listening) this.unlocks.push(this.raceOverAt + unlockMoment(this.unlocks.length));
    });
    bus.on('gridReset', () => {
      this.places.reset();
      this.unlocks = [];
    });
    bus.on('position', (change) => {
      // One from before the browser allowed sound would play the moment it did.
      if (this.listening) this.places.moved(change);
    });
    bus.on('contact', (contact) => {
      const hit = this.listening && contactHit(contact, this.racers);
      if (!hit) return;
      const now = this.now();
      const whose = contact.a === this.racers[0].id ? 'own' : 'others';
      if (now - this.lastContact[whose] < CONTACT_GAP[whose]) return;
      this.lastContact[whose] = now;
      this.rig?.contact(now, hit);
    });
    bus.on('trick', ({ target, phase }) => {
      if (phase === 'warn' && target === this.racers[0]?.id) this.sting('trickWarn');
    });
    bus.on('trickResult', ({ who, result }) => {
      if (this.listening && result === 'hit' && who === this.racers[0]?.id) this.rig?.wallHit(this.now(), TRICK_THUMP);
    });
    bus.on('wallHit', ({ speed }) => {
      const now = this.now();
      if (!this.listening || now - this.lastWallHit < WALL_HIT_GAP) return;
      this.lastWallHit = now;
      this.rig?.wallHit(now, speed);
    });
  }

  private setTrack(track: Track): void {
    this.track = track;
    this.rig?.setSong(this.now(), songFor(track.def));
  }

  /** Optional: the player's throttle, 0..1. Without it the engine note guesses from acceleration. */
  setThrottle(throttle: number): void {
    this.throttle = throttle;
  }

  get muted(): boolean {
    return this.settings.muted;
  }

  setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.applySettings();
  }

  get volume(): number {
    return this.settings.volume;
  }

  /** 0..1, persisted. */
  setVolume(volume: number): void {
    this.settings.volume = Math.min(1, Math.max(0, volume));
    this.applySettings();
  }

  /** Called once per rendered frame with the whole field, player first (`GameView.racers`). */
  update(racers: readonly Readonly<Racer>[]): void {
    this.racers = racers;
    const [{ car, spec }, ...rivals] = racers;
    if (Math.abs(car.speed) > 2) this.hasMoved = true;
    if (!this.rig) return;
    const now = this.now();
    const dt = now - this.lastTime;
    if (dt > 0) {
      const target = inferThrottle((car.speed - this.lastSpeed) / dt, car);
      this.inferredThrottle += (target - this.inferredThrottle) * Math.min(1, dt * 8);
      this.lastSpeed = car.speed;
      this.lastTime = now;
    }

    const phase = this.phase ?? (this.hasMoved ? 'racing' : 'title');
    const indoors = isIndoors(this.track.def.zones, car.s / this.track.length);
    this.rig.setMix(now, mixFor(phase, indoors, car.showtime > 0));
    // Behind the results screen the car is rolling to a stop, whatever the player is still holding.
    const throttle = phase === 'results' ? 0 : (this.throttle ?? this.inferredThrottle);
    this.rig.updateCar(now, car, throttle, engineStyle(spec));
    this.rig.updateRivals(now, car, rivals);

    const cue = phase === 'racing' ? this.places.due(now) : null;
    if (cue && this.listening) this.rig.placeCue(now, cue);

    if (now >= this.unlocks[0]) {
      this.unlocks.shift();
      this.sting('unlock');
    }
  }

  private now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** Whether the browser has allowed sound yet. */
  get unlocked(): boolean {
    return this.ctx?.state === 'running' || this.hasRun;
  }

  /**
   * Ask the browser for sound. It only says yes after a gesture it recognises. A key or click always is; a gamepad
   * button is not one everywhere, so call this on pad presses too but expect to be refused.
   */
  wake(gesture = false): void {
    if (gesture) this.gestureAt = performance.now();
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      ctx.addEventListener('statechange', () => (this.hasRun ||= ctx.state === 'running'));
      this.rig = new AudioRig(ctx, songFor(this.track.def));
      this.rig.setMaster(0, this.masterLevel());
      if (this.phase !== 'countdown') this.rig.startMusic(0.1);
      setInterval(() => this.rig?.pump(this.now()), PUMP_MS);
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  /** Cues sent to a stopped clock would all sound at once when it starts, so allow only those the unlocking press set off. */
  private get listening(): boolean {
    return this.ctx?.state === 'running' || performance.now() - this.gestureAt < WAKE_MS;
  }

  private onPhase(phase: GamePhase, previous: GamePhase): void {
    this.phase = phase;
    if (phase === 'results') {
      this.places.reset();
      this.raceOverAt = this.now();
    }
    if (phase === 'paused') this.sting('pause');
    else if (previous !== 'countdown' && previous !== 'racing' && previous !== 'bonus') this.sting('confirm');

    if (phase === 'countdown') this.rig?.stopMusic();
    // A pause during the countdown stays silent; every other phase has music.
    else if (phase !== 'paused' && this.rig && !this.rig.musicPlaying) this.rig.startMusic(this.now() + 0.03);
  }

  private sting(name: StingerName): void {
    if (this.listening) this.rig?.sting(this.now(), name);
  }

  private masterLevel(): number {
    return this.settings.muted ? 0 : this.settings.volume;
  }

  private applySettings(): void {
    saveSettings(this.settings);
    this.rig?.setMaster(this.now(), this.masterLevel());
  }
}
