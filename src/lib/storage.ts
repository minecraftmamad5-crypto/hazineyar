import { validateEventGroup } from './privacy';
import type { AppSettings, EventGroup } from '../types/app';

const EVENTS_KEY = 'hamkharj_events_v1';
const SETTINGS_KEY = 'hamkharj_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  remindersEnabled: false,
  hasSeenWelcome: true,
  defaultCurrency: 'toman',
  autoMaskSensitivePreview: true,
};

export function loadEvents(): EventGroup[] {
  try {
    const raw = localStorage.getItem(EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => validateEventGroup(item))
      .filter((item): item is EventGroup => item !== null);
  } catch {
    return [];
  }
}

export function saveEvents(events: EventGroup[]): void {
  try {
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
  } catch {
    // Handle storage quota gracefully
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light',
      remindersEnabled: Boolean(parsed.remindersEnabled),
      hasSeenWelcome: Boolean(parsed.hasSeenWelcome),
      defaultCurrency: parsed.defaultCurrency === 'rial' ? 'rial' : 'toman',
      autoMaskSensitivePreview:
        typeof parsed.autoMaskSensitivePreview === 'boolean'
          ? parsed.autoMaskSensitivePreview
          : true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(EVENTS_KEY);
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
