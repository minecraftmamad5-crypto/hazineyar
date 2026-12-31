import { sanitizePlainText } from '../privacy';
import type {
  AppLanguage,
  HazineTransaction,
  HazineYarDB,
  SavingEntry,
  ThemeMode,
} from './types';

export const STORAGE_KEYS = {
  db: 'hazineyar_data',
  themeMode: 'hazineyar_theme_mode',
  language: 'hazineyar_language',
} as const;

export const EMPTY_DB: HazineYarDB = {
  transactions: [],
  savings: [],
  budget: 0,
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

function normalizeDB(raw: unknown): HazineYarDB {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...EMPTY_DB };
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
  };
}

export function loadHazineYarDB(): HazineYarDB {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.db);
    if (!raw) return { ...EMPTY_DB };
    return normalizeDB(JSON.parse(raw));
  } catch {
    return { ...EMPTY_DB };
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

export function parseLocalizedNumericInput(raw: string): number {
  const english = raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[,،\s_]/g, '');
  if (!english) return NaN;
  const num = Number(english);
  return Number.isFinite(num) ? Math.round(num) : NaN;
}
