import { toEnglishDigits } from './jalali';
import type {
  CoverVariant,
  CurrencyUnit,
  EventGroup,
  EventTemplate,
  Expense,
  ExpenseCategory,
  ExportBundle,
  SettlementRecord,
  SplitMethod,
} from '../types/app';

const VALID_CATEGORIES = new Set<ExpenseCategory>([
  'food',
  'transport',
  'lodging',
  'utilities',
  'shopping',
  'entertainment',
  'other',
]);

const VALID_TEMPLATES = new Set<EventTemplate>([
  'travel',
  'building',
  'dorm',
  'family',
  'team',
]);

const VALID_COVERS = new Set<CoverVariant>(['travel', 'building', 'dorm', 'abstract']);
const VALID_SPLIT_METHODS = new Set<SplitMethod>(['equal', 'weighted', 'exact', 'percent']);
const VALID_CURRENCIES = new Set<CurrencyUnit>(['toman', 'rial']);

export function sanitizePlainText(input: unknown, maxLen = 160): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Checks if user accidentally typed sensitive financial/personal identifiers
 * (16-digit card number, 24-digit Sheba IBAN, or 10-digit national code)
 * so the app can warn them before storing or sharing (Rules 7 & 11).
 */
export interface SensitiveWarning {
  type: 'card' | 'sheba' | 'national_id';
  message: string;
}

export function detectSensitiveData(text: string): SensitiveWarning | null {
  if (!text || text.trim().length < 8) return null;
  const normalized = toEnglishDigits(text);

  // Detect Iranian Sheba (IR followed by 24 digits)
  const shebaClean = normalized.replace(/[\s\-_]/g, '').toUpperCase();
  if (/IR\d{24}/.test(shebaClean)) {
    return {
      type: 'sheba',
      message: 'به‌منظور حفظ امنیت مالی، از ثبت شماره شبا در توضیحات یا یادداشت‌ها خودداری کنید.',
    };
  }

  // Detect 16-digit bank card sequence (with or without spaces/dashes)
  const cardMatch = /(?:\d[\s\-]?){16}/.exec(normalized);
  if (cardMatch) {
    const digitsOnly = cardMatch[0].replace(/\D/g, '');
    if (digitsOnly.length === 16) {
      return {
        type: 'card',
        message: 'شماره کارت بانکی شناسایی شد. این برنامه هیچ شماره کارتی ذخیره نمی‌کند؛ لطفاً این عدد را حذف کنید.',
      };
    }
  }

  // Detect explicit 10-digit code next to national ID keywords
  if (/(کد\s*ملی|ملی|national)/i.test(normalized) && /\b\d{10}\b/.test(normalized.replace(/\s+/g, ' '))) {
    return {
      type: 'national_id',
      message: 'برای حفظ حریم خصوصی اعضا، از ثبت کد ملی در توضیحات خودداری کنید.',
    };
  }

  return null;
}

export function maskSensitiveTokens(text: string): string {
  const normalized = toEnglishDigits(text);
  return normalized
    .replace(/IR[\s\-]?(?:\d[\s\-]?){24}/gi, '[شبا حذف‌شده]')
    .replace(/(?:\d[\s\-]?){16}/g, '[شماره کارت حذف‌شده]');
}

/**
 * Neutralizes spreadsheet formula injection (CSV Injection) when opening exported CSV in Excel.
 */
export function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function validateEventGroup(raw: unknown): EventGroup | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const id = sanitizePlainText(obj.id, 64);
  const name = sanitizePlainText(obj.name, 80);
  if (!id || !name) return null;

  const rawMembers = Array.isArray(obj.members) ? obj.members.slice(0, 60) : [];
  const members = rawMembers
    .map((m) => {
      if (!m || typeof m !== 'object') return null;
      const mo = m as Record<string, unknown>;
      const mid = sanitizePlainText(mo.id, 64);
      const mname = sanitizePlainText(mo.name, 50);
      const weight = Number(mo.defaultWeight);
      if (!mid || !mname) return null;
      return {
        id: mid,
        name: mname,
        defaultWeight: Number.isFinite(weight) && weight > 0 && weight <= 20 ? weight : 1,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  if (members.length === 0) return null;
  const memberIds = new Set(members.map((m) => m.id));

  const rawExpenses = Array.isArray(obj.expenses) ? obj.expenses.slice(0, 400) : [];
  const expenses: Expense[] = [];
  for (const e of rawExpenses) {
    if (!e || typeof e !== 'object') continue;
    const eo = e as Record<string, unknown>;
    const eid = sanitizePlainText(eo.id, 64);
    const title = sanitizePlainText(eo.title, 100);
    const amount = Math.round(Number(eo.amount));
    const paidBy = sanitizePlainText(eo.paidBy, 64);
    const date = sanitizePlainText(eo.date, 10);
    if (!eid || !title || !Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) continue;
    if (!memberIds.has(paidBy)) continue;

    const category = VALID_CATEGORIES.has(eo.category as ExpenseCategory)
      ? (eo.category as ExpenseCategory)
      : 'other';
    const splitMethod = VALID_SPLIT_METHODS.has(eo.splitMethod as SplitMethod)
      ? (eo.splitMethod as SplitMethod)
      : 'equal';

    const rawSplits = Array.isArray(eo.splits) ? eo.splits.slice(0, 60) : [];
    const splits = rawSplits
      .map((s) => {
        if (!s || typeof s !== 'object') return null;
        const so = s as Record<string, unknown>;
        const memberId = sanitizePlainText(so.memberId, 64);
        if (!memberIds.has(memberId)) return null;
        return {
          memberId,
          included: Boolean(so.included),
          weight: typeof so.weight === 'number' && Number.isFinite(so.weight) && so.weight >= 0 ? so.weight : undefined,
          amount: typeof so.amount === 'number' && Number.isFinite(so.amount) && so.amount >= 0 ? Math.round(so.amount) : undefined,
          percent: typeof so.percent === 'number' && Number.isFinite(so.percent) && so.percent >= 0 ? so.percent : undefined,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    expenses.push({
      id: eid,
      title,
      amount,
      category,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '2026-12-20',
      paidBy,
      splitMethod,
      splits: splits.length > 0 ? splits : members.map((m) => ({ memberId: m.id, included: true, weight: m.defaultWeight })),
      note: sanitizePlainText(eo.note, 240) || undefined,
      createdAt: Number.isFinite(Number(eo.createdAt)) ? Number(eo.createdAt) : Date.now(),
    });
  }

  const rawSettlements = Array.isArray(obj.settlements) ? obj.settlements.slice(0, 200) : [];
  const settlements: SettlementRecord[] = [];
  for (const s of rawSettlements) {
    if (!s || typeof s !== 'object') continue;
    const so = s as Record<string, unknown>;
    const sid = sanitizePlainText(so.id, 64);
    const fromMemberId = sanitizePlainText(so.fromMemberId, 64);
    const toMemberId = sanitizePlainText(so.toMemberId, 64);
    const amount = Math.round(Number(so.amount));
    const date = sanitizePlainText(so.date, 10);
    if (!sid || !memberIds.has(fromMemberId) || !memberIds.has(toMemberId) || fromMemberId === toMemberId) continue;
    if (!Number.isFinite(amount) || amount <= 0) continue;
    settlements.push({
      id: sid,
      fromMemberId,
      toMemberId,
      amount,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '2026-12-20',
      note: sanitizePlainText(so.note, 160) || undefined,
      createdAt: Number.isFinite(Number(so.createdAt)) ? Number(so.createdAt) : Date.now(),
    });
  }

  const rawBudget = Array.isArray(obj.budgetByCategory) ? obj.budgetByCategory : [];
  const budgetByCategory = rawBudget
    .map((b) => {
      if (!b || typeof b !== 'object') return null;
      const bo = b as Record<string, unknown>;
      if (!VALID_CATEGORIES.has(bo.category as ExpenseCategory)) return null;
      const plannedAmount = Math.round(Number(bo.plannedAmount));
      if (!Number.isFinite(plannedAmount) || plannedAmount < 0) return null;
      return {
        category: bo.category as ExpenseCategory,
        plannedAmount,
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);

  const budgetTotal = Math.round(Number(obj.budgetTotal));

  return {
    id,
    name,
    description: sanitizePlainText(obj.description, 200),
    template: VALID_TEMPLATES.has(obj.template as EventTemplate) ? (obj.template as EventTemplate) : 'travel',
    cover: VALID_COVERS.has(obj.cover as CoverVariant) ? (obj.cover as CoverVariant) : 'abstract',
    currency: VALID_CURRENCIES.has(obj.currency as CurrencyUnit) ? (obj.currency as CurrencyUnit) : 'toman',
    budgetTotal: Number.isFinite(budgetTotal) && budgetTotal >= 0 ? budgetTotal : 0,
    budgetByCategory,
    members,
    expenses,
    settlements,
    archived: Boolean(obj.archived),
    createdAt: Number.isFinite(Number(obj.createdAt)) ? Number(obj.createdAt) : Date.now(),
    updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : Date.now(),
  };
}

export function parseValidatedImportBundle(jsonText: string): ExportBundle | null {
  if (jsonText.length > 2_000_000) return null; // 2MB cap
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'hamkharj' || !Array.isArray(obj.events)) return null;

  const events = obj.events
    .slice(0, 100)
    .map((e) => validateEventGroup(e))
    .filter((e): e is EventGroup => e !== null);

  if (events.length === 0) return null;

  return {
    app: 'hamkharj',
    version: 1,
    exportedAt: Number.isFinite(Number(obj.exportedAt)) ? Number(obj.exportedAt) : Date.now(),
    events,
  };
}
