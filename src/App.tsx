import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Coins,
  Download,
  ExternalLink,
  Moon,
  PiggyBank,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  BudgetModal,
  ConfirmModal,
  SavingModal,
  SettingsModal,
  TransactionModal,
} from './components/hazineyar/Modals';
import {
  formatNumberLocale,
  formatRecordDate,
  formatShortMonth,
  formatTodayHeader,
  formatToman,
  getLocale,
  localizeCategory,
  STRINGS,
} from './lib/hazineyar/i18n';
import { fetchLiveMarketRates, MARKET_ASSETS } from './lib/hazineyar/market';
import {
  EMPTY_DB,
  loadAppLanguage,
  loadCachedMarket,
  loadHazineYarDB,
  loadRefreshInterval,
  loadThemeMode,
  parseValidatedHazineYarBackup,
  resolveCreatedAt,
  saveAppLanguage,
  saveCachedMarket,
  saveHazineYarDB,
  saveRefreshInterval,
  saveThemeMode,
  type RefreshIntervalMinutes,
} from './lib/hazineyar/storage';
import type {
  AppLanguage,
  HazineTransaction,
  HazineYarDB,
  LivePriceRow,
  SavingEntry,
  ThemeMode,
  TransactionType,
} from './lib/hazineyar/types';
import {
  openSafeExternalLink,
  setBackButtonState,
  triggerHaptic,
  watchHostSdkReady,
} from './lib/hostSdk';

type TxFilter = 'all' | 'income' | 'expense';
type ConfirmKind = 'clearTx' | 'resetAll' | null;

function downloadJsonFile(filename: string, payload: unknown): boolean {
  try {
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [db, setDb] = useState<HazineYarDB>(() => loadHazineYarDB());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());
  const [lang, setLang] = useState<AppLanguage>(() => loadAppLanguage());
  const [refreshInterval, setRefreshInterval] = useState<RefreshIntervalMinutes>(() =>
    loadRefreshInterval()
  );

  // Market state initialized from cache
  const initialMarket = useMemo(() => loadCachedMarket(), []);
  const [prices, setPrices] = useState<Record<string, LivePriceRow>>(initialMarket.prices);
  const [priceUpdatedAt, setPriceUpdatedAt] = useState<string>(initialMarket.updatedAt);
  const [priceSource, setPriceSource] = useState<string>(initialMarket.source);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketOffline, setMarketOffline] = useState(false);

  // UI state
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialType, setTxInitialType] = useState<TransactionType>('expense');
  const [savingModalOpen, setSavingModalOpen] = useState(false);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [confirmKind, setConfirmKind] = useState<ConfirmKind>(null);

  const [toast, setToast] = useState<{ text: string; tone: 'accent' | 'danger' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const historyPushedRef = useRef(false);

  const t = STRINGS[lang];

  const showToast = useCallback((text: string, tone: 'accent' | 'danger' = 'accent') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync document direction, language, and light/dark mode
  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    saveThemeMode(themeMode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', themeMode === 'dark' ? '#080706' : '#f6f5f3');
    }
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    saveAppLanguage(lang);
  }, [lang]);

  useEffect(() => {
    saveHazineYarDB(db);
  }, [db]);

  // Initialize host WebView SDK reliably
  useEffect(() => {
    return watchHostSdkReady(() => {
      // SDK ready; BackButton state is re-applied automatically by hostSdk
    });
  }, []);

  // Modal stack closing for BackButton, Escape, and browser popstate
  const anyModalOpen =
    confirmKind !== null ||
    txModalOpen ||
    savingModalOpen ||
    budgetModalOpen ||
    settingsModalOpen;

  const closeTopModal = useCallback(() => {
    if (confirmKind !== null) {
      setConfirmKind(null);
      return;
    }
    if (txModalOpen) {
      setTxModalOpen(false);
      return;
    }
    if (savingModalOpen) {
      setSavingModalOpen(false);
      return;
    }
    if (budgetModalOpen) {
      setBudgetModalOpen(false);
      return;
    }
    if (settingsModalOpen) {
      setSettingsModalOpen(false);
    }
  }, [confirmKind, txModalOpen, savingModalOpen, budgetModalOpen, settingsModalOpen]);

  useEffect(() => {
    setBackButtonState(anyModalOpen, closeTopModal);
  }, [anyModalOpen, closeTopModal]);

  // Manage lightweight browser history entry so hardware/browser Back closes open modal first
  useEffect(() => {
    if (anyModalOpen && !historyPushedRef.current) {
      try {
        window.history.pushState({ hazineyarModal: true }, '');
        historyPushedRef.current = true;
      } catch {
        // Ignore restricted history contexts
      }
    } else if (!anyModalOpen && historyPushedRef.current) {
      historyPushedRef.current = false;
      try {
        if (window.history.state?.hazineyarModal) {
          window.history.back();
        }
      } catch {
        // Ignore
      }
    }
  }, [anyModalOpen]);

  useEffect(() => {
    const onPopState = () => {
      if (anyModalOpen) {
        historyPushedRef.current = false;
        closeTopModal();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && anyModalOpen) {
        closeTopModal();
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [anyModalOpen, closeTopModal]);

  // Live market fetcher
  const loadMarket = useCallback(async (manual = false) => {
    setMarketLoading(true);
    try {
      const result = await fetchLiveMarketRates();
      if (result) {
        setPrices(result.prices);
        setPriceUpdatedAt(result.updatedAt);
        setPriceSource(result.source);
        setMarketOffline(false);
        saveCachedMarket(result);
        setDb((prev) => {
          const nextMarket: Record<string, number> = { ...prev.market };
          for (const [sym, row] of Object.entries(result.prices)) {
            nextMarket[sym] = row.price;
          }
          return { ...prev, market: nextMarket };
        });
        if (manual) triggerHaptic('success');
      } else {
        setMarketOffline(true);
        if (manual) triggerHaptic('warning');
      }
    } finally {
      setMarketLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarket(false);
  }, [loadMarket]);

  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const ms = refreshInterval * 60 * 1000;
    const id = window.setInterval(() => {
      void loadMarket(false);
    }, ms);
    return () => window.clearInterval(id);
  }, [refreshInterval, loadMarket]);

  // Derived financial metrics (using createdAt instead of id!)
  const metrics = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const dayOfMonth = Math.max(1, now.getDate());

    let totalIncome = 0;
    let totalExpense = 0;
    let monthIncome = 0;
    let monthExpense = 0;
    let monthTxCount = 0;
    const monthCatTotals: Record<string, number> = {};

    for (const tx of db.transactions) {
      const ts = resolveCreatedAt(tx.createdAt, tx.id);
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        if (ts >= monthStart) {
          monthIncome += tx.amount;
          monthTxCount += 1;
        }
      } else {
        totalExpense += tx.amount;
        if (ts >= monthStart) {
          monthExpense += tx.amount;
          monthTxCount += 1;
          const catKey = tx.category || 'other';
          monthCatTotals[catKey] = (monthCatTotals[catKey] || 0) + tx.amount;
        }
      }
    }

    const totalSavings = db.savings.reduce((sum, s) => sum + s.amount, 0);
    const netBalance = totalIncome - totalExpense;
    const monthBalance = monthIncome - monthExpense;
    const dailyAvg = monthExpense / dayOfMonth;
    const savingsRate =
      monthIncome > 0 ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) : null;

    let topCatKey = '';
    let topCatAmount = 0;
    for (const [k, v] of Object.entries(monthCatTotals)) {
      if (v > topCatAmount) {
        topCatKey = k;
        topCatAmount = v;
      }
    }

    const budgetPct = db.budget > 0 ? Math.round((monthExpense / db.budget) * 100) : 0;
    const budgetRemaining = db.budget > 0 ? db.budget - monthExpense : 0;
    const overBudget = db.budget > 0 && monthExpense > db.budget;

    // 6-month expense trend
    const trend: Array<{ label: string; total: number; key: string }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = d.getTime();
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      let sum = 0;
      for (const tx of db.transactions) {
        if (tx.type !== 'expense') continue;
        const ts = resolveCreatedAt(tx.createdAt, tx.id);
        if (ts >= start && ts < end) sum += tx.amount;
      }
      trend.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: formatShortMonth(d, lang),
        total: sum,
      });
    }
    const maxTrend = Math.max(1, ...trend.map((b) => b.total));

    return {
      totalIncome,
      totalExpense,
      totalSavings,
      netBalance,
      monthIncome,
      monthExpense,
      monthBalance,
      monthTxCount,
      dailyAvg,
      savingsRate,
      topCatKey,
      topCatAmount,
      budgetPct,
      budgetRemaining,
      overBudget,
      trend,
      maxTrend,
    };
  }, [db, lang]);

  const filteredTransactions = useMemo(() => {
    const list =
      txFilter === 'all'
        ? db.transactions
        : db.transactions.filter((tx) => tx.type === txFilter);
    return list.slice(0, 30);
  }, [db.transactions, txFilter]);

  // Actions
  const openTxModal = (type: TransactionType) => {
    triggerHaptic('light');
    setTxInitialType(type);
    setTxModalOpen(true);
  };

  const handleSaveTx = (data: {
    type: TransactionType;
    amount: number;
    category: string;
    description: string;
  }) => {
    const now = Date.now();
    const tx: HazineTransaction = {
      id: now + Math.floor(Math.random() * 1000),
      type: data.type,
      amount: data.amount,
      category: data.category,
      description: data.description,
      date: formatRecordDate(now, lang),
      createdAt: now,
    };
    setDb((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
    }));
    setTxModalOpen(false);
    triggerHaptic('success');
    showToast(t.toastTxSaved);
  };

  const handleDeleteTx = (id: number) => {
    setDb((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
    triggerHaptic('light');
    showToast(t.toastTxDeleted);
  };

  const handleSaveSaving = (data: { name: string; amount: number; goal: string }) => {
    const now = Date.now();
    const entry: SavingEntry = {
      id: now + Math.floor(Math.random() * 1000),
      name: data.name,
      amount: data.amount,
      goal: data.goal,
      date: formatRecordDate(now, lang),
      createdAt: now,
    };
    setDb((prev) => ({
      ...prev,
      savings: [entry, ...prev.savings],
    }));
    setSavingModalOpen(false);
    triggerHaptic('success');
    showToast(t.toastSavingSaved);
  };

  const handleDeleteSaving = (id: number) => {
    setDb((prev) => ({
      ...prev,
      savings: prev.savings.filter((s) => s.id !== id),
    }));
    triggerHaptic('light');
    showToast(t.toastSavingDeleted);
  };

  const handleSaveBudget = (budget: number) => {
    setDb((prev) => ({ ...prev, budget }));
    setBudgetModalOpen(false);
    triggerHaptic('success');
    showToast(t.toastBudgetSaved);
  };

  const handleDownloadBackup = () => {
    const ok = downloadJsonFile(`hazineyar-backup-${new Date().toISOString().slice(0, 10)}.json`, {
      app: 'hazineyar',
      version: 2,
      exportedAt: new Date().toISOString(),
      ...db,
    });
    if (ok) {
      triggerHaptic('success');
      showToast(t.toastBackupReady);
    } else {
      showToast(t.toastBackupInvalid, 'danger');
    }
  };

  const handleRestoreFile = (file: File) => {
    if (file.size > 2_000_000) {
      showToast(t.toastBackupInvalid, 'danger');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const restored = parseValidatedHazineYarBackup(content);
      if (!restored) {
        triggerHaptic('warning');
        showToast(t.toastBackupInvalid, 'danger');
        return;
      }
      setDb(restored);
      setSettingsModalOpen(false);
      triggerHaptic('success');
      showToast(t.toastBackupRestored);
    };
    reader.onerror = () => showToast(t.toastBackupInvalid, 'danger');
    reader.readAsText(file);
  };

  const handleConfirmAction = () => {
    if (confirmKind === 'clearTx') {
      setDb((prev) => ({ ...prev, transactions: [] }));
      showToast(t.toastAllCleared);
    } else if (confirmKind === 'resetAll') {
      setDb({ ...EMPTY_DB, market: {} });
      setSettingsModalOpen(false);
      showToast(t.toastAppReset);
    }
    triggerHaptic('warning');
    setConfirmKind(null);
  };

  const handleChangeRefresh = (minutes: RefreshIntervalMinutes) => {
    setRefreshInterval(minutes);
    saveRefreshInterval(minutes);
    showToast(minutes === 0 ? t.toastRefreshOff : t.toastRefreshSaved);
  };

  const marketStatusText = useMemo(() => {
    if (marketLoading && Object.keys(prices).length === 0) return t.connecting;
    if (marketOffline) {
      if (priceUpdatedAt) {
        const dt = new Date(priceUpdatedAt).toLocaleString(getLocale(lang));
        return `${t.offlinePrices} (${t.lastSaved} ${dt})`;
      }
      return t.offlinePrices;
    }
    if (priceUpdatedAt) {
      const dt = new Date(priceUpdatedAt).toLocaleString(getLocale(lang));
      return `${t.updatedFrom} ${priceSource || t.marketData} • ${dt}`;
    }
    return t.connecting;
  }, [marketLoading, marketOffline, priceSource, priceUpdatedAt, prices, lang, t]);

  return (
    <div className="min-h-dvh w-full max-w-[1220px] mx-auto px-4 sm:px-6 pt-safe pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 py-3 sm:py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hy-logo flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl">
            <Wallet className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-[var(--text)] leading-tight truncate">
              {t.brand}
            </h1>
            <p className="text-xs text-[var(--muted)] truncate mt-0.5">{t.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] whitespace-nowrap shadow-xs">
            {formatTodayHeader(lang)}
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'));
            }}
            aria-label={themeMode === 'light' ? t.switchToDark : t.switchToLight}
            title={themeMode === 'light' ? t.switchToDark : t.switchToLight}
            className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl hy-btn-ghost cursor-pointer shrink-0"
          >
            {themeMode === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs sm:text-sm font-bold hy-btn-ghost cursor-pointer whitespace-nowrap"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">{t.settings}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadBackup}
            aria-label={t.backup}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs sm:text-sm font-bold hy-btn-ghost cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">{t.backup}</span>
          </button>
        </div>
      </header>

      {/* Hero Card */}
      <section className="hy-hero rounded-[26px] p-5 sm:p-7 mt-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-[var(--muted)]">{t.netBalance}</p>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span
              dir="ltr"
              className={`text-3xl sm:text-5xl font-black tracking-tight tabular-nums leading-none ${
                metrics.netBalance < 0 ? 'text-[var(--danger)]' : 'text-[var(--text)]'
              }`}
            >
              {metrics.netBalance < 0 ? '−' : ''}
              {formatNumberLocale(Math.abs(metrics.netBalance), lang)}
            </span>
            <span className="text-sm sm:text-base font-bold text-[var(--accent-text)]">
              {lang === 'en' ? 'toman' : 'تومان'}
            </span>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">{t.netBalanceSub}</p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => openTxModal('income')}
            className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-extrabold hy-btn-primary cursor-pointer whitespace-nowrap"
          >
            <ArrowDownLeft className="h-4 w-4" />
            <span>{t.addIncome}</span>
          </button>
          <button
            type="button"
            onClick={() => openTxModal('expense')}
            className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold hy-btn-ghost cursor-pointer whitespace-nowrap"
          >
            <ArrowUpRight className="h-4 w-4" />
            <span>{t.addExpense}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSavingModalOpen(true);
            }}
            className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold hy-btn-ghost cursor-pointer whitespace-nowrap"
          >
            <PiggyBank className="h-4 w-4" />
            <span>{t.addSaving}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              document.getElementById('market')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold hy-btn-ghost cursor-pointer whitespace-nowrap"
          >
            <Coins className="h-4 w-4" />
            <span>{t.marketBtn}</span>
          </button>
        </div>
      </section>

      {/* 4 KPI Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5 mt-4">
        <StatCard
          label={t.totalIncome}
          value={formatToman(metrics.totalIncome, lang)}
          icon={<TrendingUp className="h-4 w-4 text-[var(--success)]" />}
          success
        />
        <StatCard
          label={t.totalExpense}
          value={formatToman(metrics.totalExpense, lang)}
          icon={<TrendingDown className="h-4 w-4 text-[var(--danger)]" />}
          danger
        />
        <StatCard
          label={t.txCount}
          value={formatNumberLocale(db.transactions.length, lang)}
          icon={<BarChart3 className="h-4 w-4 text-[var(--muted)]" />}
        />
        <StatCard
          label={t.monthlyBudget}
          value={db.budget > 0 ? formatToman(db.budget, lang) : t.notSet}
          icon={<Target className="h-4 w-4 text-[var(--accent-text)]" />}
        />
      </section>

      {/* Main 2-Column Workspace */}
      <main className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-4 mt-4 items-start">
        {/* Left / Primary Column */}
        <div className="space-y-4 min-w-0">
          {/* Recent Transactions */}
          <section className="hy-surface rounded-[22px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
              <h2 className="text-base font-extrabold text-[var(--text)]">{t.recentTx}</h2>
              <div className="flex items-center gap-2">
                {db.transactions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmKind('clearTx')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-3 text-xs font-bold text-[var(--danger)] hover:bg-[var(--danger)]/20 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.clearAll}</span>
                  </button>
                )}
              </div>
            </div>

            {db.transactions.length > 0 && (
              <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: t.filterAll },
                    { id: 'income', label: t.income },
                    { id: 'expense', label: t.expense },
                  ] as Array<{ id: TxFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTxFilter(tab.id)}
                    className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      txFilter === tab.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border-strong)]'
                        : 'text-[var(--muted)] border border-transparent hover:text-[var(--text)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {filteredTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--accent-border)] bg-[var(--surface-inset)] py-10 px-4 text-center">
                <Wallet className="h-8 w-8 text-[var(--muted)] mb-2.5 opacity-70" />
                <p className="text-sm font-bold text-[var(--text)]">{t.noTx}</p>
                <p className="text-xs text-[var(--muted)] mt-1">{t.noTxSub}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-3 hover:border-[var(--accent-border-strong)] transition-colors"
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isIncome
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[var(--text)] truncate">
                          {tx.description || localizeCategory(tx.category, lang)}
                        </p>
                        <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">
                          {localizeCategory(tx.category, lang)} •{' '}
                          {tx.date || formatRecordDate(resolveCreatedAt(tx.createdAt, tx.id), lang)}
                        </p>
                      </div>
                      <div className="text-end shrink-0">
                        <p
                          dir="ltr"
                          className={`text-sm font-extrabold tabular-nums ${
                            isIncome ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                          }`}
                        >
                          {isIncome ? '+' : '−'}
                          {formatNumberLocale(tx.amount, lang)}
                        </p>
                        <p className="text-[10px] text-[var(--muted)]">
                          {lang === 'en' ? 'toman' : 'تومان'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTx(tx.id)}
                        aria-label={t.delete}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recorded Savings */}
          <section className="hy-surface rounded-[22px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
              <div className="flex items-center gap-2">
                <PiggyBank className="h-5 w-5 text-[var(--accent-text)]" />
                <h2 className="text-base font-extrabold text-[var(--text)]">{t.savingsTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSavingModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold hy-btn-ghost cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.addSavingShort}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[var(--muted)]">{t.totalSavings}</span>
              <span className="text-base sm:text-lg font-black text-[var(--accent-text)] tabular-nums">
                {formatToman(metrics.totalSavings, lang)}
              </span>
            </div>

            {db.savings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--accent-border)] bg-[var(--surface-inset)] py-7 px-4 text-center text-xs text-[var(--muted)]">
                {t.noSavings}
              </div>
            ) : (
              <div className="space-y-2.5">
                {db.savings.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-3"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <PiggyBank className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--text)] truncate">{s.name}</p>
                      <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">
                        {s.goal ? `${s.goal} • ` : ''}
                        {s.date || formatRecordDate(resolveCreatedAt(s.createdAt, s.id), lang)}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-[var(--accent-text)] tabular-nums shrink-0">
                      {formatToman(s.amount, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaving(s.id)}
                      aria-label={t.delete}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 6-Month Expense Trend */}
          <section className="hy-surface rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-[var(--accent-text)]" />
                <h2 className="text-base font-extrabold text-[var(--text)]">{t.expenseTrend}</h2>
              </div>
              <span className="text-xs text-[var(--muted)]">{t.last6Months}</span>
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-[170px] pt-6">
              {metrics.trend.map((b) => {
                const heightPct = b.total > 0 ? Math.max(8, Math.round((b.total / metrics.maxTrend) * 100)) : 4;
                return (
                  <div
                    key={b.key}
                    className="flex flex-col items-center justify-end h-full gap-2 min-w-0"
                    title={formatToman(b.total, lang)}
                  >
                    <span className="text-[10px] font-semibold text-[var(--muted)] tabular-nums truncate max-w-full">
                      {b.total > 0 ? formatNumberLocale(Math.round(b.total / 1000), lang) + 'k' : formatNumberLocale(0, lang)}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-xl transition-all duration-300 ${
                          b.total > 0 ? 'hy-bar' : 'bg-[var(--track-bg)]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-[var(--muted)] truncate max-w-full">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right / Secondary Column */}
        <div className="space-y-4 min-w-0">
          {/* Budget Planner */}
          <section className="hy-surface rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2.5 mb-3">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-[var(--accent-text)]" />
                <h2 className="text-base font-extrabold text-[var(--text)]">{t.budgetPlanner}</h2>
              </div>
              <button
                type="button"
                onClick={() => setBudgetModalOpen(true)}
                className="inline-flex min-h-[38px] items-center rounded-xl px-3 text-xs font-bold hy-btn-ghost cursor-pointer whitespace-nowrap"
              >
                {t.setBudget}
              </button>
            </div>

            {db.budget <= 0 ? (
              <p className="text-xs text-[var(--muted)] leading-relaxed">{t.budgetPrompt}</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-[var(--muted)]">
                    {formatToman(metrics.monthExpense, lang)} / {formatToman(db.budget, lang)}
                  </span>
                  <span
                    className={`font-extrabold tabular-nums ${
                      metrics.overBudget ? 'text-[var(--danger)]' : 'text-[var(--accent-text)]'
                    }`}
                  >
                    {formatNumberLocale(metrics.budgetPct, lang)}% {t.budgetUsed}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--track-bg)] border border-[var(--border-subtle)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      metrics.overBudget ? 'bg-[var(--danger)]' : 'hy-progress-fill'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(2, metrics.budgetPct))}%` }}
                  />
                </div>
                <p
                  className={`text-xs font-semibold ${
                    metrics.overBudget ? 'text-[var(--danger)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {metrics.overBudget
                    ? t.budgetExceeded
                    : `${t.budgetRemaining}: ${formatToman(metrics.budgetRemaining, lang)}`}
                </p>
              </div>
            )}
          </section>

          {/* Live Currency & Gold/Coin Rates */}
          <section id="market" className="hy-surface rounded-[22px] p-4 sm:p-5 scroll-mt-4">
            <div className="flex items-center justify-between gap-2.5 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <Coins className="h-5 w-5 text-[var(--accent-text)] shrink-0" />
                <h2 className="text-base font-extrabold text-[var(--text)] truncate">
                  {t.marketTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void loadMarket(true)}
                disabled={marketLoading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold hy-btn-ghost disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${marketLoading ? 'animate-spin' : ''}`} />
                <span>{marketLoading ? t.loading : t.refresh}</span>
              </button>
            </div>

            <p className="text-[11px] text-[var(--muted)] leading-relaxed mb-3.5">
              {marketStatusText}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {MARKET_ASSETS.map((asset) => {
                const row = prices[asset.symbol];
                const hasPrice = Boolean(row && row.price > 0);
                const change = row?.change_pct ?? null;
                const up = change !== null && change > 0;
                const down = change !== null && change < 0;

                return (
                  <div
                    key={asset.symbol}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3 hover:border-[var(--accent-border-strong)] transition-colors flex flex-col justify-between min-h-[96px]"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-xs font-bold text-[var(--text)] leading-snug">
                        {lang === 'en' ? asset.nameEn : asset.nameFa}
                      </span>
                      {row?.stale && (
                        <span className="text-[10px] font-semibold text-[var(--stale-text)] shrink-0">
                          {t.staleRate}
                        </span>
                      )}
                    </div>

                    <div className="mt-2">
                      <p
                        dir="ltr"
                        className={`text-sm font-black tabular-nums ${
                          hasPrice ? 'text-[var(--text)]' : 'text-[var(--muted)]'
                        }`}
                      >
                        {hasPrice ? formatNumberLocale(row.price, lang) : '—'}
                      </p>
                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span className="text-[10px] text-[var(--muted)]">
                          {hasPrice ? (lang === 'en' ? 'toman' : 'تومان') : t.priceUnavailable}
                        </span>
                        {change !== null && (
                          <span
                            dir="ltr"
                            className={`text-[10px] font-bold tabular-nums inline-flex items-center gap-0.5 ${
                              up
                                ? 'text-[var(--success)]'
                                : down
                                  ? 'text-[var(--danger)]'
                                  : 'text-[var(--muted)]'
                            }`}
                          >
                            {up ? '▲' : down ? '▼' : '•'} {Math.abs(change).toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] p-3 text-[11px] leading-relaxed text-[var(--muted)] space-y-1.5">
              <p>{t.marketNote}</p>
              <button
                type="button"
                onClick={() => openSafeExternalLink('https://iran-market.github.io/docs/')}
                className="inline-flex items-center gap-1 font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                <span>{t.sourceLabel} Iran Market Data</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </section>

          {/* Smart Financial Analysis */}
          <section className="hy-surface rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[var(--accent-text)]" />
                <h2 className="text-base font-extrabold text-[var(--text)]">{t.analysisTitle}</h2>
              </div>
              <span className="text-[11px] text-[var(--muted)]">{t.analysisSub}</span>
            </div>

            {db.transactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--accent-border)] bg-[var(--surface-inset)] py-7 px-4 text-center text-xs text-[var(--muted)]">
                {t.analysisEmpty}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <AnalysisTile label={t.totalSavings} value={formatToman(metrics.totalSavings, lang)} accent />
                  <AnalysisTile label={t.monthIncome} value={formatToman(metrics.monthIncome, lang)} success />
                  <AnalysisTile label={t.monthExpense} value={formatToman(metrics.monthExpense, lang)} danger />
                  <AnalysisTile label={t.dailyAvg} value={formatToman(metrics.dailyAvg, lang)} />
                  <AnalysisTile
                    label={t.savingsRate}
                    value={
                      metrics.savingsRate !== null
                        ? `${formatNumberLocale(metrics.savingsRate, lang)}%`
                        : '—'
                    }
                    success={metrics.savingsRate !== null && metrics.savingsRate >= 0}
                    danger={metrics.savingsRate !== null && metrics.savingsRate < 0}
                  />
                  <AnalysisTile
                    label={t.topCategory}
                    value={metrics.topCatKey ? localizeCategory(metrics.topCatKey, lang) : '—'}
                  />
                  <AnalysisTile
                    label={t.topCategoryAmount}
                    value={metrics.topCatAmount > 0 ? formatToman(metrics.topCatAmount, lang) : '—'}
                  />
                  <AnalysisTile
                    label={t.monthBalance}
                    value={formatToman(metrics.monthBalance, lang)}
                    success={metrics.monthBalance >= 0}
                    danger={metrics.monthBalance < 0}
                  />
                </div>

                <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--surface-inset)] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--muted)]">{t.assessment}</span>
                    <span className="text-[11px] text-[var(--muted)] tabular-nums">
                      {t.monthTxCount}: {formatNumberLocale(metrics.monthTxCount, lang)}
                    </span>
                  </div>
                  <p
                    className={`text-sm font-extrabold ${
                      metrics.overBudget ? 'text-[var(--danger)]' : 'text-[var(--success)]'
                    }`}
                  >
                    {db.budget <= 0
                      ? t.needBudget
                      : metrics.overBudget
                        ? t.overBudget
                        : t.withinBudget}
                  </p>
                  <p className="text-[11px] leading-relaxed text-[var(--muted)]">{t.analysisNote}</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Footer Credit */}
      <footer className="mt-8 pt-4 border-t border-[var(--border-subtle)] text-center">
        <p className="text-xs font-semibold text-[var(--muted)]">{t.credit}</p>
      </footer>

      {/* Floating Toast (above modals) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[10002] max-w-[92vw] rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold shadow-[0_14px_34px_rgba(0,0,0,0.22)] backdrop-blur-md animate-modal-rise ${
            toast.tone === 'danger'
              ? 'border-[var(--danger)]/50 bg-[var(--danger-bg)] text-[var(--danger)]'
              : 'border-[var(--accent-border-strong)] bg-[var(--toast-bg)] text-[var(--toast-text)]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* In-app Modals */}
      <TransactionModal
        open={txModalOpen}
        initialType={txInitialType}
        lang={lang}
        onClose={() => setTxModalOpen(false)}
        onSubmit={handleSaveTx}
        onError={(msg) => showToast(msg, 'danger')}
      />

      <SavingModal
        open={savingModalOpen}
        lang={lang}
        onClose={() => setSavingModalOpen(false)}
        onSubmit={handleSaveSaving}
        onError={(msg) => showToast(msg, 'danger')}
      />

      <BudgetModal
        open={budgetModalOpen}
        currentBudget={db.budget}
        lang={lang}
        onClose={() => setBudgetModalOpen(false)}
        onSubmit={handleSaveBudget}
        onError={(msg) => showToast(msg, 'danger')}
      />

      <SettingsModal
        open={settingsModalOpen}
        lang={lang}
        themeMode={themeMode}
        refreshInterval={refreshInterval}
        onClose={() => setSettingsModalOpen(false)}
        onChangeThemeMode={(next) => {
          setThemeMode(next);
          triggerHaptic('light');
        }}
        onChangeLanguage={(next) => setLang(next)}
        onChangeRefreshInterval={handleChangeRefresh}
        onDownloadBackup={handleDownloadBackup}
        onRestoreFile={handleRestoreFile}
        onRequestReset={() => setConfirmKind('resetAll')}
      />

      <ConfirmModal
        open={confirmKind !== null}
        title={confirmKind === 'resetAll' ? t.confirmResetTitle : t.confirmClearTxTitle}
        message={confirmKind === 'resetAll' ? t.confirmResetMsg : t.confirmClearTxMsg}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        onCancel={() => setConfirmKind(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  accent,
  success,
  danger,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent?: boolean;
  success?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="hy-surface rounded-[18px] p-3.5 sm:p-4 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] sm:text-xs font-semibold text-[var(--muted)] truncate">
          {label}
        </span>
        <span className="shrink-0">{icon}</span>
      </div>
      <p
        className={`mt-2 text-sm sm:text-lg font-black tabular-nums truncate ${
          danger
            ? 'text-[var(--danger)]'
            : success
              ? 'text-[var(--success)]'
              : accent
                ? 'text-[var(--accent-text)]'
                : 'text-[var(--text)]'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function AnalysisTile({
  label,
  value,
  accent,
  success,
  danger,
}: {
  label: string;
  value: string;
  accent?: boolean;
  success?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3 min-w-0">
      <p className="text-[11px] font-medium text-[var(--muted)] truncate">{label}</p>
      <p
        className={`mt-1 text-xs sm:text-sm font-extrabold tabular-nums truncate ${
          danger
            ? 'text-[var(--danger)]'
            : success
              ? 'text-[var(--success)]'
              : accent
                ? 'text-[var(--accent-text)]'
                : 'text-[var(--text)]'
        }`}
      >
        {value}
      </p>
    </div>
  );
}
