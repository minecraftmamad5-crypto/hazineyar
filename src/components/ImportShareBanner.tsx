import { ShieldCheck, X } from 'lucide-react';
import { formatMoney, toPersianDigits } from '../lib/jalali';
import { getEventTotalSpend } from '../lib/settlement';
import type { EventGroup } from '../types/app';

interface ImportShareBannerProps {
  sharedEvent: EventGroup;
  onAccept: () => void;
  onDismiss: () => void;
}

export function ImportShareBanner({ sharedEvent, onAccept, onDismiss }: ImportShareBannerProps) {
  const total = getEventTotalSpend(sharedEvent);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-share-title"
    >
      <div className="animate-panel-enter w-full max-w-md rounded-t-2xl border border-[#E0E5E3] bg-white p-6 shadow-xl md:rounded-2xl dark:border-[#22302D] dark:bg-[#131C1A]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-[#0B6E63] dark:text-[#38B6A7]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">دریافت رویداد اشتراکی</span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="انصراف"
            className="flex min-h-[38px] min-w-[38px] -ml-2 -mt-2 items-center justify-center rounded-lg text-[#52625E] hover:bg-[#EEF1F0] dark:text-[#93A4A0] dark:hover:bg-[#1B2825]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 id="import-share-title" className="mt-2 text-lg font-extrabold text-[#0F1F1D] dark:text-[#ECF2F0]">
          {sharedEvent.name}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#52625E] dark:text-[#93A4A0]">
          این رویداد با ساختار امن اعتبارسنجی شده و شامل {toPersianDigits(sharedEvent.members.length)} عضو و {toPersianDigits(sharedEvent.expenses.length)} هزینه به مبلغ کل{' '}
          <strong className="tabular-nums text-[#0F1F1D] dark:text-[#ECF2F0]">{formatMoney(total, sharedEvent.currency)}</strong> است.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] rounded-lg px-4 text-sm font-medium text-[#52625E] hover:bg-[#EEF1F0] dark:text-[#93A4A0] dark:hover:bg-[#1B2825]"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[44px] rounded-lg bg-[#0B6E63] px-5 text-sm font-semibold text-white hover:bg-[#08554C] dark:bg-[#198C7E]"
          >
            افزودن به رویدادهای من
          </button>
        </div>
      </div>
    </div>
  );
}
