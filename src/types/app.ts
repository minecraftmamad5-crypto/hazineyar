export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'lodging'
  | 'utilities'
  | 'shopping'
  | 'entertainment'
  | 'other';

export type EventTemplate = 'travel' | 'building' | 'dorm' | 'family' | 'team';

export type SplitMethod = 'equal' | 'weighted' | 'exact' | 'percent';

export type ThemePreference = 'light' | 'dark' | 'system';

export type CurrencyUnit = 'toman' | 'rial';

export type CoverVariant = 'travel' | 'building' | 'dorm' | 'abstract';

export interface Member {
  id: string;
  name: string;
  defaultWeight: number;
}

export interface SplitEntry {
  memberId: string;
  included: boolean;
  weight?: number;
  amount?: number;
  percent?: number;
}

export interface Expense {
  id: string;
  title: string;
  amount: number; // stored as integer in event's currency unit
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD (Gregorian canonical, rendered in Jalali)
  paidBy: string; // memberId
  splitMethod: SplitMethod;
  splits: SplitEntry[];
  note?: string;
  createdAt: number;
}

export interface SettlementRecord {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: number;
}

export interface BudgetPlanItem {
  category: ExpenseCategory;
  plannedAmount: number;
}

export interface EventGroup {
  id: string;
  name: string;
  description: string;
  template: EventTemplate;
  cover: CoverVariant;
  currency: CurrencyUnit;
  budgetTotal: number;
  budgetByCategory: BudgetPlanItem[];
  members: Member[];
  expenses: Expense[];
  settlements: SettlementRecord[];
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: ThemePreference;
  remindersEnabled: boolean;
  hasSeenWelcome: boolean;
  defaultCurrency: CurrencyUnit;
  autoMaskSensitivePreview: boolean;
}

export type HostEnvironment =
  | 'android-webview'
  | 'desktop-webview'
  | 'web-iframe'
  | 'browser';

export interface HostUserPreview {
  id?: number;
  firstName?: string;
  lastName?: string;
  username?: string;
}

export interface HostContext {
  environment: HostEnvironment;
  sdkAvailable: boolean;
  hasInitData: boolean;
  initDataRawLength: number;
  authDateUnix: number | null;
  authDateFresh: boolean | null;
  platform: string;
  colorScheme: 'light' | 'dark' | null;
  userPreview: HostUserPreview | null;
  themeAccent: string | null;
}

export type AppView =
  | { name: 'home' }
  | { name: 'event'; eventId: string; tab?: EventTab }
  | { name: 'reports' }
  | { name: 'quick' }
  | { name: 'settings' };

export type EventTab = 'expenses' | 'settlement' | 'budget' | 'members';

export interface SuggestedTransfer {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

export interface MemberBalance {
  memberId: string;
  name: string;
  totalPaid: number;
  totalShare: number;
  settledOut: number; // money this member paid out in settlement
  settledIn: number; // money this member received in settlement
  netBalance: number; // positive = creditor (بستانکار), negative = debtor (بدهکار)
}

export interface ExportBundle {
  app: 'hamkharj';
  version: 1;
  exportedAt: number;
  events: EventGroup[];
  settings?: Partial<AppSettings>;
}
