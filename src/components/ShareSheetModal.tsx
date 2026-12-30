import { useMemo, useState } from 'react';
import { Check, Copy, FileSpreadsheet, Link2, Printer, X } from 'lucide-react';
import {
  buildZeroServerShareUrl,
  copyTextSafely,
  downloadEventCsv,
  formatMessengerSummary,
} from '../lib/share';
import type { EventGroup } from '../types/app';

interface ShareSheetModalProps {
  event: EventGroup;
  onClose: () => void;
  onToast: (message: string) => void;
}

export function ShareSheetModal({ event, onClose, onToast }: ShareSheetModalProps) {
  const [includeNotes, setIncludeNotes] = useState(false);
  const [copiedType, setCopiedType] = useState<'text' | 'link' | null>(null);

  const summaryText = useMemo(
    () => formatMessengerSummary(event, includeNotes),
    [event, includeNotes]
  );

  const shareUrl = useMemo(
    () => buildZeroServerShareUrl(event, includeNotes),
    [event, includeNotes]
  );

  const handleCopyText = async () => {
    const ok = await copyTextSafely(summaryText);
    if (ok) {
      setCopiedType('text');
      onToast('گزارش متنی کپی شد و آماده ارسال در گروه است.');
      setTimeout(() => setCopiedType(null), 2000);
    } else {
      onToast('کپی خودکار در این مرورگر مجاز نبود؛ متن را دستی انتخاب کنید.');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextSafely(shareUrl);
    if (ok) {
      setCopiedType('link');
      onToast('لینک اشتراک‌گذاری کپی شد.');
      setTimeout(() => setCopiedType(null), 2000);
    } else {
      onToast('امکان کپی خودکار لینک نبود.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
    >
      <div className="animate-panel-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-[#E0E5E3] bg-white shadow-xl md:rounded-2xl dark:border-[#22302D] dark:bg-[#131C1A]">
        <div className="flex items-center justify-between border-b border-[#E0E5E3] px-5 py-4 dark:border-[#22302D]">
          <h2 id="share-sheet-title" className="text-lg font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
            اشتراک‌گذاری و خروجی گزارش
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

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E0E5E3] bg-[#F8FAF9] px-4 py-2.5 text-sm dark:border-[#22302D] dark:bg-[#0E1614]">
            <span className="text-[#0F1F1D] dark:text-[#ECF2F0]">نمایش جزئیات و یادداشت هزینه‌ها</span>
            <input
              type="checkbox"
              checked={includeNotes}
              onChange={(e) => setIncludeNotes(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0B6E63]"
            />
          </label>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52625E] dark:text-[#93A4A0]">
                پیش‌نمایش صورتحساب آماده ارسال در گروه
              </span>
            </div>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E0E5E3] bg-[#F8FAF9] p-4 font-sans text-xs leading-relaxed text-[#1E2E2B] dark:border-[#22302D] dark:bg-[#0E1614] dark:text-[#D1DFDC]">
              {summaryText}
            </pre>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#0B6E63] px-4 text-sm font-semibold text-white hover:bg-[#08554C] dark:bg-[#198C7E]"
            >
              {copiedType === 'text' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedType === 'text' ? 'کپی شد' : 'کپی گزارش متنی'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#0B6E63] bg-white px-4 text-sm font-semibold text-[#0B6E63] hover:bg-[#E5F2F0] dark:border-[#38B6A7] dark:bg-[#131C1A] dark:text-[#38B6A7] dark:hover:bg-[#192D29]"
            >
              {copiedType === 'link' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              <span>{copiedType === 'link' ? 'لینک کپی شد' : 'کپی لینک اشتراک‌گذاری'}</span>
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[#52625E] dark:text-[#93A4A0]">
            با ارسال این لینک، سایر اعضا می‌توانند خلاصه هزینه‌ها و جدول تسویه را روی دستگاه خودشان مشاهده و ذخیره کنند.
          </p>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#EAEFED] pt-4 dark:border-[#22302D]">
            <button
              type="button"
              onClick={() => {
                downloadEventCsv(event);
                onToast('فایل اکسل (CSV) ایمن دریافت شد.');
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-xs font-semibold text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#182421] dark:text-[#ECF2F0]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>دانلود خروجی اکسل (CSV)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => window.print(), 120);
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-xs font-semibold text-[#0F1F1D] hover:bg-[#F3F6F5] dark:border-[#2A3A36] dark:bg-[#182421] dark:text-[#ECF2F0]"
            >
              <Printer className="h-4 w-4" />
              <span>چاپ یا ذخیره PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
