export type ThemeMode = 'light' | 'dark';
export type AppLanguage = 'fa' | 'en';
export type TransactionType = 'income' | 'expense';

export type TransactionCategoryKey =
  | 'salary'
  | 'shopping'
  | 'food'
  | 'transport'
  | 'education'
  | 'entertainment'
  | 'bills'
  | 'savings'
  | 'gift'
  | 'other';

export interface HazineTransaction {
  id: number;
  type: TransactionType;
  amount: number;
  category: string; // Supports legacy Persian strings or category keys
  description: string;
  date: string;
  createdAt: number;
  purchase?: boolean;
  itemName?: string;
}

export interface SavingEntry {
  id: number;
  name: string;
  amount: number;
  goal: string;
  date: string;
  createdAt: number;
}

export interface HazineYarDB {
  transactions: HazineTransaction[];
  savings: SavingEntry[];
  budget: number;
  market: Record<string, number>;
}

export interface LivePriceRow {
  symbol: string;
  price: number;
  stale: boolean;
  change_pct: number | null;
  source: string;
}

export type MarketSymbol =
  | 'USD_IRR_FREE'
  | 'EUR_IRR_FREE'
  | 'GBP_IRR_FREE'
  | 'AED_IRR_FREE'
  | 'GOLD_18K_IRR'
  | 'GOLD_24K_IRR'
  | 'COIN_EMAMI_IRR'
  | 'COIN_BAHAR_IRR'
  | 'COIN_HALF_IRR'
  | 'COIN_QUARTER_IRR';

export interface MarketAssetMeta {
  symbol: MarketSymbol;
  fallbackId: string;
  nameFa: string;
  nameEn: string;
  group: 'currency' | 'gold' | 'coin';
}
