function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function sanitizePlainText(input: unknown, maxLen = 160): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Checks if user accidentally typed sensitive financial/personal identifiers
 * (16-digit card number, 24-digit Sheba IBAN, or 10-digit national code)
 * so the app can warn them before storing.
 */
export interface SensitiveWarning {
  type: 'card' | 'sheba' | 'national_id';
  message: string;
}

export function detectSensitiveData(text: string): SensitiveWarning | null {
  if (!text || text.trim().length < 8) return null;
  const normalized = toEnglishDigits(text);

  const shebaClean = normalized.replace(/[\s\-_]/g, '').toUpperCase();
  if (/IR\d{24}/.test(shebaClean)) {
    return {
      type: 'sheba',
      message: 'به‌منظور حفظ امنیت مالی، از ثبت شماره شبا در توضیحات یا یادداشت‌ها خودداری کنید.',
    };
  }

  const cardMatch = /(?:\d[\s\-]?){16}/.exec(normalized);
  if (cardMatch) {
    const digitsOnly = cardMatch[0].replace(/\D/g, '');
    if (digitsOnly.length === 16) {
      return {
        type: 'card',
        message: 'شماره کارت بانکی شناسایی شد. این برنامه هیچ شماره کارتی ذخیره نمی‌کند؛ لطفاً این عدد را حذف کنید.',
      };
    }
  }

  if (/(کد\s*ملی|ملی|national)/i.test(normalized) && /\b\d{10}\b/.test(normalized.replace(/\s+/g, ' '))) {
    return {
      type: 'national_id',
      message: 'برای حفظ حریم خصوصی، از ثبت کد ملی در توضیحات خودداری کنید.',
    };
  }

  return null;
}

export function maskSensitiveTokens(text: string): string {
  const normalized = toEnglishDigits(text);
  return normalized
    .replace(/IR[\s\-]?(?:\d[\s\-]?){24}/gi, '[شبا حذف‌شده]')
    .replace(/(?:\d[\s\-]?){16}/g, '[شماره کارت حذف‌شده]');
}
