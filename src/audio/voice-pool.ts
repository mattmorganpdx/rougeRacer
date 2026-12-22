/** Seconds a voice takes to fall silent before someone else may have it. */
export const RELEASE = 0.12;
/** A car already sounding counts as this much of its distance, so two side by side do not trade a voice back and forth. */
const HOLD = 0.8;

export interface Slot {
  /** Whose sound this is, or was until the fade ends; null when free. */
  owner: string | null;
  /** False while fading out. */
  open: boolean;
}

export interface Candidate {
  id: string;
  distance: number;
}

/** Shares a few voices among many cars, nearest first. Pure: says who has which voice, makes no sound. */
export class VoicePool {
  private slots: (Slot & { freeAt: number })[];

  constructor(
    size: number,
    /** Candidates at or past this distance get nothing. */
    private readonly range: number,
  ) {
    this.slots = Array.from({ length: size }, () => ({ owner: null, open: false, freeAt: 0 }));
  }

  /**
   * One entry per voice, always in the same order. A voice never goes straight from one owner to another: it closes,
   * stays with the old owner for `RELEASE`, and only then opens for the new one.
   */
  update(now: number, candidates: readonly Candidate[]): readonly Readonly<Slot>[] {
    const { slots } = this;
    const sounding = new Set(slots.filter((s) => s.open).map((s) => s.owner));
    const rank = ({ id, distance }: Candidate) => distance * (sounding.has(id) ? HOLD : 1);
    const wanted = new Set(
      candidates
        .filter((c) => c.distance < this.range)
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, slots.length)
        .map((c) => c.id),
    );

    for (const slot of slots) {
      if (slot.owner === null) continue;
      if (wanted.delete(slot.owner)) {
        slot.open = true;
      } else if (slot.open) {
        slot.open = false;
        slot.freeAt = now + RELEASE;
      } else if (now >= slot.freeAt) {
        slot.owner = null;
      }
    }
    for (const id of wanted) {
      const free = slots.find((s) => s.owner === null);
      if (!free) break;
      free.owner = id;
      free.open = true;
    }
    return slots;
  }
}
