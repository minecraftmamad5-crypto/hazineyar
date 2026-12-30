import type { LivePriceRow, MarketAssetMeta, MarketSymbol } from './types';

// Strictly fiat currency, gold, and official coins (zero cryptocurrency per platform rules)
export const MARKET_ASSETS: MarketAssetMeta[] = [
  { symbol: 'USD_IRR_FREE', fallbackId: 'usd', nameFa: 'دلار آمریکا', nameEn: 'US Dollar', group: 'currency' },
  { symbol: 'EUR_IRR_FREE', fallbackId: 'eur', nameFa: 'یورو', nameEn: 'Euro', group: 'currency' },
  { symbol: 'GBP_IRR_FREE', fallbackId: 'gbp', nameFa: 'پوند انگلیس', nameEn: 'British Pound', group: 'currency' },
  { symbol: 'AED_IRR_FREE', fallbackId: 'aed', nameFa: 'درهم امارات', nameEn: 'UAE Dirham', group: 'currency' },
  { symbol: 'GOLD_18K_IRR', fallbackId: 'gold-18k', nameFa: 'طلای ۱۸ عیار', nameEn: '18K Gold', group: 'gold' },
  { symbol: 'GOLD_24K_IRR', fallbackId: 'gold-24k', nameFa: 'طلای ۲۴ عیار', nameEn: '24K Gold', group: 'gold' },
  { symbol: 'COIN_EMAMI_IRR', fallbackId: 'coin-emami', nameFa: 'سکه امامی', nameEn: 'Emami Coin', group: 'coin' },
  { symbol: 'COIN_BAHAR_IRR', fallbackId: 'coin-bahar-azadi', nameFa: 'بهار آزادی', nameEn: 'Bahar Azadi', group: 'coin' },
  { symbol: 'COIN_HALF_IRR', fallbackId: 'coin-half', nameFa: 'نیم‌سکه', nameEn: 'Half Coin', group: 'coin' },
  { symbol: 'COIN_QUARTER_IRR', fallbackId: 'coin-quarter', nameFa: 'ربع‌سکه', nameEn: 'Quarter Coin', group: 'coin' },
];

const WANTED_SYMBOLS = new Set<string>(MARKET_ASSETS.map((a) => a.symbol));

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

export interface MarketFetchResult {
  prices: Record<string, LivePriceRow>;
  source: string;
  updatedAt: string;
}

export async function fetchLiveMarketRates(): Promise<MarketFetchResult | null> {
  const primaryUrls = [
    'https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/latest-toman.json',
    'https://cdn.jsdelivr.net/gh/iran-market/iran-market.github.io@main/data/latest-toman.json',
  ];

  for (const url of primaryUrls) {
    try {
      const payload = (await fetchJsonWithTimeout(url)) as {
        data?: { categories?: Record<string, unknown[]>; generated_at?: string };
        meta?: { published_at?: string };
      };
      const categories = payload?.data?.categories;
      if (!categories || typeof categories !== 'object') continue;

      const rows = Object.values(categories).flat();
      const map: Record<string, LivePriceRow> = {};

      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        const symbol = typeof r.symbol === 'string' ? r.symbol : '';
        const price = Number(r.price);
        if (WANTED_SYMBOLS.has(symbol) && Number.isFinite(price) && price > 0) {
          map[symbol] = {
            symbol: symbol as MarketSymbol,
            price: Math.round(price),
            stale: Boolean(r.stale),
            change_pct:
              typeof r.change_pct === 'number' && Number.isFinite(r.change_pct)
                ? r.change_pct
                : null,
            source: typeof r.source === 'string' ? r.source : 'Iran Market Data',
          };
        }
      }

      if (Object.keys(map).length >= 4) {
        return {
          prices: map,
          source: 'Iran Market Data',
          updatedAt:
            payload.data?.generated_at ||
            payload.meta?.published_at ||
            new Date().toISOString(),
        };
      }
    } catch {
      // Try next public mirror
    }
  }

  // Fallback no-key feed (Toman values)
  try {
    const payload = (await fetchJsonWithTimeout('https://nerkhara.com/api/v1/latest.json')) as {
      items?: unknown[];
      data?: unknown[];
    };
    const rows = Array.isArray(payload.items)
      ? payload.items
      : Array.isArray(payload.data)
        ? payload.data
        : [];
    const map: Record<string, LivePriceRow> = {};
    let updatedAt = '';

    for (const asset of MARKET_ASSETS) {
      const match = rows.find((raw) => {
        if (!raw || typeof raw !== 'object') return false;
        const r = raw as Record<string, unknown>;
        return r.id === asset.fallbackId || r.symbol === asset.fallbackId;
      }) as Record<string, unknown> | undefined;

      if (match) {
        const price = Number(match.price);
        if (Number.isFinite(price) && price > 0) {
          map[asset.symbol] = {
            symbol: asset.symbol,
            price: Math.round(price),
            stale: Boolean(match.stale),
            change_pct:
              typeof match.change_pct === 'number' && Number.isFinite(match.change_pct)
                ? match.change_pct
                : null,
            source: 'NerkhAra',
          };
          if (!updatedAt && typeof match.updated_utc === 'string') {
            updatedAt = match.updated_utc;
          } else if (!updatedAt && typeof match.updated_at === 'string') {
            updatedAt = match.updated_at;
          }
        }
      }
    }

    if (Object.keys(map).length >= 3) {
      return {
        prices: map,
        source: 'NerkhAra',
        updatedAt: updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Offline or blocked
  }

  return null;
}
