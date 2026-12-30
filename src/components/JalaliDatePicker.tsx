import {
  JALALI_MONTHS,
  getJalaliFromIso,
  getJalaliMonthLength,
  jalaliToIso,
  toPersianDigits,
} from '../lib/jalali';

interface JalaliDatePickerProps {
  value: string; // canonical YYYY-MM-DD
  onChange: (isoDate: string) => void;
  label?: string;
}

export function JalaliDatePicker({ value, onChange, label = 'تاریخ (شمسی)' }: JalaliDatePickerProps) {
  const [jy, jm, jd] = getJalaliFromIso(value);
  const maxDay = getJalaliMonthLength(jy, jm);

  const years: number[] = [];
  for (let y = jy - 3; y <= jy + 2; y++) {
    years.push(y);
  }

  const days: number[] = [];
  for (let d = 1; d <= maxDay; d++) {
    days.push(d);
  }

  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-[#52625E] dark:text-[#93A4A0]">
        {label}
      </span>
      <div className="grid grid-cols-3 gap-2">
        <select
          aria-label="روز"
          value={jd}
          onChange={(e) => onChange(jalaliToIso(jy, jm, Number(e.target.value)))}
          className="min-h-[44px] rounded-lg border border-[#D4DCDA] bg-white px-2.5 text-sm text-[#0F1F1D] tabular-nums dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
        >
          {days.map((d) => (
            <option key={d} value={d}>
              {toPersianDigits(d)}
            </option>
          ))}
        </select>

        <select
          aria-label="ماه"
          value={jm}
          onChange={(e) => onChange(jalaliToIso(jy, Number(e.target.value), jd))}
          className="min-h-[44px] rounded-lg border border-[#D4DCDA] bg-white px-2.5 text-sm text-[#0F1F1D] dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
        >
          {JALALI_MONTHS.map((name, idx) => (
            <option key={name} value={idx + 1}>
              {name}
            </option>
          ))}
        </select>

        <select
          aria-label="سال"
          value={jy}
          onChange={(e) => onChange(jalaliToIso(Number(e.target.value), jm, jd))}
          className="min-h-[44px] rounded-lg border border-[#D4DCDA] bg-white px-2.5 text-sm text-[#0F1F1D] tabular-nums dark:border-[#2A3A36] dark:bg-[#131C1A] dark:text-[#ECF2F0]"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {toPersianDigits(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
