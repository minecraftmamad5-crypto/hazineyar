import { BarChart3, Calculator, Home, Settings } from 'lucide-react';
import type { AppView } from '../types/app';

interface BottomNavProps {
  view: AppView;
  onNavigate: (next: AppView) => void;
}

const ITEMS = [
  { id: 'home' as const, label: 'رویدادها', icon: Home, view: { name: 'home' } as AppView },
  { id: 'quick' as const, label: 'سریع', icon: Calculator, view: { name: 'quick' } as AppView },
  { id: 'reports' as const, label: 'گزارش', icon: BarChart3, view: { name: 'reports' } as AppView },
  { id: 'settings' as const, label: 'تنظیمات', icon: Settings, view: { name: 'settings' } as AppView },
];

export function BottomNav({ view, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="منوی پایین"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E0E5E3] bg-white/95 backdrop-blur-md pb-safe md:hidden dark:border-[#22302D] dark:bg-[#0F1715]/95"
    >
      <div className="grid h-14 grid-cols-4 items-center">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.id === view.name || (item.id === 'home' && view.name === 'event');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.view)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-[#0B6E63] dark:text-[#38B6A7]'
                  : 'text-[#61726E] hover:text-[#0F1F1D] dark:text-[#8E9F9B] dark:hover:text-[#ECF2F0]'
              }`}
            >
              <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
              <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
