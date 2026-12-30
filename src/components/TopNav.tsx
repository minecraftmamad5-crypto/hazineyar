import { ArrowRight, Plus } from 'lucide-react';
import type { AppView } from '../types/app';

interface TopNavProps {
  view: AppView;
  pageTitle: string;
  onNavigate: (next: AppView) => void;
  onCreateEvent: () => void;
  onBack: () => void;
}

const NAV_ITEMS: Array<{ id: 'home' | 'quick' | 'reports' | 'settings'; label: string; view: AppView }> = [
  { id: 'home', label: 'رویدادها', view: { name: 'home' } },
  { id: 'quick', label: 'محاسبه سریع', view: { name: 'quick' } },
  { id: 'reports', label: 'گزارش‌ها', view: { name: 'reports' } },
  { id: 'settings', label: 'تنظیمات', view: { name: 'settings' } },
];

export function TopNav({ view, pageTitle, onNavigate, onCreateEvent, onBack }: TopNavProps) {
  const isHome = view.name === 'home';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E0E5E3] bg-white/95 backdrop-blur-md dark:border-[#22302D] dark:bg-[#0F1715]/95 pt-safe">
      {/* Desktop 3-zone top bar contract */}
      <div className="mx-auto hidden h-16 max-w-6xl items-center justify-between gap-8 px-6 md:flex">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className="text-xl font-extrabold tracking-tight text-[#0F1F1D] transition-colors hover:text-[#0B6E63] whitespace-nowrap shrink-0 dark:text-[#ECF2F0] dark:hover:text-[#38B6A7]"
        >
          هم‌خرج
        </button>

        <nav className="flex items-center gap-7 text-sm font-medium" aria-label="ناوبری اصلی">
          {NAV_ITEMS.map((item) => {
            const active =
              item.id === view.name || (item.id === 'home' && view.name === 'event');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'font-semibold text-[#0B6E63] dark:text-[#38B6A7]'
                    : 'text-[#52625E] hover:text-[#0F1F1D] dark:text-[#93A4A0] dark:hover:text-[#ECF2F0]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#0B6E63] dark:bg-[#38B6A7]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onCreateEvent}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B6E63] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#08554C] whitespace-nowrap shrink-0 dark:bg-[#198C7E] dark:hover:bg-[#147468]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>رویداد جدید</span>
          </button>
        </div>
      </div>

      {/* Compact mobile top bar (48px) keeping total sticky height under 15% */}
      <div className="flex h-12 items-center justify-between gap-3 px-4 md:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          {!isHome ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="بازگشت"
              className="flex min-h-[44px] min-w-[44px] -mr-2 items-center justify-center rounded-lg text-[#0F1F1D] active:bg-[#EEF1F0] dark:text-[#ECF2F0] dark:active:bg-[#1B2825]"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          ) : null}
          <span className="truncate text-base font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
            {isHome ? 'هم‌خرج' : pageTitle}
          </span>
        </div>

        <button
          type="button"
          onClick={onCreateEvent}
          aria-label="ایجاد رویداد جدید"
          className="inline-flex min-h-[44px] items-center gap-1 px-2 text-sm font-semibold text-[#0B6E63] whitespace-nowrap shrink-0 dark:text-[#38B6A7]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>رویداد جدید</span>
        </button>
      </div>
    </header>
  );
}
