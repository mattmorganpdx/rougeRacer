/** Turns an audio-clock time into the sequencer steps that must be scheduled now. Pure: the caller supplies the time. */
export class StepClock {
  private step = 0;
  private nextTime = 0;

  constructor(
    private readonly stepSeconds: number,
    /** How far ahead of the audio clock to schedule. Must outlast timer jitter and slow frames. */
    private readonly lookahead: number,
  ) {}

  /** Put step 0 at time `at`. */
  start(at: number): void {
    this.step = 0;
    this.nextTime = at;
  }

  /**
   * Steps that fall before `now + lookahead` and were not returned before. After a stall longer than the
   * lookahead, the missed steps are dropped so they don't all sound at once; the beat stays where it was.
   */
  due(now: number): { step: number; time: number }[] {
    if (this.nextTime < now) {
      const missed = Math.ceil((now - this.nextTime) / this.stepSeconds);
      this.step += missed;
      this.nextTime += missed * this.stepSeconds;
    }
    const out: { step: number; time: number }[] = [];
    while (this.nextTime < now + this.lookahead) {
      out.push({ step: this.step, time: this.nextTime });
      this.step++;
      this.nextTime += this.stepSeconds;
    }
    return out;
  }
}
