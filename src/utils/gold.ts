import { CurrencyCode, GoldCarat, GoldOrnamentItem } from '../types/loan';

export const CARAT_PURITY: Record<GoldCarat, { factor: number; label: string }> = {
  '24K': { factor: 0.999, label: '24K (99.9%)' },
  '22K': { factor: 0.916, label: '22K (91.6%)' },
  '20K': { factor: 0.833, label: '20K (83.3%)' },
  '18K': { factor: 0.75, label: '18K (75.0%)' },
  '14K': { factor: 0.585, label: '14K (58.5%)' },
};

export const ORNAMENT_TYPES = [
  'Ear Ring',
  'Necklace',
  'Bangle',
  'Finger Ring',
  'Gold Chain',
  'Bracelet',
  'Mangalsutra',
  'Pendant',
  'Gold Coin',
  'Anklet',
];

export const DEFAULT_GOLD_RATE_24K: Record<CurrencyCode, number> = {
  INR: 12575,
  USD: 86,
  EUR: 80,
  GBP: 68,
  AED: 316,
  SGD: 116,
  CAD: 120,
  AUD: 132,
};

export type RateDirection = 'up' | 'down' | 'flat';

export interface IbjaPurityRates {
  gold999: number;
  gold995: number;
  gold916: number;
  gold750: number;
  gold585: number;
}

export interface IbjaRateSnapshot {
  source: string;
  sourceUrl: string;
  date: string;
  session: 'AM' | 'PM';
  fetchedAt: string;
  perGram: IbjaPurityRates;
  changePerGram: IbjaPurityRates;
  arrows: Record<keyof IbjaPurityRates, RateDirection>;
  live: boolean;
  error?: string;
}

const STORAGE_KEY_IBJA_LAST = 'flaterate.ibja_last.v1';

export const IBJA_CAPTURED_RATES: IbjaRateSnapshot = {
  source: 'ibjarates.com',
  sourceUrl: 'https://www.ibjarates.com/',
  date: '04/12/2026',
  session: 'PM',
  fetchedAt: '2026-12-04T21:17:00-08:00',
  perGram: {
    gold999: 12575,
    gold995: 12524,
    gold916: 11518,
    gold750: 9431,
    gold585: 7356,
  },
  changePerGram: {
    gold999: 51,
    gold995: 50,
    gold916: 46,
    gold750: 38,
    gold585: 29,
  },
  arrows: {
    gold999: 'up',
    gold995: 'up',
    gold916: 'up',
    gold750: 'up',
    gold585: 'up',
  },
  live: false,
};

export function getCachedIbjaRates(): IbjaRateSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_IBJA_LAST);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<IbjaRateSnapshot>;
      if (parsed?.perGram?.gold999 && parsed?.perGram?.gold916) {
        return {
          ...IBJA_CAPTURED_RATES,
          ...parsed,
          perGram: { ...IBJA_CAPTURED_RATES.perGram, ...parsed.perGram },
          changePerGram: { ...IBJA_CAPTURED_RATES.changePerGram, ...parsed.changePerGram },
          arrows: { ...IBJA_CAPTURED_RATES.arrows, ...parsed.arrows },
          live: false,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return IBJA_CAPTURED_RATES;
}

export async function fetchLatestIbjaRates(): Promise<IbjaRateSnapshot> {
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
  const url = `${apiBase}/api/ibja-rates?t=${Date.now()}`;

  try {
    const resp = await fetch(url, {
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as Partial<IbjaRateSnapshot>;
    if (
      data?.perGram &&
      typeof data.perGram.gold999 === 'number' &&
      typeof data.perGram.gold916 === 'number'
    ) {
      const gold999 = data.perGram.gold999;
      const perGram: IbjaPurityRates = {
        gold999,
        gold995: data.perGram.gold995 ?? Math.round(gold999 * 0.996),
        gold916: data.perGram.gold916,
        gold750: data.perGram.gold750 ?? Math.round(gold999 * 0.75),
        gold585: data.perGram.gold585 ?? Math.round(gold999 * 0.585),
      };
      const changePerGram: IbjaPurityRates = {
        gold999: data.changePerGram?.gold999 ?? 0,
        gold995: data.changePerGram?.gold995 ?? 0,
        gold916: data.changePerGram?.gold916 ?? 0,
        gold750: data.changePerGram?.gold750 ?? 0,
        gold585: data.changePerGram?.gold585 ?? 0,
      };
      const inferDir = (key: keyof IbjaPurityRates): RateDirection => {
        const explicit = data.arrows?.[key];
        if (explicit === 'up' || explicit === 'down' || explicit === 'flat') return explicit;
        if (changePerGram[key] > 0) return 'up';
        if (changePerGram[key] < 0) return 'down';
        return 'flat';
      };

      const snapshot: IbjaRateSnapshot = {
        source: data.source || 'ibjarates.com',
        sourceUrl: data.sourceUrl || 'https://www.ibjarates.com/',
        date: data.date || IBJA_CAPTURED_RATES.date,
        session: data.session === 'AM' ? 'AM' : 'PM',
        fetchedAt: data.fetchedAt || new Date().toISOString(),
        perGram,
        changePerGram,
        arrows: {
          gold999: inferDir('gold999'),
          gold995: inferDir('gold995'),
          gold916: inferDir('gold916'),
          gold750: inferDir('gold750'),
          gold585: inferDir('gold585'),
        },
        live: true,
      };

      try {
        localStorage.setItem(STORAGE_KEY_IBJA_LAST, JSON.stringify(snapshot));
      } catch {
        // Ignore storage write errors
      }
      return snapshot;
    }
    throw new Error('Invalid IBJA response format');
  } catch (err) {
    const cached = getCachedIbjaRates();
    return {
      ...cached,
      live: false,
      error: err instanceof Error ? err.message : 'Unable to reach ibjarates.com',
    };
  }
}

export interface OrnamentValuation {
  id: string;
  netWeight: number;
  pureWeight: number;
  ratePerGram: number;
  isCustomRate: boolean;
  marketValue: number;
  eligibleLoan: number;
}

export interface GoldPortfolioSummary {
  totalPieces: number;
  totalGrossWeight: number;
  totalDeductions: number;
  totalNetWeight: number;
  totalPureWeight: number;
  totalMarketValue: number;
  maxEligibleLoan: number;
  byItem: Record<string, OrnamentValuation>;
}

export function computeGoldValuation(
  ornaments: GoldOrnamentItem[],
  goldRate24kPerGram: number,
  ltvPercent: number
): GoldPortfolioSummary {
  const safeRate = Math.max(0, goldRate24kPerGram);
  const safeLtv = Math.max(0, Math.min(100, ltvPercent)) / 100;

  let totalPieces = 0;
  let totalGrossWeight = 0;
  let totalDeductions = 0;
  let totalNetWeight = 0;
  let totalPureWeight = 0;
  let totalMarketValue = 0;

  const byItem: Record<string, OrnamentValuation> = {};

  for (const item of ornaments) {
    const pieces = Math.max(0, Math.round(item.pieces));
    const gross = Math.max(0, item.grossWeight);
    const deductions = Math.max(0, Math.min(gross, item.deductions));
    const netWeight = Math.max(0, gross - deductions);
    const purity = CARAT_PURITY[item.carat]?.factor ?? 0.916;
    const pureWeight = netWeight * purity;
    const autoRatePerGram = item.carat === '24K' ? safeRate : safeRate * purity;
    const isCustomRate =
      item.customRatePerGram !== undefined &&
      Number.isFinite(item.customRatePerGram) &&
      item.customRatePerGram >= 0;
    const ratePerGram = isCustomRate ? item.customRatePerGram! : autoRatePerGram;
    const marketValue = netWeight * ratePerGram;
    const eligibleLoan = marketValue * safeLtv;

    totalPieces += pieces;
    totalGrossWeight += gross;
    totalDeductions += deductions;
    totalNetWeight += netWeight;
    totalPureWeight += pureWeight;
    totalMarketValue += marketValue;

    byItem[item.id] = {
      id: item.id,
      netWeight,
      pureWeight,
      ratePerGram,
      isCustomRate,
      marketValue,
      eligibleLoan,
    };
  }

  return {
    totalPieces,
    totalGrossWeight,
    totalDeductions,
    totalNetWeight,
    totalPureWeight,
    totalMarketValue,
    maxEligibleLoan: totalMarketValue * safeLtv,
    byItem,
  };
}

/**
 * Compresses an uploaded image File into a clean JPEG data URL sized safely
 * for localStorage persistence and jsPDF embedding.
 */
export function compressGoldImage(
  file: File,
  maxDimension = 1400,
  quality = 0.92
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context is unavailable.'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
