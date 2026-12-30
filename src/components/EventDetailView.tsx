import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Share2,
  Trash2,
  Undo2,
  UserPlus,
} from 'lucide-react';
import { COVER_ASSETS } from '../lib/assets';
import {
  formatJalaliDate,
  formatMoney,
  formatNumber,
  getTodayIso,
  parseMoneyInput,
  toPersianDigits,
} from '../lib/jalali';
import { sanitizePlainText } from '../lib/privacy';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  SPLIT_METHOD_LABELS,
  calculateEventBalances,
  computeMinimumTransfers,
  countNaiveTransfers,
  getCategoryBreakdown,
  getEventTotalSpend,
} from '../lib/settlement';
import { generateId } from '../lib/storage';
import type {
  BudgetPlanItem,
  EventGroup,
  EventTab,
  Expense,
  ExpenseCategory,
  SettlementRecord,
} from '../types/app';
import { AppImage } from './AppImage';
import { ExpenseModal } from './ExpenseModal';
import { ShareSheetModal } from './ShareSheetModal';

interface EventDetailViewProps {
  event: EventGroup;
  initialTab?: EventTab;
  onTabChange: (tab: EventTab) => void;
  onBack: () => void;
  onUpdateEvent: (updated: EventGroup) => void;
  onEditEventMeta: () => void;
  onDeleteEvent: (eventId: string) => void;
  onToast: (message: string) => void;
  onRegisterBackModal?: (closeFn: (() => void) | null) => void;
}

export function EventDetailView({
  event,
  initialTab = 'expenses',
  onTabChange,
  onBack,
  onUpdateEvent,
  onEditEventMeta,
  onDeleteEvent,
  onToast,
  onRegisterBackModal,
}: EventDetailViewProps) {
  const [activeTab, setActiveTab] = useState<EventTab>(initialTab);
  const [expenseSearch, setExpenseSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState(false);
  const [confirmDeleteExpId, setConfirmDeleteExpId] = useState<string | null>(null);
  const [newMemberName, setNewMemberName] = useState('');
  const [editingBudgetCat, setEditingBudgetCat] = useState<ExpenseCategory | null>(null);
  const [budgetInputRaw, setBudgetInputRaw] = useState('');

  useEffect(() => {
    if (!onRegisterBackModal) return;
    if (expenseModalOpen) {
      onRegisterBackModal(() => {
        setExpenseModalOpen(false);
        setEditingExpense(null);
      });
    } else if (shareOpen) {
      onRegisterBackModal(() => setShareOpen(false));
    } else if (confirmDeleteEvent) {
      onRegisterBackModal(() => setConfirmDeleteEvent(false));
    } else {
      onRegisterBackModal(null);
    }
    return () => {
      onRegisterBackModal(null);
    };
  }, [confirmDeleteEvent, expenseModalOpen, onRegisterBackModal, shareOpen]);

  const nameMap = useMemo(
    () => new Map(event.members.map((m) => [m.id, m.name])),
    [event.members]
  );

  const totalSpend = useMemo(() => getEventTotalSpend(event), [event]);
  const balances = useMemo(() => calculateEventBalances(event), [event]);
  const transfers = useMemo(() => computeMinimumTransfers(balances), [balances]);
  const naiveCount = useMemo(() => countNaiveTransfers(event), [event]);
  const categoryBreakdown = useMemo(() => getCategoryBreakdown(event), [event]);

  const filteredExpenses = useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return [...event.expenses]
      .filter((e) => (categoryFilter === 'all' ? true : e.category === categoryFilter))
      .filter((e) =>
        q
          ? e.title.toLowerCase().includes(q) ||
            (e.note ?? '').toLowerCase().includes(q) ||
            (nameMap.get(e.paidBy) ?? '').toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [categoryFilter, event.expenses, expenseSearch, nameMap]);

  const switchTab = (tab: EventTab) => {
    setActiveTab(tab);
    onTabChange(tab);
  };

  const handleSaveExpense = (saved: Expense) => {
    const exists = event.expenses.some((e) => e.id === saved.id);
    const nextExpenses = exists
      ? event.expenses.map((e) => (e.id === saved.id ? saved : e))
      : [saved, ...event.expenses];
    onUpdateEvent({ ...event, expenses: nextExpenses, updatedAt: Date.now() });
    setExpenseModalOpen(false);
    setEditingExpense(null);
    onToast(exists ? 'هزینه با موفقیت ویرایش شد.' : 'هزینه جدید ثبت و تراز اعضا به‌روزرسانی شد.');
  };

  const handleDeleteExpense = (expId: string) => {
    onUpdateEvent({
      ...event,
      expenses: event.expenses.filter((e) => e.id !== expId),
      updatedAt: Date.now(),
    });
    setConfirmDeleteExpId(null);
    onToast('هزینه حذف شد و حساب‌ها بازشماری شدند.');
  };

  const handleRecordSettlement = (fromMemberId: string, toMemberId: string, amount: number) => {
    const record: SettlementRecord = {
      id: generateId('stl'),
      fromMemberId,
      toMemberId,
      amount,
      date: getTodayIso(),
      note: 'تسویه پیشنهادی',
      createdAt: Date.now(),
    };
    onUpdateEvent({
      ...event,
      settlements: [record, ...event.settlements],
      updatedAt: Date.now(),
    });
    onToast('تسویه ثبت شد و تراز اعضا به‌روزرسانی شد.');
  };

  const handleUndoSettlement = (stlId: string) => {
    onUpdateEvent({
      ...event,
      settlements: event.settlements.filter((s) => s.id !== stlId),
      updatedAt: Date.now(),
    });
    onToast('رکورد تسویه لغو شد.');
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlainText(newMemberName, 40);
    if (!clean) return;
    onUpdateEvent({
      ...event,
      members: [...event.members, { id: generateId('m'), name: clean, defaultWeight: 1 }],
      updatedAt: Date.now(),
    });
    setNewMemberName('');
    onToast(`«${clean}» به رویداد اضافه شد.`);
  };

  const handleSaveCategoryBudget = (cat: ExpenseCategory) => {
    const amount = parseMoneyInput(budgetInputRaw);
    const others = event.budgetByCategory.filter((b) => b.category !== cat);
    const nextBudget: BudgetPlanItem[] =
      amount > 0 ? [...others, { category: cat, plannedAmount: amount }] : others;
    onUpdateEvent({
      ...event,
      budgetByCategory: nextBudget,
      updatedAt: Date.now(),
    });
    setEditingBudgetCat(null);
    setBudgetInputRaw('');
    onToast('سقف بودجه این دسته به‌روزرسانی شد.');
  };

  const budgetPct =
    event.budgetTotal > 0 ? Math.round((totalSpend / event.budgetTotal) * 100) : null;

  return (
    <div className="animate-panel-enter space-y-6">
      {/* Desktop Back breadcrumb */}
      <div className="no-print hidden items-center justify-between md:flex">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[38px] items-center gap-1.5 text-sm font-medium text-[#52625E] transition-colors hover:text-[#0F1F1D] dark:text-[#93A4A0] dark:hover:text-[#ECF2F0]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به فهرست رویدادها</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEditEventMeta}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4DCDA] bg-white px-3 text-xs font-medium text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>ویرایش رویداد</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateEvent({ ...event, archived: !event.archived, updatedAt: Date.now() });
              onToast(event.archived ? 'رویداد از بایگانی خارج شد.' : 'رویداد به بایگانی منتقل شد.');
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4DCDA] bg-white px-3 text-xs font-medium text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{event.archived ? 'خروج از بایگانی' : 'بایگانی'}</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteEvent(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E6C5C5] bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-[#512C2C] dark:bg-[#131C1A] dark:text-red-300 dark:hover:bg-red-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>حذف</span>
          </button>
        </div>
      </div>

      {/* Inline delete confirmation */}
      {confirmDeleteEvent && (
        <div
          role="alert"
          className="no-print flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center dark:border-red-900/60 dark:bg-red-950/30"
        >
          <p className="text-sm font-medium text-red-900 dark:text-red-200">
            آیا از حذف کامل رویداد «{event.name}» و تمامی هزینه‌های آن مطمئن هستید؟ این عمل قابل بازگشت نیست.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteEvent(false)}
              className="min-h-[40px] rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-xs font-medium text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => onDeleteEvent(event.id)}
              className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800"
            >
              بله، حذف شود
            </button>
          </div>
        </div>
      )}

      {/* Event Summary Header */}
      <section className="overflow-hidden rounded-2xl border border-[#E0E5E3] bg-white dark:border-[#22302D] dark:bg-[#131C1A]">
        <div className="relative h-36 w-full sm:h-44">
          <AppImage src={COVER_ASSETS[event.cover]} alt={event.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
          <div className="absolute bottom-0 right-0 left-0 flex flex-col justify-between gap-2 p-5 text-white sm:flex-row sm:items-end">
            <div>
              <p className="text-xs text-white/85">
                {toPersianDigits(event.members.length)} عضو
                <span className="mx-1.5" aria-hidden="true">·</span>
                {toPersianDigits(event.expenses.length)} هزینه ثبت‌شده
              </p>
              <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">{event.name}</h1>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 whitespace-nowrap"
              >
                <Share2 className="h-4 w-4" />
                <span>گزارش و اشتراک</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingExpense(null);
                  setExpenseModalOpen(true);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0B6E63] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#08554C] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>ثبت هزینه</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-[#EAEFED] sm:grid-cols-4 sm:divide-y-0 sm:divide-x sm:divide-x-reverse dark:divide-[#202D2A]">
          <div className="p-4">
            <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">جمع کل هزینه‌ها</p>
            <p className="mt-1 text-base font-bold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
              {formatMoney(totalSpend, event.currency)}
            </p>
          </div>
          <div className="border-r border-[#EAEFED] p-4 sm:border-r-0 dark:border-[#202D2A]">
            <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">میانگین هر عضو</p>
            <p className="mt-1 text-base font-bold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
              {formatMoney(
                event.members.length > 0 ? Math.round(totalSpend / event.members.length) : 0,
                event.currency
              )}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">انتقال لازم برای تسویه</p>
            <p className="mt-1 text-base font-bold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
              {transfers.length === 0 ? 'تسویه‌شده' : `${toPersianDigits(transfers.length)} انتقال`}
            </p>
          </div>
          <div className="border-r border-[#EAEFED] p-4 sm:border-r-0 dark:border-[#202D2A]">
            <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">وضعیت بودجه</p>
            <p className="mt-1 text-base font-bold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
              {budgetPct === null ? 'تعریف‌نشده' : `${toPersianDigits(budgetPct)}٪ مصرف`}
            </p>
          </div>
        </div>
      </section>

      {/* Mobile quick manage row */}
      <div className="no-print flex items-center gap-2 md:hidden">
        <button
          type="button"
          onClick={onEditEventMeta}
          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D4DCDA] bg-white text-xs font-medium text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>ویرایش</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onUpdateEvent({ ...event, archived: !event.archived, updatedAt: Date.now() });
            onToast(event.archived ? 'از بایگانی خارج شد.' : 'بایگانی شد.');
          }}
          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D4DCDA] bg-white text-xs font-medium text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
        >
          <Archive className="h-3.5 w-3.5" />
          <span>{event.archived ? 'فعال‌سازی' : 'بایگانی'}</span>
        </button>
        <button
          type="button"
          onClick={() => setConfirmDeleteEvent(true)}
          className="flex min-h-[40px] items-center justify-center rounded-lg border border-[#E6C5C5] bg-white px-3 text-xs font-medium text-red-700 dark:border-[#512C2C] dark:bg-[#131C1A] dark:text-red-300"
          aria-label="حذف رویداد"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="no-print flex items-center gap-1 overflow-x-auto rounded-xl bg-[#EAEFED] p-1 dark:bg-[#16211E]">
        {(
          [
            { id: 'expenses', label: `هزینه‌ها (${toPersianDigits(event.expenses.length)})` },
            { id: 'settlement', label: `تسویه هوشمند (${toPersianDigits(transfers.length)})` },
            { id: 'budget', label: 'بودجه و دسته‌ها' },
            { id: 'members', label: `اعضا (${toPersianDigits(event.members.length)})` },
          ] as Array<{ id: EventTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchTab(tab.id)}
            className={`min-h-[40px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
              activeTab === tab.id
                ? 'bg-white text-[#0F1F1D] shadow-sm dark:bg-[#0C1211] dark:text-[#ECF2F0]'
                : 'text-[#52625E] hover:text-[#0F1F1D] dark:text-[#93A4A0] dark:hover:text-[#ECF2F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: EXPENSES */}
      {activeTab === 'expenses' && (
        <section className="space-y-4">
          <div className="no-print flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8A86]" aria-hidden="true" />
              <input
                type="search"
                value={expenseSearch}
                onChange={(e) => setExpenseSearch(e.target.value)}
                placeholder="جستجو در عنوان، پرداخت‌کننده یا یادداشت..."
                className="min-h-[42px] w-full rounded-lg border border-[#D4DCDA] bg-white pr-9 pl-3 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
              />
            </div>
            <select
              aria-label="فیلتر دسته‌بندی"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
              className="min-h-[42px] rounded-lg border border-[#D4DCDA] bg-white px-3 text-sm text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
            >
              <option value="all">همه دسته‌ها</option>
              {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CFD8D5] bg-white px-6 py-12 text-center dark:border-[#283935] dark:bg-[#131C1A]">
              <p className="text-sm font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
                هنوز هزینه‌ای ثبت نشده است
              </p>
              <p className="mt-1 text-xs text-[#52625E] dark:text-[#93A4A0]">
                اولین هزینه را اضافه کنید تا سهم هر عضو و انتقال‌های تسویه فوراً محاسبه شود.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingExpense(null);
                  setExpenseModalOpen(true);
                }}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0B6E63] px-5 text-sm font-semibold text-white hover:bg-[#08554C] dark:bg-[#198C7E]"
              >
                <Plus className="h-4 w-4" />
                <span>ثبت اولین هزینه</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EAEFED] overflow-hidden rounded-2xl border border-[#E0E5E3] bg-white dark:divide-[#202D2A] dark:border-[#22302D] dark:bg-[#131C1A]">
              {filteredExpenses.map((exp) => {
                const payerName = nameMap.get(exp.paidBy) ?? 'عضو حذف‌شده';
                const confirming = confirmDeleteExpId === exp.id;
                return (
                  <div key={exp.id} className="p-4 transition-colors hover:bg-[#FAFBFA] sm:px-5 dark:hover:bg-[#17221F]">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs text-[#52625E] dark:text-[#93A4A0]">
                          <span>{CATEGORY_LABELS[exp.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatJalaliDate(exp.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{SPLIT_METHOD_LABELS[exp.splitMethod]}</span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-[#0F1F1D] sm:text-[15px] dark:text-[#ECF2F0]">
                          {exp.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#52625E] dark:text-[#93A4A0]">
                          پرداخت توسط <strong className="font-semibold text-[#0F1F1D] dark:text-[#ECF2F0]">{payerName}</strong>
                          {exp.note ? ` · ${exp.note}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span className="text-base font-bold text-[#0F1F1D] tabular-nums whitespace-nowrap dark:text-[#ECF2F0]">
                          {formatMoney(exp.amount, event.currency)}
                        </span>

                        <div className="no-print flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpense(exp);
                              setExpenseModalOpen(true);
                            }}
                            aria-label={`ویرایش ${exp.title}`}
                            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#52625E] hover:bg-[#EEF1F0] hover:text-[#0F1F1D] dark:text-[#93A4A0] dark:hover:bg-[#1E2E2A]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExpId(confirming ? null : exp.id)}
                            aria-label={`حذف ${exp.title}`}
                            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#7A8A86] hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {confirming && (
                      <div className="mt-3 flex items-center justify-end gap-2 border-t border-[#EAEFED] pt-3 dark:border-[#22302D]">
                        <span className="ml-auto text-xs text-red-700 dark:text-red-300">
                          این هزینه حذف شود؟
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteExpId(null)}
                          className="min-h-[34px] rounded-md border border-[#D4DCDA] px-3 text-xs font-medium text-[#52625E] dark:border-[#2A3A36] dark:text-[#93A4A0]"
                        >
                          انصراف
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="min-h-[34px] rounded-md bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800"
                        >
                          حذف
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: SETTLEMENT */}
      {activeTab === 'settlement' && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-[#E0E5E3] bg-white p-5 sm:p-6 dark:border-[#22302D] dark:bg-[#131C1A]">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
                  مسیر بهینه تسویه (کمینه‌سازی تعداد انتقال‌ها)
                </h2>
                <p className="mt-1 text-xs text-[#52625E] dark:text-[#93A4A0]">
                  {naiveCount > transfers.length && transfers.length > 0
                    ? `به‌جای ${toPersianDigits(naiveCount)} انتقال پراکنده، همه حساب‌ها تنها با ${toPersianDigits(transfers.length)} انتقال صاف می‌شود.`
                    : 'الگوریتم تراز جمعی، کمترین انتقال لازم برای تسویه کامل را محاسبه می‌کند.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="no-print inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#0B6E63] px-4 text-xs font-semibold text-[#0B6E63] hover:bg-[#E5F2F0] whitespace-nowrap dark:border-[#38B6A7] dark:text-[#38B6A7] dark:hover:bg-[#162C28]"
              >
                <Share2 className="h-4 w-4" />
                <span>ارسال صورتحساب به گروه</span>
              </button>
            </div>

            {transfers.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-xl bg-[#F2F8F6] px-5 py-10 text-center dark:bg-[#11201D]">
                <CheckCircle2 className="h-8 w-8 text-[#0B6E63] dark:text-[#38B6A7]" aria-hidden="true" />
                <p className="mt-2.5 text-sm font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
                  تمام حساب‌های این رویداد تسویه کامل شده است
                </p>
                <p className="mt-1 text-xs text-[#52625E] dark:text-[#93A4A0]">
                  هیچ بدهی یا بستانکاری باز باقی نمانده است.
                </p>
              </div>
            ) : (
              <div className="mt-5 divide-y divide-[#EAEFED] dark:divide-[#202D2A]">
                {transfers.map((t, idx) => {
                  const fromName = nameMap.get(t.fromMemberId) ?? 'عضو';
                  const toName = nameMap.get(t.toMemberId) ?? 'عضو';
                  return (
                    <div
                      key={`${t.fromMemberId}-${t.toMemberId}-${idx}`}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-sm text-[#0F1F1D] dark:text-[#ECF2F0]">
                        <span className="font-bold">{fromName}</span>
                        <ArrowLeft className="h-4 w-4 text-[#7A8A86]" aria-hidden="true" />
                        <span className="font-bold">{toName}</span>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span className="text-base font-bold text-[#0B6E63] tabular-nums dark:text-[#38B6A7]">
                          {formatMoney(t.amount, event.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRecordSettlement(t.fromMemberId, t.toMemberId, t.amount)}
                          className="no-print min-h-[40px] rounded-lg bg-[#0B6E63] px-3.5 text-xs font-semibold text-white hover:bg-[#08554C] whitespace-nowrap dark:bg-[#198C7E]"
                        >
                          ثبت پرداخت‌شده
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {event.settlements.length > 0 && (
            <div className="rounded-2xl border border-[#E0E5E3] bg-white p-5 sm:p-6 dark:border-[#22302D] dark:bg-[#131C1A]">
              <h3 className="text-sm font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
                تسویه‌های ثبت‌شده ({toPersianDigits(event.settlements.length)})
              </h3>
              <div className="mt-3 divide-y divide-[#EAEFED] dark:divide-[#202D2A]">
                {event.settlements.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium text-[#0F1F1D] dark:text-[#ECF2F0]">
                        {nameMap.get(s.fromMemberId) ?? 'عضو'} به {nameMap.get(s.toMemberId) ?? 'عضو'}
                      </p>
                      <p className="text-xs text-[#52625E] tabular-nums dark:text-[#93A4A0]">
                        {formatJalaliDate(s.date)}
                        {s.note ? ` · ${s.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
                        {formatMoney(s.amount, event.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUndoSettlement(s.id)}
                        className="no-print inline-flex min-h-[36px] items-center gap-1 rounded-md px-2 text-xs text-[#52625E] hover:bg-[#EEF1F0] dark:text-[#93A4A0] dark:hover:bg-[#1B2825]"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        <span>لغو</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB: BUDGET */}
      {activeTab === 'budget' && (
        <section className="rounded-2xl border border-[#E0E5E3] bg-white p-5 sm:p-6 dark:border-[#22302D] dark:bg-[#131C1A]">
          <div className="flex flex-col justify-between gap-2 border-b border-[#EAEFED] pb-4 sm:flex-row sm:items-end dark:border-[#202D2A]">
            <div>
              <h2 className="text-base font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
                مقایسه بودجه برنامه‌ریزی‌شده با هزینه واقعی
              </h2>
              <p className="mt-1 text-xs text-[#52625E] dark:text-[#93A4A0]">
                برای هر دسته‌بندی سقف بودجه مشخص کنید تا پیش از پایان رویداد کنترل خرج داشته باشید.
              </p>
            </div>
            {event.budgetTotal > 0 && (
              <p className="text-xs font-medium text-[#52625E] tabular-nums dark:text-[#93A4A0]">
                سقف کل رویداد: <strong className="text-[#0F1F1D] dark:text-[#ECF2F0]">{formatMoney(event.budgetTotal, event.currency)}</strong>
              </p>
            )}
          </div>

          <div className="mt-4 divide-y divide-[#EAEFED] dark:divide-[#202D2A]">
            {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => {
              const row = categoryBreakdown.find((b) => b.category === cat);
              const actual = row?.amount ?? 0;
              const planned =
                event.budgetByCategory.find((b) => b.category === cat)?.plannedAmount ?? 0;
              const pct = planned > 0 ? Math.round((actual / planned) * 100) : null;
              const isOver = pct !== null && pct > 100;
              const isEditingThis = editingBudgetCat === cat;

              return (
                <div key={cat} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-[#0F1F1D] dark:text-[#ECF2F0]">
                        {CATEGORY_LABELS[cat]}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="text-[#0F1F1D] dark:text-[#ECF2F0]">
                        هزینه: <strong>{formatMoney(actual, event.currency)}</strong>
                      </span>
                      {!isEditingThis && (
                        <>
                          <span className="text-[#52625E] dark:text-[#93A4A0]">
                            بودجه: {planned > 0 ? formatMoney(planned, event.currency) : 'تعیین‌نشده'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBudgetCat(cat);
                              setBudgetInputRaw(planned > 0 ? formatNumber(planned) : '');
                            }}
                            className="no-print font-semibold text-[#0B6E63] hover:underline dark:text-[#38B6A7]"
                          >
                            {planned > 0 ? 'ویرایش' : 'تعیین'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditingThis && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={budgetInputRaw}
                        onChange={(e) => {
                          const val = parseMoneyInput(e.target.value);
                          setBudgetInputRaw(val > 0 ? formatNumber(val) : '');
                        }}
                        placeholder="سقف بودجه این دسته..."
                        className="min-h-[40px] flex-1 rounded-lg border border-[#D4DCDA] bg-white px-3 text-sm tabular-nums dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveCategoryBudget(cat)}
                        className="min-h-[40px] rounded-lg bg-[#0B6E63] px-4 text-xs font-semibold text-white dark:bg-[#198C7E]"
                      >
                        ذخیره
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBudgetCat(null)}
                        className="min-h-[40px] rounded-lg px-3 text-xs text-[#52625E] dark:text-[#93A4A0]"
                      >
                        انصراف
                      </button>
                    </div>
                  )}

                  {pct !== null && (
                    <div className="mt-2">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAEFED] dark:bg-[#1E2B28]">
                        <div
                          className={`h-full rounded-full ${isOver ? 'bg-[#B45309]' : ''}`}
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: isOver ? undefined : CATEGORY_COLORS[cat],
                          }}
                        />
                      </div>
                      <p className={`mt-1 text-[11px] tabular-nums ${isOver ? 'font-medium text-[#B45309] dark:text-[#F59E0B]' : 'text-[#52625E] dark:text-[#93A4A0]'}`}>
                        {isOver
                          ? `${toPersianDigits(pct)}٪ مصرف (عبور از بودجه به مقدار ${formatMoney(actual - planned, event.currency)})`
                          : `${toPersianDigits(pct)}٪ مصرف (${formatMoney(planned - actual, event.currency)} باقی‌مانده)`}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB: MEMBERS */}
      {activeTab === 'members' && (
        <section className="space-y-5">
          <div className="overflow-x-auto rounded-2xl border border-[#E0E5E3] bg-white dark:border-[#22302D] dark:bg-[#131C1A]">
            <table className="w-full min-w-[540px] text-right text-sm">
              <thead>
                <tr className="border-b border-[#E0E5E3] text-xs font-semibold text-[#52625E] dark:border-[#22302D] dark:text-[#93A4A0]">
                  <th className="px-5 py-3.5">عضو</th>
                  <th className="px-4 py-3.5">مجموع پرداختی</th>
                  <th className="px-4 py-3.5">سهم کل</th>
                  <th className="px-4 py-3.5">تسویه‌های انجام‌شده</th>
                  <th className="px-5 py-3.5">تراز نهایی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFED] tabular-nums dark:divide-[#202D2A]">
                {balances.map((b) => (
                  <tr key={b.memberId}>
                    <td className="px-5 py-3.5 font-semibold text-[#0F1F1D] dark:text-[#ECF2F0]">
                      {b.name}
                    </td>
                    <td className="px-4 py-3.5 text-[#354541] dark:text-[#C5D3CF]">
                      {formatMoney(b.totalPaid, event.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-[#354541] dark:text-[#C5D3CF]">
                      {formatMoney(b.totalShare, event.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#52625E] dark:text-[#93A4A0]">
                      {b.settledOut === 0 && b.settledIn === 0
                        ? '—'
                        : `${b.settledOut > 0 ? `پرداخت ${formatNumber(b.settledOut)}` : ''}${b.settledOut > 0 && b.settledIn > 0 ? ' · ' : ''}${b.settledIn > 0 ? `دریافت ${formatNumber(b.settledIn)}` : ''}`}
                    </td>
                    <td className="px-5 py-3.5 font-bold">
                      {b.netBalance > 0 ? (
                        <span className="text-[#0B6E63] dark:text-[#38B6A7]">
                          بستانکار: {formatMoney(b.netBalance, event.currency)}
                        </span>
                      ) : b.netBalance < 0 ? (
                        <span className="text-[#B45309] dark:text-[#F59E0B]">
                          بدهکار: {formatMoney(-b.netBalance, event.currency)}
                        </span>
                      ) : (
                        <span className="text-[#52625E] dark:text-[#93A4A0]">تسویه‌شده</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddMember}
            className="no-print flex flex-col gap-2.5 rounded-2xl border border-[#E0E5E3] bg-white p-4 sm:flex-row sm:items-center dark:border-[#22302D] dark:bg-[#131C1A]"
          >
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="افزودن عضو جدید به این رویداد..."
              maxLength={40}
              className="min-h-[44px] flex-1 rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#0B6E63] px-5 text-sm font-semibold text-white hover:bg-[#08554C] whitespace-nowrap dark:bg-[#198C7E]"
            >
              <UserPlus className="h-4 w-4" />
              <span>افزودن عضو</span>
            </button>
          </form>
        </section>
      )}

      {expenseModalOpen && (
        <ExpenseModal
          members={event.members}
          currency={event.currency}
          initialExpense={editingExpense}
          onClose={() => {
            setExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          onSave={handleSaveExpense}
        />
      )}

      {shareOpen && (
        <ShareSheetModal
          event={event}
          onClose={() => setShareOpen(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
}
