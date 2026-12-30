import { formatJalaliDate, formatMoney, getTodayIso, toPersianDigits } from './jalali';
import { escapeCsvCell, maskSensitiveTokens, validateEventGroup } from './privacy';
import {
  CATEGORY_LABELS,
  calculateEventBalances,
  computeMinimumTransfers,
  getEventTotalSpend,
} from './settlement';
import type { EventGroup } from '../types/app';

const MAX_SHARE_BYTES = 180_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array | null {
  try {
    const clean = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
    const binary = atob(clean + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Generates a zero-server shareable URL containing the validated event snapshot in the URL hash.
 * Works 100% statically on GitHub Pages and inside WebView iframes without any backend database.
 */
export function buildZeroServerShareUrl(event: EventGroup, includeNotes: boolean): string {
  const sanitizedEvent: EventGroup = {
    ...event,
    expenses: event.expenses.map((e) => ({
      ...e,
      note: includeNotes && e.note ? maskSensitiveTokens(e.note) : undefined,
    })),
    settlements: event.settlements.map((s) => ({
      ...s,
      note: includeNotes && s.note ? maskSensitiveTokens(s.note) : undefined,
    })),
  };

  const payload = JSON.stringify({ v: 1, e: sanitizedEvent });
  const encoded = new TextEncoder().encode(payload);
  const b64 = bytesToBase64Url(encoded);
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#/share=${b64}`;
}

export function decodeZeroServerShareHash(rawHash: string): EventGroup | null {
  const match = /#\/share=([A-Za-z0-9\-_]+)/.exec(rawHash);
  if (!match) return null;
  const bytes = base64UrlToBytes(match[1]);
  if (!bytes || bytes.length > MAX_SHARE_BYTES) return null;

  try {
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { v?: number; e?: unknown };
    if (parsed?.v !== 1 || !parsed.e) return null;
    const validated = validateEventGroup(parsed.e);
    if (!validated) return null;
    return {
      ...validated,
      id: `shared-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

/**
 * Formats a clean, well-structured Persian expense & settlement summary ready to paste into groups/channels.
 * Never includes card numbers or sensitive personal identifiers.
 */
export function formatMessengerSummary(event: EventGroup, includeNotes = false): string {
  const balances = calculateEventBalances(event);
  const transfers = computeMinimumTransfers(balances);
  const totalSpend = getEventTotalSpend(event);
  const nameMap = new Map(event.members.map((m) => [m.id, m.name]));

  const lines: string[] = [];
  lines.push(`گزارش مالی «${event.name}»`);
  lines.push(`تاریخ تهیه: ${formatJalaliDate(getTodayIso(), 'long')}`);
  lines.push(`تعداد اعضا: ${toPersianDigits(event.members.length)} نفر | تعداد هزینه‌ها: ${toPersianDigits(event.expenses.length)} مورد`);
  lines.push(`جمع کل هزینه‌ها: ${formatMoney(totalSpend, event.currency)}`);
  if (event.budgetTotal > 0) {
    const diff = event.budgetTotal - totalSpend;
    lines.push(
      `بودجه برنامه‌ریزی‌شده: ${formatMoney(event.budgetTotal, event.currency)} (${
        diff >= 0
          ? `${formatMoney(diff, event.currency)} باقی‌مانده`
          : `${formatMoney(-diff, event.currency)} بیش از بودجه`
      })`
    );
  }
  lines.push('────────────────────');
  lines.push('تراز اعضا:');
  for (const b of balances) {
    const status =
      b.netBalance > 0
        ? `بستانکار: ${formatMoney(b.netBalance, event.currency)}`
        : b.netBalance < 0
          ? `بدهکار: ${formatMoney(-b.netBalance, event.currency)}`
          : 'تسویه‌شده';
    lines.push(`• ${b.name} — پرداختی: ${formatMoney(b.totalPaid, event.currency)} | سهم: ${formatMoney(b.totalShare, event.currency)} (${status})`);
  }

  lines.push('────────────────────');
  if (transfers.length === 0) {
    lines.push('وضعیت تسویه: همه حساب‌ها تسویه کامل شده است.');
  } else {
    lines.push(`پیشنهاد تسویه با کمترین انتقال (${toPersianDigits(transfers.length)} انتقال):`);
    transfers.forEach((t, idx) => {
      const fromName = nameMap.get(t.fromMemberId) ?? 'عضو';
      const toName = nameMap.get(t.toMemberId) ?? 'عضو';
      lines.push(`${toPersianDigits(idx + 1)}. ${fromName} ← ${toName}: ${formatMoney(t.amount, event.currency)}`);
    });
  }

  if (includeNotes && event.expenses.length > 0) {
    lines.push('────────────────────');
    lines.push('ریز هزینه‌ها:');
    const sorted = [...event.expenses].sort((a, b) => b.date.localeCompare(a.date));
    for (const e of sorted) {
      const payer = nameMap.get(e.paidBy) ?? 'عضو';
      const cleanNote = e.note ? ` — ${maskSensitiveTokens(e.note)}` : '';
      lines.push(`• ${formatJalaliDate(e.date)} | ${e.title}: ${formatMoney(e.amount, event.currency)} (پرداخت: ${payer})${cleanNote}`);
    }
  }

  return lines.join('\n');
}

export function downloadEventCsv(event: EventGroup): void {
  const nameMap = new Map(event.members.map((m) => [m.id, m.name]));
  const header = ['تاریخ شمسی', 'عنوان هزینه', 'دسته‌بندی', 'مبلغ', 'واحد', 'پرداخت‌کننده', 'یادداشت'];
  const rows = [...event.expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => [
      escapeCsvCell(formatJalaliDate(e.date)),
      escapeCsvCell(e.title),
      escapeCsvCell(CATEGORY_LABELS[e.category]),
      escapeCsvCell(e.amount),
      escapeCsvCell(event.currency === 'rial' ? 'ریال' : 'تومان'),
      escapeCsvCell(nameMap.get(e.paidBy) ?? ''),
      escapeCsvCell(e.note ? maskSensitiveTokens(e.note) : ''),
    ]);

  // UTF-8 BOM ensures Excel renders Persian headers & digits properly
  const csvContent = '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  triggerSafeDownload(csvContent, `hamkharj-${event.name.replace(/\s+/g, '-')}.csv`, 'text/csv;charset=utf-8');
}

export function triggerSafeDownload(content: string, filename: string, mimeType: string): void {
  const safeName = filename.replace(/[/\\:*?"<>|]/g, '_').slice(0, 80);
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for WebViews/iframes
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
