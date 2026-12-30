import { useMemo, useState } from 'react';
import { Check, Copy, Plus, RotateCcw } from 'lucide-react';
import {
  formatMoney,
  formatNumber,
  getCurrencyLabel,
  getTodayIso,
  parseMoneyInput,
  toEnglishDigits,
  toPersianDigits,
} from '../lib/jalali';
import { copyTextSafely } from '../lib/share';
import { generateId } from '../lib/storage';
import type { CurrencyUnit, EventGroup } from '../types/app';

interface QuickCalcViewProps {
  defaultCurrency: CurrencyUnit;
  onConvertToEvent: (event: EventGroup) => void;
  onToast: (message: string) => void;
}

export function QuickCalcView({ defaultCurrency, onConvertToEvent, onToast }: QuickCalcViewProps) {
  const [title, setTitle] = useState('');
  const [amountRaw, setAmountRaw] = useState('2٬400٬000');
  const [currency, setCurrency] = useState<CurrencyUnit>(defaultCurrency);
  const [peopleCount, setPeopleCount] = useState(4);
  const [servicePercent, setServicePercent] = useState(10);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [copied, setCopied] = useState(false);

  const calc = useMemo(() => {
    const base = parseMoneyInput(amountRaw);
    const service = Math.round((base * Math.max(0, servicePercent)) / 100);
    const discount = Math.round(((base + service) * Math.max(0, discountPercent)) / 100);
    const finalTotal = Math.max(0, base + service - discount);
    const safePeople = Math.max(1, peopleCount);
    const perPerson = Math.floor(finalTotal / safePeople);
    const remainder = finalTotal - perPerson * safePeople;

    return { base, service, discount, finalTotal, perPerson, remainder, safePeople };
  }, [amountRaw, discountPercent, peopleCount, servicePercent]);

  const summaryText = useMemo(() => {
    const heading = title.trim() ? `محاسبه سریع «${title.trim()}»` : 'محاسبه سریع دانگ';
    const lines = [
      heading,
      `مبلغ پایه: ${formatMoney(calc.base, currency)}`,
      ...(calc.service > 0 ? [`مالیات / حق سرویس (${toPersianDigits(servicePercent)}٪): ${formatMoney(calc.service, currency)}`] : []),
      ...(calc.discount > 0 ? [`تخفیف (${toPersianDigits(discountPercent)}٪): −${formatMoney(calc.discount, currency)}`] : []),
      `جمع نهایی: ${formatMoney(calc.finalTotal, currency)}`,
      `تعداد نفرات: ${toPersianDigits(calc.safePeople)} نفر`,
      `سهم هر نفر: ${formatMoney(calc.perPerson, currency)}${calc.remainder > 0 ? ` (باقیمانده تقسیم: ${formatMoney(calc.remainder, currency)})` : ''}`,
    ];
    return lines.join('\n');
  }, [calc, currency, discountPercent, servicePercent, title]);

  const handleCopy = async () => {
    const ok = await copyTextSafely(summaryText);
    if (ok) {
      setCopied(true);
      onToast('نتیجه محاسبه کپی شد و آماده ارسال در گروه است.');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleReset = () => {
    setTitle('');
    setAmountRaw('');
    setPeopleCount(2);
    setServicePercent(0);
    setDiscountPercent(0);
  };

  const handleConvert = () => {
    if (calc.finalTotal <= 0) {
      onToast('ابتدا مبلغ فاکتور را وارد کنید.');
      return;
    }
    const now = Date.now();
    const members = Array.from({ length: Math.min(20, calc.safePeople) }, (_, i) => ({
      id: generateId('m'),
      name: i === 0 ? 'من' : `عضو ${toPersianDigits(i + 1)}`,
      defaultWeight: 1,
    }));
    const event: EventGroup = {
      id: generateId('evt'),
      name: title.trim() || 'هزینه مشترک سریع',
      description: 'ایجادشده از ماشین‌حساب سریع دانگ.',
      template: 'family',
      cover: 'abstract',
      currency,
      budgetTotal: calc.finalTotal,
      budgetByCategory: [{ category: 'food', plannedAmount: calc.finalTotal }],
      members,
      expenses: [
        {
          id: generateId('exp'),
          title: title.trim() || 'صورتحساب مشترک',
          amount: calc.finalTotal,
          category: 'food',
          date: getTodayIso(),
          paidBy: members[0].id,
          splitMethod: 'equal',
          splits: members.map((m) => ({ memberId: m.id, included: true, weight: 1 })),
          createdAt: now,
        },
      ],
      settlements: [],
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    onConvertToEvent(event);
  };

  return (
    <div className="animate-panel-enter space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F1F1D] dark:text-[#ECF2F0]">
            ماشین‌حساب سریع دانگ
          </h1>
          <p className="mt-1 text-sm text-[#52625E] dark:text-[#93A4A0]">
            بدون نیاز به ساخت رویداد، صورتحساب رستوران، خرید لحظه‌ای یا کرایه مشترک را در چند ثانیه تقسیم کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[40px] self-start items-center gap-1.5 rounded-lg border border-[#D4DCDA] bg-white px-3 text-xs font-medium text-[#52625E] hover:text-[#0F1F1D] sm:self-auto dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#93A4A0]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>پاک کردن</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-[#E0E5E3] bg-white p-5 sm:p-6 lg:col-span-7 dark:border-[#22302D] dark:bg-[#131C1A]">
          <div>
            <label htmlFor="quick-title" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
              عنوان فاکتور (اختیاری)
            </label>
            <input
              id="quick-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: شام تولد یا کرایه ون"
              maxLength={60}
              className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="quick-amount" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                مبلغ کل فاکتور ({getCurrencyLabel(currency)})
              </label>
              <input
                id="quick-amount"
                type="text"
                inputMode="numeric"
                value={amountRaw}
                onChange={(e) => {
                  const val = parseMoneyInput(e.target.value);
                  setAmountRaw(val > 0 ? formatNumber(val) : '');
                }}
                placeholder="مثلاً: ۱٬۸۰۰٬۰۰۰"
                className="min-h-[48px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-base font-bold text-[#0F1F1D] tabular-nums placeholder:font-normal placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                واحد
              </span>
              <div className="grid min-h-[48px] grid-cols-2 gap-1 rounded-lg bg-[#EEF1F0] p-1 dark:bg-[#1B2825]">
                {(['toman', 'rial'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setCurrency(unit)}
                    className={`rounded-md text-xs font-semibold transition-colors ${
                      currency === unit
                        ? 'bg-white text-[#0F1F1D] shadow-sm dark:bg-[#0E1614] dark:text-[#ECF2F0]'
                        : 'text-[#52625E] dark:text-[#93A4A0]'
                    }`}
                  >
                    {unit === 'toman' ? 'تومان' : 'ریال'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                تعداد نفرات
              </span>
              <span className="text-sm font-bold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
                {toPersianDigits(peopleCount)} نفر
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
                aria-label="کاهش تعداد نفرات"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#D4DCDA] bg-white text-lg font-bold text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#182421] dark:text-[#ECF2F0]"
              >
                −
              </button>
              <input
                type="range"
                min={1}
                max={20}
                value={peopleCount}
                onChange={(e) => setPeopleCount(Number(e.target.value))}
                aria-label="تعداد نفرات"
                className="flex-1 accent-[#0B6E63]"
              />
              <button
                type="button"
                onClick={() => setPeopleCount((c) => Math.min(20, c + 1))}
                aria-label="افزایش تعداد نفرات"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#D4DCDA] bg-white text-lg font-bold text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#182421] dark:text-[#ECF2F0]"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="quick-service" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                مالیات یا حق سرویس (درصد)
              </label>
              <input
                id="quick-service"
                type="text"
                inputMode="decimal"
                value={servicePercent}
                onChange={(e) => {
                  const val = Number(toEnglishDigits(e.target.value).replace(/[^\d.]/g, '')) || 0;
                  setServicePercent(Math.min(100, val));
                }}
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm tabular-nums dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
              <div className="mt-2 flex gap-1.5">
                {[0, 9, 10, 15].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setServicePercent(preset)}
                    className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium tabular-nums ${
                      servicePercent === preset
                        ? 'bg-[#E5F2F0] text-[#0B6E63] dark:bg-[#17302C] dark:text-[#38B6A7]'
                        : 'bg-[#F2F4F3] text-[#52625E] dark:bg-[#192421] dark:text-[#93A4A0]'
                    }`}
                  >
                    {toPersianDigits(preset)}٪
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="quick-discount" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                تخفیف (درصد)
              </label>
              <input
                id="quick-discount"
                type="text"
                inputMode="decimal"
                value={discountPercent}
                onChange={(e) => {
                  const val = Number(toEnglishDigits(e.target.value).replace(/[^\d.]/g, '')) || 0;
                  setDiscountPercent(Math.min(100, val));
                }}
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm tabular-nums dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
              <div className="mt-2 flex gap-1.5">
                {[0, 5, 10, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDiscountPercent(preset)}
                    className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium tabular-nums ${
                      discountPercent === preset
                        ? 'bg-[#E5F2F0] text-[#0B6E63] dark:bg-[#17302C] dark:text-[#38B6A7]'
                        : 'bg-[#F2F4F3] text-[#52625E] dark:bg-[#192421] dark:text-[#93A4A0]'
                    }`}
                  >
                    {toPersianDigits(preset)}٪
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Result Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E0E5E3] bg-white p-6 lg:col-span-5 dark:border-[#22302D] dark:bg-[#131C1A]">
          <div>
            <p className="text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">سهم دقیق هر نفر</p>
            <p className="mt-2 text-3xl font-extrabold text-[#0B6E63] tabular-nums dark:text-[#38B6A7]">
              {formatMoney(calc.perPerson, currency)}
            </p>
            {calc.remainder > 0 && (
              <p className="mt-1 text-xs text-[#52625E] tabular-nums dark:text-[#93A4A0]">
                باقیمانده غیرقابل تقسیم: {formatMoney(calc.remainder, currency)}
              </p>
            )}

            <dl className="mt-6 space-y-2.5 border-t border-[#EAEFED] pt-5 text-sm tabular-nums dark:border-[#202D2A]">
              <div className="flex justify-between">
                <dt className="text-[#52625E] dark:text-[#93A4A0]">مبلغ پایه</dt>
                <dd className="font-medium text-[#0F1F1D] dark:text-[#ECF2F0]">{formatMoney(calc.base, currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#52625E] dark:text-[#93A4A0]">مالیات / حق سرویس</dt>
                <dd className="font-medium text-[#0F1F1D] dark:text-[#ECF2F0]">+{formatMoney(calc.service, currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#52625E] dark:text-[#93A4A0]">تخفیف</dt>
                <dd className="font-medium text-[#0F1F1D] dark:text-[#ECF2F0]">−{formatMoney(calc.discount, currency)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#EAEFED] pt-2.5 text-base font-bold dark:border-[#202D2A]">
                <dt className="text-[#0F1F1D] dark:text-[#ECF2F0]">جمع نهایی</dt>
                <dd className="text-[#0F1F1D] dark:text-[#ECF2F0]">{formatMoney(calc.finalTotal, currency)}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B6E63] px-4 text-sm font-semibold text-white hover:bg-[#08554C] dark:bg-[#198C7E]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'کپی شد' : 'کپی نتیجه برای ارسال در گروه'}</span>
            </button>
            <button
              type="button"
              onClick={handleConvert}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4DCDA] bg-white px-4 text-xs font-semibold text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#182421] dark:text-[#ECF2F0]"
            >
              <Plus className="h-4 w-4" />
              <span>تبدیل به رویداد ذخیره‌شده</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
