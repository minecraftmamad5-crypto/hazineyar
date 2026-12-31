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
}
