export interface AudioSettings {
  /** 0..1 */
  volume: number;
  muted: boolean;
}

const KEY = 'rouge-racer.audio';
const DEFAULTS: AudioSettings = { volume: 0.8, muted: false };

export function parseSettings(json: string | null): AudioSettings {
  try {
    const raw = JSON.parse(json ?? '{}') as Partial<AudioSettings> | null;
    return {
      volume: typeof raw?.volume === 'number' ? Math.min(1, Math.max(0, raw.volume)) : DEFAULTS.volume,
      muted: typeof raw?.muted === 'boolean' ? raw.muted : DEFAULTS.muted,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

// Reading `localStorage` itself throws when the browser blocks site data.
export function loadSettings(): AudioSettings {
  try {
    return parseSettings(localStorage.getItem(KEY));
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // The setting still applies for this session.
  }
}
