import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { COVER_ASSETS, COVER_LABELS } from '../lib/assets';
import { formatNumber, parseMoneyInput, toPersianDigits } from '../lib/jalali';
import { sanitizePlainText } from '../lib/privacy';
import { generateId } from '../lib/storage';
import type { CoverVariant, CurrencyUnit, EventGroup, EventTemplate, Member } from '../types/app';
import { AppImage } from './AppImage';

interface EventModalProps {
  defaultCurrency: CurrencyUnit;
  initialEvent?: EventGroup | null;
  onClose: () => void;
  onSave: (event: EventGroup) => void;
}

const TEMPLATE_PRESETS: Array<{
  id: EventTemplate;
  label: string;
  cover: CoverVariant;
  placeholder: string;
  defaultMembers: string[];
}> = [
  { id: 'travel', label: 'سفر و گردش', cover: 'travel', placeholder: 'مثلاً: سفر نوروزی اصفهان', defaultMembers: ['من', 'همسفر ۱', 'همسفر ۲'] },
  { id: 'building', label: 'شارژ ساختمان', cover: 'building', placeholder: 'مثلاً: مدیریت ساختمان گلستان', defaultMembers: ['واحد ۱', 'واحد ۲', 'واحد ۳', 'واحد ۴'] },
  { id: 'dorm', label: 'خوابگاه و هم‌خانه', cover: 'dorm', placeholder: 'مثلاً: خریدهای ماهانه اتاق', defaultMembers: ['من', 'هم‌اتاقی ۱', 'هم‌اتاقی ۲'] },
  { id: 'family', label: 'دورهمی و خانواده', cover: 'abstract', placeholder: 'مثلاً: مهمانی آخر هفته', defaultMembers: ['خانواده ۱', 'خانواده ۲', 'خانواده ۳'] },
  { id: 'team', label: 'پروژه و تیم کاری', cover: 'dorm', placeholder: 'مثلاً: هزینه‌های رویداد تیمی', defaultMembers: ['عضو ۱', 'عضو ۲', 'عضو ۳'] },
];

export function EventModal({ defaultCurrency, initialEvent, onClose, onSave }: EventModalProps) {
  const isEditing = Boolean(initialEvent);
  const [template, setTemplate] = useState<EventTemplate>(initialEvent?.template ?? 'travel');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [cover, setCover] = useState<CoverVariant>(initialEvent?.cover ?? 'travel');
  const [currency, setCurrency] = useState<CurrencyUnit>(initialEvent?.currency ?? defaultCurrency);
  const [budgetRaw, setBudgetRaw] = useState(
    initialEvent && initialEvent.budgetTotal > 0 ? formatNumber(initialEvent.budgetTotal) : ''
  );
  const [members, setMembers] = useState<Member[]>(
    initialEvent?.members ?? [
      { id: generateId('m'), name: 'من', defaultWeight: 1 },
      { id: generateId('m'), name: 'هم‌گروه ۱', defaultWeight: 1 },
      { id: generateId('m'), name: 'هم‌گروه ۲', defaultWeight: 1 },
    ]
  );
  const [newMemberName, setNewMemberName] = useState('');
  const [error, setError] = useState('');

  const handleSelectTemplate = (tpl: (typeof TEMPLATE_PRESETS)[number]) => {
    setTemplate(tpl.id);
    setCover(tpl.cover);
    if (!isEditing) {
      setMembers(tpl.defaultMembers.map((m) => ({ id: generateId('m'), name: m, defaultWeight: 1 })));
    }
  };

  const handleAddMember = () => {
    const clean = sanitizePlainText(newMemberName, 40);
    if (!clean) return;
    setMembers((prev) => [...prev, { id: generateId('m'), name: clean, defaultWeight: 1 }]);
    setNewMemberName('');
  };

  const handleRemoveMember = (id: string) => {
    if (members.length <= 2) {
      setError('هر رویداد باید حداقل ۲ عضو داشته باشد.');
      return;
    }
    setError('');
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizePlainText(name, 80);
    if (!cleanName) {
      setError('لطفاً عنوان رویداد را وارد کنید.');
      return;
    }
    const cleanMembers = members
      .map((m) => ({ ...m, name: sanitizePlainText(m.name, 40) }))
      .filter((m) => m.name.length > 0);

    if (cleanMembers.length < 2) {
      setError('لطفاً حداقل ۲ عضو با نام معتبر مشخص کنید.');
      return;
    }

    const budgetTotal = parseMoneyInput(budgetRaw);
    const now = Date.now();

    const event: EventGroup = initialEvent
      ? {
          ...initialEvent,
          name: cleanName,
          description: sanitizePlainText(description, 200),
          template,
          cover,
          currency,
          budgetTotal,
          members: cleanMembers,
          updatedAt: now,
        }
      : {
          id: generateId('evt'),
          name: cleanName,
          description: sanitizePlainText(description, 200),
          template,
          cover,
          currency,
          budgetTotal,
          budgetByCategory: [],
          members: cleanMembers,
          expenses: [],
          settlements: [],
          archived: false,
          createdAt: now,
          updatedAt: now,
        };

    onSave(event);
  };

  const activePreset = TEMPLATE_PRESETS.find((p) => p.id === template) ?? TEMPLATE_PRESETS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="animate-panel-enter flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-[#E0E5E3] bg-white shadow-xl md:rounded-2xl dark:border-[#22302D] dark:bg-[#131C1A]">
        <div className="flex items-center justify-between border-b border-[#E0E5E3] px-5 py-4 dark:border-[#22302D]">
          <h2 id="event-modal-title" className="text-lg font-bold text-[#0F1F1D] dark:text-[#ECF2F0]">
            {isEditing ? 'ویرایش مشخصات رویداد' : 'ساخت رویداد جدید'}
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
          {!isEditing && (
            <div>
              <span className="mb-2 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                انتخاب الگو
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_PRESETS.map((tpl) => {
                  const active = template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0B6E63] text-white dark:bg-[#198C7E]'
                          : 'bg-[#EEF1F0] text-[#354541] hover:bg-[#E2E8E6] dark:bg-[#1B2825] dark:text-[#C5D3CF] dark:hover:bg-[#233430]'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="event-name" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
              عنوان رویداد
            </label>
            <input
              id="event-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={activePreset.placeholder}
              maxLength={80}
              className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
            />
          </div>

          <div>
            <label htmlFor="event-desc" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
              توضیح کوتاه (اختیاری)
            </label>
            <input
              id="event-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="هدف یا بازه زمانی رویداد"
              maxLength={200}
              className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-budget" className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                سقف بودجه هدف (اختیاری)
              </label>
              <input
                id="event-budget"
                type="text"
                inputMode="numeric"
                value={budgetRaw}
                onChange={(e) => {
                  const val = parseMoneyInput(e.target.value);
                  setBudgetRaw(val > 0 ? formatNumber(val) : '');
                }}
                placeholder="مثلاً: ۱۰٬۰۰۰٬۰۰۰"
                className="min-h-[44px] w-full rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm text-[#0F1F1D] tabular-nums placeholder:text-[#8A9995] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
                واحد پول
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EEF1F0] p-1 dark:bg-[#1B2825]">
                {(['toman', 'rial'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setCurrency(unit)}
                    className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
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
            <span className="mb-2 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
              تصویر پس‌زمینه کارت
            </span>
            <div className="grid grid-cols-4 gap-2">
              {(['travel', 'building', 'dorm', 'abstract'] as CoverVariant[]).map((variant) => (
                <button
                  key={variant}
                  type="button"
                  onClick={() => setCover(variant)}
                  className={`group overflow-hidden rounded-lg border transition-colors ${
                    cover === variant
                      ? 'border-[#0B6E63] ring-2 ring-[#0B6E63]/30 dark:border-[#38B6A7]'
                      : 'border-[#E0E5E3] dark:border-[#2A3A36]'
                  }`}
                >
                  <AppImage
                    src={COVER_ASSETS[variant]}
                    alt={COVER_LABELS[variant]}
                    className="aspect-[16/10] w-full object-cover"
                  />
                  <span className="block truncate px-1 py-1 text-[11px] font-medium text-[#354541] dark:text-[#C5D3CF]">
                    {COVER_LABELS[variant]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
              اعضا ({toPersianDigits(members.length)} نفر)
            </span>
            <div className="space-y-2">
              {members.map((m, idx) => (
                <div key={m.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={m.name}
                    aria-label={`نام عضو ${idx + 1}`}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMembers((prev) =>
                        prev.map((item) => (item.id === m.id ? { ...item, name: val } : item))
                      );
                    }}
                    className="min-h-[42px] flex-1 rounded-lg border border-[#D4DCDA] bg-white px-3 text-sm text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
                  />
                  <select
                    aria-label={`دانگ پیش‌فرض ${m.name}`}
                    value={m.defaultWeight}
                    onChange={(e) => {
                      const w = Number(e.target.value);
                      setMembers((prev) =>
                        prev.map((item) => (item.id === m.id ? { ...item, defaultWeight: w } : item))
                      );
                    }}
                    className="min-h-[42px] rounded-lg border border-[#D4DCDA] bg-white px-2 text-xs text-[#0F1F1D] tabular-nums dark:border-[#2A3A36] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
                  >
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={w}>
                        ضریب {toPersianDigits(w)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.id)}
                    aria-label={`حذف ${m.name}`}
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-[#7A8A86] hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMember();
                  }
                }}
                placeholder="نام عضو جدید..."
                maxLength={40}
                className="min-h-[42px] flex-1 rounded-lg border border-dashed border-[#BFCAC7] bg-[#FAFBFB] px-3 text-sm text-[#0F1F1D] placeholder:text-[#8A9995] dark:border-[#324641] dark:bg-[#0E1614] dark:text-[#ECF2F0]"
              />
              <button
                type="button"
                onClick={handleAddMember}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[#D4DCDA] bg-white px-3.5 text-sm font-medium text-[#0F1F1D] hover:bg-[#EEF1F0] whitespace-nowrap dark:border-[#2A3A36] dark:bg-[#1B2825] dark:text-[#ECF2F0]"
              >
                <Plus className="h-4 w-4" />
                افزودن
              </button>
            </div>
          </div>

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
            className="min-h-[44px] rounded-lg bg-[#0B6E63] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#08554C] dark:bg-[#198C7E] dark:hover:bg-[#147468]"
          >
            {isEditing ? 'ذخیره تغییرات' : 'ایجاد رویداد'}
          </button>
        </div>
      </div>
    </div>
  );
}
