import { sanitizePlainText } from '../privacy';
import type {
  AppLanguage,
  HazineTransaction,
  HazineYarDB,
  LivePriceRow,
  SavingEntry,
  ThemeMode,
} from './types';

export const STORAGE_KEYS = {
  db: 'hazineyar_data',
  themeMode: 'hazineyar_theme_mode',
  language: 'hazineyar_language',
  refreshInterval: 'hazineyar_refresh_interval',
  livePrices: 'hazineyar_live_prices',
  priceUpdated: 'hazineyar_price_updated',
  priceSource: 'hazineyar_price_source',
} as const;

export const VALID_REFRESH_INTERVALS = [15, 30, 60, 0] as const;
export type RefreshIntervalMinutes = (typeof VALID_REFRESH_INTERVALS)[number];

export const EMPTY_DB: HazineYarDB = {
  transactions: [],
  savings: [],
  budget: 0,
  market: {},
};

const MIN_PLAUSIBLE_MS = 1_500_000_000_000;
const MAX_PLAUSIBLE_MS = 4_100_000_000_000;
const MAX_AMOUNT = 999_999_999_999_999;

export function resolveCreatedAt(createdAt: unknown, id: unknown): number {
  const c = Number(createdAt);
  if (Number.isFinite(c) && c >= MIN_PLAUSIBLE_MS && c <= MAX_PLAUSIBLE_MS) {
    return Math.round(c);
  }
  const nId = Number(id);
  if (Number.isFinite(nId) && nId >= MIN_PLAUSIBLE_MS && nId <= MAX_PLAUSIBLE_MS) {
    return Math.round(nId);
  }
  return Date.now();
}

function normalizeTransaction(raw: unknown, fallbackIndex: number): HazineTransaction | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const type = r.type === 'income' ? 'income' : r.type === 'expense' ? 'expense' : null;
  const amount = Math.round(Number(r.amount));
  if (!type || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;

  const rawId = Number(r.id);
  const id = Number.isFinite(rawId) && rawId > 0 ? Math.round(rawId) : Date.now() + fallbackIndex;
  const createdAt = resolveCreatedAt(r.createdAt, id);

  const category = sanitizePlainText(r.category, 60) || 'other';
  const description = sanitizePlainText(r.description, 220);
  const date =
    sanitizePlainText(r.date, 40) || new Date(createdAt).toLocaleDateString('fa-IR');

  const tx: HazineTransaction = {
    id,
    type,
    amount,
    category,
    description,
    date,
    createdAt,
  };

  if (typeof r.purchase === 'boolean') tx.purchase = r.purchase;
  if (typeof r.itemName === 'string' && r.itemName.trim()) {
    tx.itemName = sanitizePlainText(r.itemName, 120);
  }
  return tx;
}

function normalizeSaving(raw: unknown, fallbackIndex: number): SavingEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const amount = Math.round(Number(r.amount));
  const name = sanitizePlainText(r.name, 120);
  if (!name || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;

  const rawId = Number(r.id);
  const id = Number.isFinite(rawId) && rawId > 0 ? Math.round(rawId) : Date.now() + fallbackIndex;
  const createdAt = resolveCreatedAt(r.createdAt, id);
  const goal = sanitizePlainText(r.goal, 160);
  const date =
    sanitizePlainText(r.date, 40) || new Date(createdAt).toLocaleDateString('fa-IR');

  return { id, name, amount, goal, date, createdAt };
}

function normalizeMarketMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = sanitizePlainText(k, 40);
    const num = Number(v);
    if (key && Number.isFinite(num) && num >= 0 && num <= MAX_AMOUNT) {
      result[key] = num;
    }
  }
  return result;
}

function normalizeDB(raw: unknown): HazineYarDB {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...EMPTY_DB, market: {} };
  }
  const obj = raw as Record<string, unknown>;

  const transactions = Array.isArray(obj.transactions)
    ? obj.transactions
        .slice(0, 5000)
        .map((item, idx) => normalizeTransaction(item, idx))
        .filter((x): x is HazineTransaction => x !== null)
    : [];

  const savings = Array.isArray(obj.savings)
    ? obj.savings
        .slice(0, 2000)
        .map((item, idx) => normalizeSaving(item, idx))
        .filter((x): x is SavingEntry => x !== null)
    : [];

  const rawBudget = Math.round(Number(obj.budget));
  const budget = Number.isFinite(rawBudget) && rawBudget >= 0 && rawBudget <= MAX_AMOUNT ? rawBudget : 0;

  return {
    transactions,
    savings,
    budget,
    market: normalizeMarketMap(obj.market),
  };
}

export function loadHazineYarDB(): HazineYarDB {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.db);
    if (!raw) return { ...EMPTY_DB, market: {} };
    return normalizeDB(JSON.parse(raw));
  } catch {
    return { ...EMPTY_DB, market: {} };
  }
}

export function saveHazineYarDB(db: HazineYarDB): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.db, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function parseValidatedHazineYarBackup(jsonText: string): HazineYarDB | null {
  if (jsonText.length > 2_000_000) return null; // 2MB cap
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;

  // Must at least look like a HazineYar backup with a transactions array
  if (!Array.isArray(obj.transactions)) return null;

  const db = normalizeDB(obj);
  return db;
}

export function loadThemeMode(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.themeMode);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // noop
  }
  return 'light';
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.themeMode, mode);
  } catch {
    // noop
  }
}

export function loadAppLanguage(): AppLanguage {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.language);
    if (saved === 'en' || saved === 'fa') return saved;
  } catch {
    // noop
  }
  return 'fa';
}

export function saveAppLanguage(lang: AppLanguage): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.language, lang);
  } catch {
    // noop
  }
}

export function loadRefreshInterval(): RefreshIntervalMinutes {
  try {
    const saved = Number(window.localStorage.getItem(STORAGE_KEYS.refreshInterval));
    if (VALID_REFRESH_INTERVALS.includes(saved as RefreshIntervalMinutes)) {
      return saved as RefreshIntervalMinutes;
    }
  } catch {
    // noop
  }
  return 30;
}

export function saveRefreshInterval(minutes: RefreshIntervalMinutes): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.refreshInterval, String(minutes));
  } catch {
    // noop
  }
}

export interface CachedMarketState {
  prices: Record<string, LivePriceRow>;
  updatedAt: string;
  source: string;
}

export function loadCachedMarket(): CachedMarketState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.livePrices);
    const updatedAt = window.localStorage.getItem(STORAGE_KEYS.priceUpdated) || '';
    const source = window.localStorage.getItem(STORAGE_KEYS.priceSource) || '';
    if (!raw) return { prices: {}, updatedAt, source };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { prices: {}, updatedAt, source };
    }
    const prices: Record<string, LivePriceRow> = {};
    for (const [sym, row] of Object.entries(parsed as Record<string, unknown>)) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const price = Number(r.price);
      if (Number.isFinite(price) && price > 0) {
        prices[sym] = {
          symbol: sym,
          price: Math.round(price),
          stale: Boolean(r.stale),
          change_pct:
            typeof r.change_pct === 'number' && Number.isFinite(r.change_pct)
              ? r.change_pct
              : null,
          source: typeof r.source === 'string' ? sanitizePlainText(r.source, 60) : source,
        };
      }
    }
    return { prices, updatedAt, source };
  } catch {
    return { prices: {}, updatedAt: '', source: '' };
  }
}

export function saveCachedMarket(state: CachedMarketState): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.livePrices, JSON.stringify(state.prices));
    window.localStorage.setItem(STORAGE_KEYS.priceUpdated, state.updatedAt);
    window.localStorage.setItem(STORAGE_KEYS.priceSource, state.source);
  } catch {
    // noop
  }
}

export function parseLocalizedNumericInput(raw: string): number {
  const english = raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[,،\s_]/g, '');
  if (!english) return NaN;
  const num = Number(english);
  return Number.isFinite(num) ? Math.round(num) : NaN;
}
