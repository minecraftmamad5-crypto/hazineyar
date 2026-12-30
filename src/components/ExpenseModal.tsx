import { useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  formatMoney,
  formatNumber,
  getCurrencyLabel,
  getTodayIso,
  parseMoneyInput,
  toEnglishDigits,
  toPersianDigits,
} from '../lib/jalali';
import { detectSensitiveData, maskSensitiveTokens, sanitizePlainText } from '../lib/privacy';
import {
  CATEGORY_LABELS,
  SPLIT_METHOD_LABELS,
  previewSplitShares,
} from '../lib/settlement';
import { generateId } from '../lib/storage';
import type {
  CurrencyUnit,
  Expense,
  ExpenseCategory,
  Member,
  SplitEntry,
  SplitMethod,
} from '../types/app';
import { JalaliDatePicker } from './JalaliDatePicker';

interface ExpenseModalProps {
  members: Member[];
  currency: CurrencyUnit;
  initialExpense?: Expense | null;
  onClose: () => void;
  onSave: (expense: Expense) => void;
}

export function ExpenseModal({
  members,
  currency,
  initialExpense,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const isEditing = Boolean(initialExpense);
  const [title, setTitle] = useState(initialExpense?.title ?? '');
  const [amountRaw, setAmountRaw] = useState(
    initialExpense ? formatNumber(initialExpense.amount) : ''
  );
  const [category, setCategory] = useState<ExpenseCategory>(initialExpense?.category ?? 'food');
  const [date, setDate] = useState(initialExpense?.date ?? getTodayIso());
  const [paidBy, setPaidBy] = useState(initialExpense?.paidBy ?? members[0]?.id ?? '');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(initialExpense?.splitMethod ?? 'equal');
  const [note, setNote] = useState(initialExpense?.note ?? '');
  const [error, setError] = useState('');

  const [splits, setSplits] = useState<SplitEntry[]>(() => {
    if (initialExpense) {
      const existing = new Map(initialExpense.splits.map((s) => [s.memberId, s]));
      return members.map((m) => {
        const found = existing.get(m.id);
        return (
          found ?? {
            memberId: m.id,
            included: false,
            weight: m.defaultWeight,
            amount: 0,
            percent: 0,
          }
        );
      });
    }
    const equalPct = members.length > 0 ? Math.floor(100 / members.length) : 0;
    return members.map((m, i) => ({
      memberId: m.id,
      included: true,
      weight: m.defaultWeight,
      amount: 0,
      percent: i === 0 ? 100 - equalPct * (members.length - 1) : equalPct,
    }));
  });

  const amount = parseMoneyInput(amountRaw);
  const includedSplits = splits.filter((s) => s.included);

  const sensitiveWarning = useMemo(() => {
    return detectSensitiveData(title) || detectSensitiveData(note);
  }, [title, note]);

  const previewShares = useMemo(
    () => previewSplitShares(amount, splitMethod, splits),
    [amount, splitMethod, splits]
  );

  const exactSum = includedSplits.reduce((sum, s) => sum + (s.amount ?? 0), 0);
  const percentSum = includedSplits.reduce((sum, s) => sum + (s.percent ?? 0), 0);

  const updateSplit = (memberId: string, patch: Partial<SplitEntry>) => {
    setSplits((prev) =>
      prev.map((s) => (s.memberId === memberId ? { ...s, ...patch } : s))
    );
  };

  const handleToggleAll = (checked: boolean) => {
    setSplits((prev) => prev.map((s) => ({ ...s, included: checked })));
  };

  const handleMaskWarning = () => {
    setTitle((prev) => maskSensitiveTokens(prev));
    setNote((prev) => maskSensitiveTokens(prev));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(title, 100);
    if (!cleanTitle) {
      setError('لطفاً عنوان هزینه را بنویسید.');
      return;
    }
    if (amount <= 0) {
      setError('لطفاً مبلغ معتبری بزرگ‌تر از صفر وارد کنید.');
      return;
    }
    if (includedSplits.length === 0) {
      setError('حداقل یک عضو باید در تقسیم این هزینه شرکت داشته باشد.');
      return;
    }
    if (splitMethod === 'exact' && exactSum !== amount) {
      setError(
        `جمع مبالغ واردشده (${formatMoney(exactSum, currency)}) با کل هزینه (${formatMoney(amount, currency)}) برابر نیست.`
      );
      return;
    }
    if (splitMethod === 'percent' && Math.abs(percentSum - 100) > 0.01) {
      setError(`جمع درصدها باید دقیقاً ۱۰۰٪ باشد (فعلاً ${toPersianDigits(percentSum)}٪).`);
      return;
    }

    const expense: Expense = {
      id: initialExpense?.id ?? generateId('exp'),
      title: cleanTitle,
      amount,
      category,
      date,
      paidBy,
      splitMethod,
      splits,
      note: sanitizePlainText(note, 240) || undefined,
      createdAt: initialExpense?.createdAt ?? Date.now(),
    };

    onSave(expense);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="animate-panel-enter flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#E0E5E3] bg-white shadow-xl md:rounded-2xl dark:border-[#22302D] dark:bg-[#131C1A]">
        <div className="flex items-center justify-between border-b border-[#E0E5E3] px-5 py-4 dark:border-[#22302D]">
          <h2 id="expense-modal-title" className="text-lg font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
            {isEditing ? 'ویرایش هزینه' : 'ثبت هزینه جدید'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="flex min-h-[44px] min-w-[44px] -ml-2 items-center justify-center rounded-lg text-[#52625E] hover:bg-[#EEF1F0] dark:text-[#93A4A0] dark:hover:bg-[#1C2A27]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-title" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                عنوان هزینه
              </label>
              <input
                id="exp-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="مثلاً: ناهار بین‌راهی یا خرید میوه"
                maxLength={100}
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
            </div>

            <div>
              <label htmlFor="exp-amount" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                مبلغ ({getCurrencyLabel(currency)})
              </label>
              <input
                id="exp-amount"
                type="text"
                inputMode="numeric"
                value={amountRaw}
                onChange={(e) => {
                  const val = parseMoneyInput(e.target.value);
                  setAmountRaw(val > 0 ? formatNumber(val) : '');
                  if (error) setError('');
                }}
                placeholder="مثلاً: ۸۵۰٬۰۰۰"
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm font-semibold text-[#0F1F1D] tabular-nums placeholder:font-normal placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-payer" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                پرداخت‌کننده
              </label>
              <select
                id="exp-payer"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3 text-sm text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="exp-category" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                دسته‌بندی
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3 text-sm text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              >
                {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <JalaliDatePicker value={date} onChange={setDate} />

          {/* Split Method & Member Shares */}
          <div className="space-y-3 rounded-xl border border-[#E0E5E3] bg-[#F8FAF9] p-4 dark:border-[#22302D] dark:bg-[#0E1614]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0F1F1D] dark:text-[#ECF2F0]">
                روش تقسیم هزینه
              </span>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => handleToggleAll(true)}
                  className="font-medium text-[#0B6E63] hover:underline dark:text-[#38B6A7]"
                >
                  انتخاب همه
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAll(false)}
                  className="text-[#52625E] hover:underline dark:text-[#93A4A0]"
                >
                  لغو همه
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EAEFED] p-1 sm:grid-cols-4 dark:bg-[#172320]">
              {(['equal', 'weighted', 'exact', 'percent'] as SplitMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setSplitMethod(m);
                    if (error) setError('');
                  }}
                  className={`min-h-[36px] rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    splitMethod === m
                      ? 'bg-white text-[#0F1F1D] shadow-sm dark:bg-[#0C1211] dark:text-[#ECF2F0]'
                      : 'text-[#52625E] dark:text-[#93A4A0]'
                  }`}
                >
                  {SPLIT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>

            <div className="divide-y divide-[#E4E9E7] dark:divide-[#1E2C28]">
              {members.map((member) => {
                const entry = splits.find((s) => s.memberId === member.id) ?? {
                  memberId: member.id,
                  included: false,
                  weight: member.defaultWeight,
                };
                const shareAmount = previewShares[member.id] ?? 0;

                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm text-[#0F1F1D] dark:text-[#ECF2F0]">
                      <input
                        type="checkbox"
                        checked={entry.included}
                        onChange={(e) => updateSplit(member.id, { included: e.target.checked })}
                        className="h-4 w-4 rounded border-[#BFCAC7] accent-[#0B6E63]"
                      />
                      <span className={entry.included ? 'font-medium' : 'text-[#849490]'}>
                        {member.name}
                      </span>
                    </label>

                    <div className="flex items-center gap-2.5">
                      {entry.included && splitMethod === 'weighted' && (
                        <input
                          type="number"
                          min={0.5}
                          max={20}
                          step={0.5}
                          aria-label={`ضریب سهم ${member.name}`}
                          value={entry.weight ?? 1}
                          onChange={(e) =>
                            updateSplit(member.id, {
                              weight: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="min-h-[36px] w-16 rounded-md border border-[#D4DCDA] bg-white px-2 text-center text-xs tabular-nums dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
                        />
                      )}

                      {entry.included && splitMethod === 'exact' && (
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`مبلغ سهم ${member.name}`}
                          value={entry.amount ? formatNumber(entry.amount) : ''}
                          onChange={(e) =>
                            updateSplit(member.id, { amount: parseMoneyInput(e.target.value) })
                          }
                          placeholder="مبلغ"
                          className="min-h-[36px] w-28 rounded-md border border-[#D4DCDA] bg-white px-2 text-xs tabular-nums dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
                        />
                      )}

                      {entry.included && splitMethod === 'percent' && (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`درصد سهم ${member.name}`}
                            value={entry.percent ?? 0}
                            onChange={(e) => {
                              const cleaned = toEnglishDigits(e.target.value).replace(/[^\d.]/g, '');
                              updateSplit(member.id, {
                                percent: Math.min(100, Number(cleaned) || 0),
                              });
                            }}
                            className="min-h-[36px] w-16 rounded-md border border-[#D4DCDA] bg-white px-2 text-center text-xs tabular-nums dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
                          />
                          <span className="text-xs text-[#52625E] dark:text-[#93A4A0]">٪</span>
                        </div>
                      )}

                      <span className="min-w-[88px] text-left text-xs font-medium text-[#52625E] tabular-nums dark:text-[#93A4A0]">
                        {entry.included ? formatMoney(shareAmount, currency) : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {splitMethod === 'exact' && amount > 0 && (
              <p
                className={`text-xs font-medium tabular-nums ${
                  exactSum === amount
                    ? 'text-[#0B6E63] dark:text-[#38B6A7]'
                    : 'text-[#B45309] dark:text-[#F59E0B]'
                }`}
              >
                {exactSum === amount
                  ? 'مجموع مبالغ دقیقاً با هزینه کل برابر است.'
                  : `اختلاف با مبلغ کل: ${formatMoney(amount - exactSum, currency)}`}
              </p>
            )}

            {splitMethod === 'percent' && (
              <p
                className={`text-xs font-medium tabular-nums ${
                  Math.abs(percentSum - 100) <= 0.01
                    ? 'text-[#0B6E63] dark:text-[#38B6A7]'
                    : 'text-[#B45309] dark:text-[#F59E0B]'
                }`}
              >
                مجموع درصدها: {toPersianDigits(percentSum)}٪ از ۱۰۰٪
              </p>
            )}
          </div>

          <div>
            <label htmlFor="exp-note" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
              یادداشت اختیاری
            </label>
            <textarea
              id="exp-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
              placeholder="توضیح تکمیلی مانند تعداد نفرات یا جزئیات فاکتور..."
              className="w-full rounded-lg border border-[#D4DCDA] bg-white p-3 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
            />
          </div>

          {sensitiveWarning && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border border-[#F0CFA0] bg-[#FEF6EB] p-3.5 text-xs text-[#8A4B08] sm:flex-row sm:items-center sm:justify-between dark:border-[#6B4316] dark:bg-[#2A1D0D] dark:text-[#F6C88B]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{sensitiveWarning.message}</span>
              </div>
              <button
                type="button"
                onClick={handleMaskWarning}
                className="min-h-[34px] shrink-0 rounded-md bg-[#B45309] px-3 text-xs font-semibold text-white hover:bg-[#92400E]"
              >
                حذف خودکار
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </p>
          )}
        </form>

        <div className="flex items-center justify-end gap-3 border-t border-[#E0E5E3] px-5 py-3.5 dark:border-[#22302D]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg px-4 text-sm font-medium text-[#52625E] hover:bg-[#EEF1F0] dark:text-[#93A4A0] dark:hover:bg-[#1B2825]"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[44px] rounded-lg bg-[#0B6E63] px-6 text-sm font-semibold text-white hover:bg-[#08554C] dark:bg-[#198C7E] dark:hover:bg-[#147468]"
          >
            {isEditing ? 'به‌روزرسانی هزینه' : 'ثبت هزینه'}
          </button>
        </div>
      </div>
    </div>
  );
}
