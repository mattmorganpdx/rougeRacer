import type { KeyValueStore } from '../race/records';
import { type Grade, GRADES } from './types';

const KEY = 'rouge-racer:videos';

/** Best grade by stage id. A stage that is not in it has never been seen to its end. */
export type VideoGrades = Readonly<Record<string, Grade>>;

const isGrade = (v: unknown): v is Grade => GRADES.includes(v as Grade);

/** The best grade in each Music Video, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class VideoBook {
  /** Another object after a change. */
  grades: VideoGrades = {};

  constructor(private store: KeyValueStore | null = null) {
    try {
      const saved = Object.entries(Object(JSON.parse(store?.getItem(KEY) ?? '{}')));
      this.grades = Object.fromEntries(saved.filter((e): e is [string, Grade] => isGrade(e[1])));
    } catch {
      // Unreadable or blocked: nothing seen yet.
    }
  }

  /** Returns whether it is better than any before it there. */
  add(stage: string, grade: Grade): boolean {
    const best = this.grades[stage];
    if (best && GRADES.indexOf(best) <= GRADES.indexOf(grade)) return false;
    this.grades = { ...this.grades, [stage]: grade };
    try {
      this.store?.setItem(KEY, JSON.stringify(this.grades));
    } catch {
      // Quota or privacy mode: it still counts for this session.
    }
    return true;
  }
}
