import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { formatMoney, getJalaliMonthKey, toPersianDigits } from '../lib/jalali';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  getEventTotalSpend,
} from '../lib/settlement';
import { triggerSafeDownload } from '../lib/share';
import type { EventGroup, ExpenseCategory } from '../types/app';

interface ReportsViewProps {
  events: EventGroup[];
  onOpenEvent: (eventId: string) => void;
  onToast: (message: string) => void;
}

export function ReportsView({ events, onOpenEvent, onToast }: ReportsViewProps) {
  const activeEvents = useMemo(() => events.filter((e) => !e.archived), [events]);

  const analytics = useMemo(() => {
    const catTotals = new Map<ExpenseCategory, number>();
    const monthTotals = new Map<string, { label: string; amount: number }>();
    let grandTotalToman = 0;
    let totalBudgetToman = 0;

    for (const evt of activeEvents) {
      const factor = evt.currency === 'rial' ? 0.1 : 1;
      const evtSpend = Math.round(getEventTotalSpend(evt) * factor);
      grandTotalToman += evtSpend;
      totalBudgetToman += Math.round(evt.budgetTotal * factor);

      for (const exp of evt.expenses) {
        const val = Math.round(exp.amount * factor);
        catTotals.set(exp.category, (catTotals.get(exp.category) ?? 0) + val);

        const mk = getJalaliMonthKey(exp.date);
        const existing = monthTotals.get(mk.key);
        monthTotals.set(mk.key, {
          label: mk.label,
          amount: (existing?.amount ?? 0) + val,
        });
      }
    }

    const categoryRows = Array.from(catTotals.entries())
      .map(([category, amount]) => ({
        category,
        label: CATEGORY_LABELS[category],
        amount,
        color: CATEGORY_COLORS[category],
        percent: grandTotalToman > 0 ? Math.round((amount / grandTotalToman) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const monthRows = Array.from(monthTotals.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, val]) => val);

    const maxMonth = monthRows.reduce((m, r) => Math.max(m, r.amount), 1);

    return {
      grandTotalToman,
      totalBudgetToman,
      categoryRows,
      monthRows,
      maxMonth,
    };
  }, [activeEvents]);

  // SVG Donut chart geometry
  const donutSegments = useMemo(() => {
    const r = 64;
    const circumference = 2 * Math.PI * r;
    let offset = 0;
    return analytics.categoryRows.map((row) => {
      const frac = analytics.grandTotalToman > 0 ? row.amount / analytics.grandTotalToman : 0;
      const dash = frac * circumference;
      const seg = {
        ...row,
        r,
        circumference,
        dash,
        offset,
      };
      offset += dash;
      return seg;
    });
  }, [analytics.categoryRows, analytics.grandTotalToman]);

  const handleExportAllJson = () => {
    const bundle = {
      app: 'hamkharj',
      version: 1,
      exportedAt: Date.now(),
      events,
    };
    triggerSafeDownload(
      JSON.stringify(bundle, null, 2),
      'hamkharj-backup.json',
      'application/json;charset=utf-8'
    );
    onToast('پشتیبان کامل (JSON) با موفقیت دانلود شد.');
  };

  return (
    <div className="animate-panel-enter space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F1F1D] dark:text-[#ECF2F0]">
            گزارش تحلیلی هزینه‌ها
          </h1>
          <p className="mt-1 text-sm text-[#52625E] dark:text-[#93A4A0]">
            نمای یکپارچه خرج‌های شما در تمامی رویدادهای فعال (مبالغ همگی به تومان محاسبه شده‌اند).
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportAllJson}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-xs font-semibold text-[#0F1F1D] hover:bg-[#F3F6F5] whitespace-nowrap dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
          >
            <Download className="h-4 w-4" />
            <span>خروجی پشتیبان (JSON)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0B6E63] px-4 text-xs font-semibold text-white hover:bg-[#08554C] whitespace-nowrap dark:bg-[#198C7E]"
          >
            <Printer className="h-4 w-4" />
            <span>چاپ گزارش</span>
          </button>
        </div>
      </div>

      {/* Overview Strip */}
      <section className="grid grid-cols-1 divide-y divide-[#E0E5E3] overflow-hidden rounded-2xl border border-[#E0E5E3] bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x sm:divide-x-reverse dark:divide-[#22302D] dark:border-[#22302D] dark:bg-[#131C1A]">
        <div className="p-5">
          <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">مجموع کل مخارج</p>
          <p className="mt-1.5 text-xl font-extrabold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
            {formatMoney(analytics.grandTotalToman, 'toman')}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">مجموع بودجه تعریف‌شده</p>
          <p className="mt-1.5 text-xl font-extrabold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
            {analytics.totalBudgetToman > 0
              ? formatMoney(analytics.totalBudgetToman, 'toman')
              : 'تعریف‌نشده'}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#52625E] dark:text-[#93A4A0]">بیشترین دسته هزینه</p>
          <p className="mt-1.5 text-xl font-extrabold text-[#0F1F1D] dark:text-[#ECF2F0]">
            {analytics.categoryRows[0]?.label ?? 'بدون داده'}
          </p>
        </div>
      </section>

      {analytics.grandTotalToman === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CFD8D5] bg-white px-6 py-14 text-center dark:border-[#283935] dark:bg-[#131C1A]">
          <p className="text-sm font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
            هنوز داده‌ای برای ترسیم نمودار وجود ندارد
          </p>
          <p className="mt-1 text-xs text-[#52625E] dark:text-[#93A4A0]">
            با ثبت هزینه در رویدادها، نمودار تفکیک دسته‌ها و روند ماهانه اینجا نمایش داده می‌شود.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Category Donut Chart */}
          <section className="rounded-2xl border border-[#E0E5E3] bg-white p-6 lg:col-span-6 dark:border-[#22302D] dark:bg-[#131C1A]">
            <h2 className="text-base font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
              سهم هر دسته‌بندی از کل هزینه‌ها
            </h2>
            <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
              <div className="relative h-44 w-44 shrink-0">
                <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" role="img" aria-label="نمودار سهم دسته‌بندی‌ها">
                  <circle
                    cx="80"
                    cy="80"
                    r="64"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="22"
                    className="text-[#EAEFED] dark:text-[#1D2B27]"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.category}
                      cx="80"
                      cy="80"
                      r={seg.r}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="22"
                      strokeDasharray={`${seg.dash} ${seg.circumference - seg.dash}`}
                      strokeDashoffset={-seg.offset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] text-[#52625E] dark:text-[#93A4A0]">تعداد دسته‌ها</span>
                  <span className="text-xl font-extrabold text-[#0F1F1D] tabular-nums dark:text-[#ECF2F0]">
                    {toPersianDigits(analytics.categoryRows.length)}
                  </span>
                </div>
              </div>

              <div className="w-full flex-1 space-y-2.5">
                {analytics.categoryRows.map((row) => (
                  <div key={row.category} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[#0F1F1D] dark:text-[#ECF2F0]">
                        {row.label}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-[#52625E] tabular-nums dark:text-[#93A4A0]">
                      {toPersianDigits(row.percent)}٪ · {formatMoney(row.amount, 'toman')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Monthly Trend Bar Chart */}
          <section className="rounded-2xl border border-[#E0E5E3] bg-white p-6 lg:col-span-6 dark:border-[#22302D] dark:bg-[#131C1A]">
            <h2 className="text-base font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
              روند هزینه‌ها در ماه‌های شمسی
            </h2>
            <div className="mt-6 flex h-48 items-end justify-around gap-3 border-b border-[#EAEFED] pb-2 dark:border-[#202D2A]">
              {analytics.monthRows.map((m) => {
                const heightPct = Math.max(8, Math.round((m.amount / analytics.maxMonth) * 100));
                return (
                  <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-[10px] font-medium text-[#52625E] tabular-nums dark:text-[#93A4A0]">
                      {formatMoney(Math.round(m.amount / 1000), 'toman').replace(' تومان', '')} هـ
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-md bg-[#0B6E63] transition-all dark:bg-[#2FA89A]"
                      style={{ height: `${heightPct}%` }}
                      title={`${m.label}: ${formatMoney(m.amount, 'toman')}`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2.5 flex justify-around gap-3 text-center">
              {analytics.monthRows.map((m) => (
                <span key={m.label} className="flex-1 truncate text-[11px] font-medium text-[#52625E] dark:text-[#93A4A0]">
                  {m.label}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-[#7A8A86] dark:text-[#7E928D]">
              اعداد بالای ستون‌ها بر حسب هزار تومان نمایش داده شده‌اند.
            </p>
          </section>
        </div>
      )}

      {/* Per-event summary table */}
      <section className="overflow-x-auto rounded-2xl border border-[#E0E5E3] bg-white dark:border-[#22302D] dark:bg-[#131C1A]">
        <table className="w-full min-w-[560px] text-right text-sm">
          <thead>
            <tr className="border-b border-[#E0E5E3] text-xs font-semibold text-[#52625E] dark:border-[#22302D] dark:text-[#93A4A0]">
              <th className="px-5 py-3.5">نام رویداد</th>
              <th className="px-4 py-3.5">تعداد اعضا</th>
              <th className="px-4 py-3.5">هزینه واقعی</th>
              <th className="px-4 py-3.5">سقف بودجه</th>
              <th className="px-5 py-3.5">درصد مصرف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEFED] tabular-nums dark:divide-[#202D2A]">
            {activeEvents.map((evt) => {
              const spend = getEventTotalSpend(evt);
              const pct = evt.budgetTotal > 0 ? Math.round((spend / evt.budgetTotal) * 100) : null;
              return (
                <tr key={evt.id} className="hover:bg-[#FAFBFA] dark:hover:bg-[#17221F]">
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenEvent(evt.id)}
                      className="font-semibold text-[#0B6E63] hover:underline dark:text-[#38B6A7]"
                    >
                      {evt.name}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-[#52625E] dark:text-[#93A4A0]">
                    {toPersianDigits(evt.members.length)} نفر
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[#0F1F1D] dark:text-[#ECF2F0]">
                    {formatMoney(spend, evt.currency)}
                  </td>
                  <td className="px-4 py-3.5 text-[#52625E] dark:text-[#93A4A0]">
                    {evt.budgetTotal > 0 ? formatMoney(evt.budgetTotal, evt.currency) : '—'}
                  </td>
                  <td className="px-5 py-3.5 font-semibold">
                    {pct === null ? (
                      <span className="text-[#7A8A86]">—</span>
                    ) : pct > 100 ? (
                      <span className="text-[#B45309] dark:text-[#F59E0B]">{toPersianDigits(pct)}٪ (اضافه‌مصرف)</span>
                    ) : (
                      <span className="text-[#0B6E63] dark:text-[#38B6A7]">{toPersianDigits(pct)}٪</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
