import { type BonusStage, RESYNC } from '../bonus';
import type { EventBus, GamePhase } from '../core/events';
import type { Options } from '../core/options';
import { TOUR_RUN_UP, unlockMoment } from '../core/unlock-timing';
import type { McCaption, McLine } from '../mc/types';
import type { Racer } from '../race/racers';
import { TRICKS } from '../race/tricks';
import type { Track } from '../track/types';
import { engineStyle, inferThrottle } from './car-tone';
import { contactHit } from './contact-hit';
import { CREDITS, isIndoors, mixFor } from './mix';
import { PlaceCues } from './place-cues';
import { AudioRig } from './rig';
import { songFor } from './songs';
import { bandFor, hasTune } from './stage-cues';
import { type StingerName, finishStinger } from './stingers';
import { TRICK_CUES } from './trick-cues';
import type { Voices } from './voices';

const PUMP_MS = 30;
const WALL_HIT_GAP = 0.12;
/** Seconds between knocks: the player's own, and those overheard from the pack. */
const CONTACT_GAP = { own: 0.12, others: 0.3 };
/** A combo this long is missed when it is lost, and that sounds like a wall hit at this speed, m/s. */
const COMBO_LOST = { from: 8, thump: 3 };
/** Seconds. More than any sound card takes, but not more than some claim to. */
const MOST_LATENCY = 0.5;
/** How much of a change in it is believed each frame. */
const LATENCY_EASE = 0.02;
/** How long a browser may take to start the sound after a gesture. */
const WAKE_MS = 300;

/** Of the whole mix. */
const MASTER = 0.8;

/** What of `Options` there is to hear. */
export type SoundOptions = Pick<Options, 'timing' | 'muted' | 'musicVolume' | 'effectsVolume' | 'voiceVolume' | 'voices'>;

/** Connects the game to the sound graph: browser gestures, events in, and the per-frame car state. */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private rig: AudioRig | null = null;
  /** What is still to be done for the rig, one a frame: all in one go they would hold up the first key press. */
  private chores: (() => void)[] = [];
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
  private credits = false;
  private gestureAt = -Infinity;
  /** The bonus stage whose song this is. */
  private stage: BonusStage | null = null;
  /** When that song began, on the clock of the sound card. */
  private songFrom = 0;
  /** Seconds from sending a sound to hearing it, evened out: what the browser says goes up and down in steps. Null until it has said. */
  private latency: number | null = null;
  private hasRun = false;
  /** Fetched while the title is up, and made once there is something to talk with. Null for good if this browser cannot. */
  private Voices: typeof Voices | null = null;
  private voices: Voices | null = null;

  /** Takes its song from the track, and follows the player to other venues. */
  constructor(
    bus: EventBus,
    private track: Track,
    private options: SoundOptions,
  ) {
    // Browsers only allow sound after a gesture, and may take it away again, so keep listening.
    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, () => this.wake(true), true);
    // Hidden tabs get no frames and throttled timers: silence beats a stuck engine note.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend();
      else void this.ctx?.resume();
    });

    bus.on('optionsChanged', ({ changed }) => {
      this.applyVolumes();
      if (changed.includes('voices')) this.voices?.hush(this.now());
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
    bus.on('tourFinished', ({ place, cut }) => {
      this.raceOverAt = this.now() + TOUR_RUN_UP;
      this.sting(cut ? 'timeUp' : place === 1 ? 'tourWin' : place <= 3 ? 'podium' : 'finish');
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
    bus.on('trick', ({ id, by, target, phase }) => {
      const player = this.racers[0]?.id;
      const own = by === player && (phase === 'warn' || (phase === 'active' && 'answers' in TRICKS[id]));
      if (own || (phase === 'warn' && target === player)) this.sting(TRICK_CUES[id].cue);
    });
    bus.on('trickResult', ({ id, who, result }) => {
      if (!this.listening || who !== this.racers[0]?.id) return;
      const { thump } = TRICK_CUES[id];
      if (result === 'dodged') this.sting('trickDodged');
      else if (thump) this.rig?.wallHit(this.now(), thump);
    });
    bus.on('bonusGate', ({ result, lane }) => {
      if (this.listening && result !== 'miss') this.rig?.gate(this.now(), lane, result);
    });
    bus.on('bonusComboLost', ({ combo }) => {
      if (this.listening && combo >= COMBO_LOST.from) this.rig?.wallHit(this.now(), COMBO_LOST.thump);
    });
    bus.on('bonusShowtime', () => this.sting('showtime'));
    bus.on('bonusGraded', ({ grade }) => this.sting(grade === 'C' ? 'finish' : grade === 'B' ? 'podium' : 'win'));
    bus.on('wallHit', ({ speed }) => {
      const now = this.now();
      if (!this.listening || now - this.lastWallHit < WALL_HIT_GAP) return;
      this.lastWallHit = now;
      this.rig?.wallHit(now, speed);
    });
  }

  attachVoices(voices: typeof Voices): void {
    this.Voices = voices;
  }

  /** Seconds an MC takes to say this out loud; 0 if nobody would hear it, and it is only to be read. */
  speakingTime(line: McLine): number {
    return this.speakers()?.timeFor(line) ?? 0;
  }

  /** What an MC has just begun to say; null if they have fallen silent, or been cut off. */
  speak(caption: McCaption | null): void {
    const speakers = caption && this.speakers();
    if (speakers) speakers.say(this.now(), caption);
    else this.voices?.hush(this.now());
  }

  /** The MCs, if there is anybody to hear them: nothing that nobody hears is to push the music aside, or to hold up a caption. */
  private speakers(): Voices | null {
    const { rig, ctx, options } = this;
    if (!rig || ctx?.state !== 'running' || !options.voices || options.muted || options.voiceVolume === 0) return null;
    if (this.Voices && !this.voices) {
      try {
        this.voices = new this.Voices(ctx, rig);
      } catch (e) {
        console.info('The MCs stay silent here', e);
      }
      this.Voices = null;
    }
    return this.voices;
  }

  private setTrack(track: Track): void {
    this.track = track;
    this.rig?.setSong(this.now(), songFor(track.def));
  }

  /** Optional: the player's throttle, 0..1. Without it the engine note guesses from acceleration. */
  setThrottle(throttle: number): void {
    this.throttle = throttle;
  }

  /** Something a screen has done by itself. */
  cue(name: StingerName): void {
    this.sting(name);
  }

  setCredits(on: boolean): void {
    this.credits = on;
  }

  /** How far into its song what is heard of a bonus stage is right now, in seconds; null while there is nothing to go by. */
  get songTime(): number | null {
    if (!this.stage || this.ctx?.state !== 'running' || !this.rig?.musicPlaying) return null;
    return this.now() - this.songFrom - this.delay;
  }

  /** Seconds from sending a sound to the player hearing it, going by the browser and by what they have set. */
  private get delay(): number {
    return (this.latency ?? 0) + this.options.timing / 1000;
  }

  private measureLatency(): void {
    const { outputLatency = 0, baseLatency = 0 } = this.ctx!;
    const said = Math.min(MOST_LATENCY, outputLatency || baseLatency);
    this.latency = this.latency === null ? said : this.latency + (said - this.latency) * LATENCY_EASE;
  }

  /** The song of a bonus stage starts with it, stops while it is paused, and starts again from the right place if they drift too far apart. */
  private followStage(stage: BonusStage | null): void {
    const { rig } = this;
    if (!rig) return;
    const now = this.now();
    if (stage !== this.stage) {
      this.stage = stage;
      rig.stopMusic();
      rig.hold(now, false);
      rig.setBand(null);
      rig.setSong(now, songFor(stage?.track.def ?? this.track.def));
      if (!stage && this.phase !== 'countdown') rig.startMusic(now + 0.03);
    }
    if (!stage) return;
    if (this.phase === 'paused') {
      rig.stopMusic();
      return rig.hold(now, false);
    }
    if (this.ctx?.state === 'running') this.measureLatency();
    rig.setBand(bandFor(stage.layers));
    rig.hold(now, stage.holding);
    if (this.ctx?.state === 'running' && !(Math.abs((this.songTime ?? Infinity) - stage.time) < RESYNC)) {
      this.songFrom = now - stage.time - this.delay;
      rig.startMusic(this.songFrom);
    }
  }

  /** Called once per rendered frame with the whole field, player first (`GameView.racers`), and the bonus stage if there is one (`GameView.bonus`). */
  update(racers: readonly Readonly<Racer>[], bonus: BonusStage | null = null): void {
    this.racers = racers;
    this.followStage(bonus);
    const [{ car, spec }, ...rivals] = racers;
    if (Math.abs(car.speed) > 2) this.hasMoved = true;
    if (!this.rig) return;
    this.chores.shift()?.();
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
    this.rig.setMix(now, this.credits ? CREDITS : mixFor(phase, indoors, (bonus?.racer.car ?? car).showtime > 0, hasTune(bonus?.layers ?? 0)));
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
      ctx.addEventListener('statechange', () => {
        this.hasRun ||= ctx.state === 'running';
        // Taken away by a call or another app, not by us. It may be refused; the next key or tap asks again.
        if (this.hasRun && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) void ctx.resume().catch(() => {});
      });
      this.rig = new AudioRig(ctx, songFor(this.track.def), (chore) => this.chores.push(chore));
      this.applyVolumes();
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
    // The caption stays where it is until the race goes on, and by then the moment has gone.
    if (phase === 'paused') this.voices?.hush(this.now());
    if (phase === 'paused') this.sting('pause');
    else if (previous !== 'countdown' && previous !== 'racing') this.sting('confirm');

    if (phase === 'countdown') this.rig?.stopMusic();
    // A pause during the countdown stays silent; every other phase has music. That of a bonus stage is up to `followStage`.
    else if (phase !== 'paused' && phase !== 'bonus' && this.rig && !this.rig.musicPlaying) this.rig.startMusic(this.now() + 0.03);
  }

  private sting(name: StingerName): void {
    if (this.listening) this.rig?.sting(this.now(), name);
  }

  private applyVolumes(): void {
    const { muted, musicVolume, effectsVolume, voiceVolume } = this.options;
    this.rig?.setMaster(this.now(), muted ? 0 : MASTER);
    this.rig?.setVolumes(this.now(), { music: musicVolume, effects: effectsVolume, voice: voiceVolume });
  }
}
