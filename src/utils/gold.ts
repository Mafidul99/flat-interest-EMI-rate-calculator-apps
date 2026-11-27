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
  INR: 7850,
  USD: 86,
  EUR: 80,
  GBP: 68,
  AED: 316,
  SGD: 116,
  CAD: 120,
  AUD: 132,
};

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
    const autoRatePerGram = safeRate * purity;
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
  maxDimension = 900,
  quality = 0.82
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
