import type { SpeedUnits } from '../core/options';
import type { VariantId } from '../track/types';

export const NO_TIME = '--';

/** NEON BOARDWALK, or NEON BOARDWALK · NIGHT */
export const placeName = (venue: { name: string }, variant: VariantId): string =>
  (variant === 'standard' ? venue.name : `${venue.name} · ${variant}`).toUpperCase();

/** 65.432 → 1'05.43". Works in whole hundredths so 59.999 carries into the minute. */
export function formatTime(seconds: number | null): string {
  if (seconds === null) return NO_TIME;
  const hundredths = Math.round(seconds * 100);
  const m = Math.floor(hundredths / 6000);
  const s = ((hundredths % 6000) / 100).toFixed(2).padStart(5, '0');
  return `${m}'${s}"`;
}

/** 3.456 → +3.46, and −3.46 for that much ahead */
export const formatSplit = (seconds: number): string => `${seconds < -0.004 ? '−' : '+'}${Math.abs(seconds).toFixed(2)}`;

/** What a time was set in and with, for display after whoever set it: (M) for a manual, (H) for help with the driving. */
export function marksOf({ manual = false, helped = false }: { manual?: boolean; helped?: boolean }): string {
  const marks = [manual && 'M', helped && 'H'].filter(Boolean).join('+');
  return marks && ` (${marks})`;
}

/** 3.456 → +3.46, and +1'05.43" from a minute up */
export function formatGap(seconds: number): string {
  return Math.round(seconds * 100) < 6000 ? `+${seconds.toFixed(2)}` : `+${formatTime(seconds)}`;
}

/** For the running order: 3.456 → 3.5s, 34.56 → 35s */
export function formatGapShort(seconds: number): string {
  return `${seconds.toFixed(Math.round(seconds * 10) < 100 ? 1 : 0)}s`;
}

/** 1 → 1st */
export function ordinal(n: number): string {
  return `${n}${ordinalSuffix(n)}`;
}

export function ordinalSuffix(n: number): string {
  const teen = n % 100 > 10 && n % 100 < 14;
  return (!teen && ['th', 'st', 'nd', 'rd'][n % 10]) || 'th';
}

/** The checkpoint clock, split so the tenths can be set smaller. Rounds up: 0.0 only appears when time is really out. */
export function clockParts(seconds: number): { whole: string; tenth: string } {
  const tenths = Math.ceil(Math.max(0, seconds) * 10 - 1e-6);
  return { whole: String(Math.floor(tenths / 10)), tenth: `.${tenths % 10}` };
}

/** What a metre a second is, and what to call it. */
export const SPEED: Readonly<Record<SpeedUnits, { per: number; label: string }>> = { kmh: { per: 3.6, label: 'KM/H' }, mph: { per: 2.236936, label: 'MPH' } };

/** Ground speed for display: the speed along the heading dips in a drift, this does not. */
export function speedIn(units: SpeedUnits, car: { vx: number; vz: number }): number {
  return Math.round(Math.hypot(car.vx, car.vz) * SPEED[units].per);
}
