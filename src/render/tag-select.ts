/** Most tags on screen at once. */
export const MAX_TAGS = 4;
/** Metres from the camera: a tag fades in between the first two and out between the last two. */
const FADE = [6.5, 9.5, 45, 75] as const;
/** A tag on screen counts as this much closer than it is, so two cars level with each other do not swap tags. */
const KEEP = 0.8;
/** Clear pixels wanted between two tags. */
const GAP = 1;

export interface TagCandidate {
  id: string;
  /** Pixels from the left and top: the point on screen the tag stands on. */
  x: number;
  y: number;
  /** Metres in front of the camera; negative behind it. */
  depth: number;
  /** Pixels across the tag, and across the car under it. */
  width: number;
  carWidth: number;
}

const ramp = (from: number, to: number, v: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** 0..1 by distance ahead of the camera. Nothing for a car level with it, whose tag would hang in the player's face. */
export function tagFade(depth: number): number {
  return Math.min(ramp(FADE[0], FADE[1], depth), 1 - ramp(FADE[2], FADE[3], depth));
}

/**
 * Who gets a tag: the nearest few whose tags are on screen, clear of each other, and not standing on some nearer car,
 * which would then seem to be the one named. `shown` are the ids that have one
 * already. Returns the target strength of each, 0..1; anyone missing gets none.
 */
export function pickTags(
  candidates: readonly TagCandidate[],
  shown: ReadonlySet<string>,
  screen: { width: number; height: number },
  tagHeight: number,
): Map<string, number> {
  const rank = (c: TagCandidate) => c.depth * (shown.has(c.id) ? KEEP : 1);
  const fits = (c: TagCandidate) => c.x - c.width / 2 >= 0 && c.x + c.width / 2 <= screen.width && c.y - tagHeight >= 0 && c.y <= screen.height;
  const picked: TagCandidate[] = [];
  for (const c of candidates.filter((c) => tagFade(c.depth) > 0 && fits(c)).sort((a, b) => rank(a) - rank(b))) {
    if (picked.length === MAX_TAGS) break;
    const misread = candidates.some((n) => n.depth > 0 && n.depth < c.depth && Math.abs(n.x - c.x) < n.carWidth / 2 && Math.abs(n.y - c.y) < tagHeight);
    const clear = picked.every((p) => Math.abs(p.x - c.x) >= (p.width + c.width) / 2 + GAP || Math.abs(p.y - c.y) >= tagHeight + GAP);
    if (clear && !misread) picked.push(c);
  }
  return new Map(picked.map((c) => [c.id, tagFade(c.depth)]));
}
