import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Globe,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { detectSensitiveData, maskSensitiveTokens } from '../../lib/privacy';
import { CATEGORY_OPTIONS, STRINGS } from '../../lib/hazineyar/i18n';
import {
  parseLocalizedNumericInput,
  VALID_REFRESH_INTERVALS,
  type RefreshIntervalMinutes,
} from '../../lib/hazineyar/storage';
import type {
  AppLanguage,
  ThemeMode,
  TransactionType,
} from '../../lib/hazineyar/types';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function ModalShell({
  open,
  onClose,
  title,
  closeLabel,
  maxWidthClass = 'max-w-[470px]',
  children,
}: ModalShellProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-[var(--backdrop)] backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88dvh] overflow-y-auto rounded-[22px] hy-surface animate-modal-rise`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 backdrop-blur-sm px-5 py-4 rounded-t-[22px]">
          <h3 className="text-base sm:text-lg font-extrabold text-[var(--text)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 pb-safe">{children}</div>
      </div>
    </div>
  );
}

interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  lang: AppLanguage;
  onClose: () => void;
  onSubmit: (data: {
    type: TransactionType;
    amount: number;
    category: string;
    description: string;
  }) => void;
  onError: (msg: string) => void;
}

export function TransactionModal({
  open,
  initialType,
  lang,
  onClose,
  onSubmit,
  onError,
}: TransactionModalProps) {
  const t = STRINGS[lang];
  const [type, setType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState('');
  const [category, setCategory] = useState<string>(initialType === 'income' ? 'salary' : 'food');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (open) {
      setType(initialType);
      setAmountRaw('');
      setCategory(initialType === 'income' ? 'salary' : 'food');
      setDescription('');
    }
  }, [open, initialType]);

  const warning = detectSensitiveData(description);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseLocalizedNumericInput(amountRaw);
    if (!Number.isFinite(amount) || amount <= 0) {
      onError(t.errValidAmount);
      return;
    }
    onSubmit({
      type,
      amount,
      category,
      description: description.trim(),
    });
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={type === 'income' ? t.txModalIncome : t.txModalExpense}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-2">{t.type}</label>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setType('income')}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
                type === 'income'
                  ? 'bg-[var(--success-soft)] text-[var(--success)] border border-[var(--success)]/50'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {t.income}
            </button>
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
                type === 'expense'
                  ? 'bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/50'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {t.expense}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="hy-tx-amount" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.amountToman}
          </label>
          <input
            id="hy-tx-amount"
            type="text"
            inputMode="numeric"
            value={amountRaw}
            onChange={(e) => setAmountRaw(e.target.value)}
            placeholder={lang === 'en' ? 'e.g. 250000' : 'مثلاً ۲۵۰۰۰۰'}
            className="w-full min-h-[48px] rounded-xl px-4 text-sm font-bold hy-input tabular-nums"
            dir="ltr"
            autoFocus
            required
          />
        </div>

        <div>
          <label htmlFor="hy-tx-category" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.category}
          </label>
          <select
            id="hy-tx-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full min-h-[48px] rounded-xl px-3 text-sm font-medium hy-input cursor-pointer"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key} className="bg-[var(--select-bg)] text-[var(--text)]">
                {lang === 'en' ? opt.en : opt.fa}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hy-tx-desc" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.description} <span className="font-normal opacity-75">({t.optional})</span>
          </label>
          <input
            id="hy-tx-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={220}
            placeholder={t.optional}
            className="w-full min-h-[48px] rounded-xl px-4 text-sm hy-input"
          />
          {warning && (
            <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="leading-relaxed">{warning.message}</p>
                <button
                  type="button"
                  onClick={() => setDescription(maskSensitiveTokens(description))}
                  className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--danger)]/50 px-2.5 text-[11px] font-bold hover:bg-[var(--danger)]/15 transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Remove sensitive number' : 'حذف خودکار عدد حساس'}
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl text-sm font-extrabold hy-btn-primary cursor-pointer mt-2"
        >
          {t.saveTx}
        </button>
      </form>
    </ModalShell>
  );
}

interface SavingModalProps {
  open: boolean;
  lang: AppLanguage;
  onClose: () => void;
  onSubmit: (data: { name: string; amount: number; goal: string }) => void;
  onError: (msg: string) => void;
}

export function SavingModal({ open, lang, onClose, onSubmit, onError }: SavingModalProps) {
  const t = STRINGS[lang];
  const [name, setName] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [goal, setGoal] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setAmountRaw('');
      setGoal('');
    }
  }, [open]);

  const warning = detectSensitiveData(`${name} ${goal}`);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const amount = parseLocalizedNumericInput(amountRaw);
    if (!cleanName) {
      onError(t.errSavingTitle);
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onError(t.errValidAmount);
      return;
    }
    onSubmit({ name: cleanName, amount, goal: goal.trim() });
  };

  return (
    <ModalShell open={open} onClose={onClose} title={t.addSaving} closeLabel={t.close}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="hy-saving-name" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.savingName}
          </label>
          <input
            id="hy-saving-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder={t.savingNamePh}
            className="w-full min-h-[48px] rounded-xl px-4 text-sm hy-input"
            autoFocus
            required
          />
        </div>

        <div>
          <label htmlFor="hy-saving-amount" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.amountToman}
          </label>
          <input
            id="hy-saving-amount"
            type="text"
            inputMode="numeric"
            value={amountRaw}
            onChange={(e) => setAmountRaw(e.target.value)}
            placeholder={lang === 'en' ? 'e.g. 1500000' : 'مثلاً ۱۵۰۰۰۰۰'}
            className="w-full min-h-[48px] rounded-xl px-4 text-sm font-bold hy-input tabular-nums"
            dir="ltr"
            required
          />
        </div>

        <div>
          <label htmlFor="hy-saving-goal" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.savingGoal}
          </label>
          <input
            id="hy-saving-goal"
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            maxLength={160}
            placeholder={t.savingGoalPh}
            className="w-full min-h-[48px] rounded-xl px-4 text-sm hy-input"
          />
        </div>

        {warning && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-2">
              <p className="leading-relaxed">{warning.message}</p>
              <button
                type="button"
                onClick={() => {
                  setName(maskSensitiveTokens(name));
                  setGoal(maskSensitiveTokens(goal));
                }}
                className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--danger)]/50 px-2.5 text-[11px] font-bold hover:bg-[var(--danger)]/15 transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Remove sensitive number' : 'حذف خودکار عدد حساس'}
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl text-sm font-extrabold hy-btn-primary cursor-pointer mt-2"
        >
          {t.saveSaving}
        </button>
      </form>
    </ModalShell>
  );
}

interface BudgetModalProps {
  open: boolean;
  currentBudget: number;
  lang: AppLanguage;
  onClose: () => void;
  onSubmit: (budget: number) => void;
  onError: (msg: string) => void;
}

export function BudgetModal({
  open,
  currentBudget,
  lang,
  onClose,
  onSubmit,
  onError,
}: BudgetModalProps) {
  const t = STRINGS[lang];
  const [raw, setRaw] = useState('');

  useEffect(() => {
    if (open) {
      setRaw(currentBudget > 0 ? String(currentBudget) : '');
    }
  }, [open, currentBudget]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!raw.trim()) {
      onSubmit(0);
      return;
    }
    const parsed = parseLocalizedNumericInput(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      onError(t.errValidBudget);
      return;
    }
    onSubmit(parsed);
  };

  return (
    <ModalShell open={open} onClose={onClose} title={t.budgetModalTitle} closeLabel={t.close}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="hy-budget-input" className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {t.budgetAmountLabel}
          </label>
          <input
            id="hy-budget-input"
            type="text"
            inputMode="numeric"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={lang === 'en' ? 'e.g. 15000000' : 'مثلاً ۱۵۰۰۰۰۰۰'}
            className="w-full min-h-[48px] rounded-xl px-4 text-sm font-bold hy-input tabular-nums"
            dir="ltr"
            autoFocus
          />
          <p className="mt-2 text-xs text-[var(--muted)] leading-relaxed">{t.budgetZeroHint}</p>
        </div>
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] rounded-xl text-sm font-bold hy-btn-ghost cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl text-sm font-extrabold hy-btn-primary cursor-pointer"
          >
            {t.saveBudget}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

interface SettingsModalProps {
  open: boolean;
  lang: AppLanguage;
  themeMode: ThemeMode;
  refreshInterval: RefreshIntervalMinutes;
  onClose: () => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeRefreshInterval: (minutes: RefreshIntervalMinutes) => void;
  onDownloadBackup: () => void;
  onRestoreFile: (file: File) => void;
  onRequestReset: () => void;
}

export function SettingsModal({
  open,
  lang,
  themeMode,
  refreshInterval,
  onClose,
  onChangeThemeMode,
  onChangeLanguage,
  onChangeRefreshInterval,
  onDownloadBackup,
  onRestoreFile,
  onRequestReset,
}: SettingsModalProps) {
  const t = STRINGS[lang];
  const fileRef = useRef<HTMLInputElement>(null);

  const intervalLabel = (m: RefreshIntervalMinutes) => {
    if (m === 15) return t.min15;
    if (m === 30) return t.min30;
    if (m === 60) return t.min60;
    return t.manualOnly;
  };

  return (
    <ModalShell open={open} onClose={onClose} title={t.settingsTitle} closeLabel={t.close}>
      <div className="space-y-5">
        {/* Light / Dark Mode Switcher */}
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text)] mb-2">
            {themeMode === 'dark' ? (
              <Moon className="h-4 w-4 text-[var(--accent-text)]" />
            ) : (
              <Sun className="h-4 w-4 text-[var(--accent-text)]" />
            )}
            <span>{t.themeModeLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[var(--surface-inset)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => onChangeThemeMode('light')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                themeMode === 'light'
                  ? 'bg-[var(--surface)] text-[var(--accent-text)] border border-[var(--accent-border-strong)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>{t.lightMode}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeThemeMode('dark')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                themeMode === 'dark'
                  ? 'bg-[var(--surface)] text-[var(--accent-text)] border border-[var(--accent-border-strong)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>{t.darkMode}</span>
            </button>
          </div>
        </div>

        {/* Language */}
        <div>
          <label
            htmlFor="hy-lang-select"
            className="flex items-center gap-2 text-xs font-bold text-[var(--text)] mb-2"
          >
            <Globe className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t.languageLabel}</span>
          </label>
          <select
            id="hy-lang-select"
            value={lang}
            onChange={(e) => onChangeLanguage(e.target.value as AppLanguage)}
            className="w-full min-h-[46px] rounded-xl px-3.5 text-sm font-medium hy-input cursor-pointer"
          >
            <option value="fa" className="bg-[var(--select-bg)] text-[var(--text)]">
              فارسی (RTL)
            </option>
            <option value="en" className="bg-[var(--select-bg)] text-[var(--text)]">
              English (LTR)
            </option>
          </select>
        </div>

        {/* Refresh interval */}
        <div>
          <label
            htmlFor="hy-refresh-select"
            className="flex items-center gap-2 text-xs font-bold text-[var(--text)] mb-2"
          >
            <RefreshCw className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t.refreshLabel}</span>
          </label>
          <select
            id="hy-refresh-select"
            value={refreshInterval}
            onChange={(e) => onChangeRefreshInterval(Number(e.target.value) as RefreshIntervalMinutes)}
            className="w-full min-h-[46px] rounded-xl px-3.5 text-sm font-medium hy-input cursor-pointer"
          >
            {VALID_REFRESH_INTERVALS.map((m) => (
              <option key={m} value={m} className="bg-[var(--select-bg)] text-[var(--text)]">
                {intervalLabel(m)}
              </option>
            ))}
          </select>
        </div>

        {/* Backup / Restore / Erase */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onDownloadBackup}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold hy-btn-ghost cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>{t.downloadBackup}</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold hy-btn-ghost cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>{t.restoreBackup}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onRestoreFile(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onRequestReset}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] text-sm font-bold text-[var(--danger)] hover:bg-[var(--danger)]/20 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span>{t.deleteAll}</span>
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--muted)]">{t.storageNote}</p>
      </div>
    </ModalShell>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  return (
    <ModalShell open={open} onClose={onCancel} title={title} closeLabel={cancelLabel} maxWidthClass="max-w-[400px]">
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] p-3.5 text-sm text-[var(--text)]">
          <AlertTriangle className="h-5 w-5 text-[var(--danger)] shrink-0 mt-0.5" />
          <p className="leading-relaxed text-[13px]">{message}</p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[46px] rounded-xl text-sm font-bold hy-btn-ghost cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[46px] rounded-xl border border-[var(--danger)]/60 bg-[var(--danger)] text-white text-sm font-extrabold hover:brightness-105 transition-all cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
