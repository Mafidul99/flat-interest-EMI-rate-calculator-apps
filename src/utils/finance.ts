import {
  AmortizationRow,
  CurrencyCode,
  CurrencyConfig,
  LoanCalculationResult,
  LoanInput,
  YearlyAmortizationRow,
} from '../types/loan';

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    locale: 'en-US',
    defaultPrincipal: 25000,
    minPrincipal: 500,
    maxPrincipal: 250000,
    stepPrincipal: 500,
    presets: [
      { label: 'Auto Loan', principal: 28000, rate: 6.5, months: 48, method: 'flat' },
      { label: 'Personal', principal: 12000, rate: 9.25, months: 36, method: 'flat' },
      { label: 'Equipment', principal: 45000, rate: 11.5, months: 60, method: 'reducing' },
      { label: 'Electronics', principal: 2400, rate: 8.0, months: 12, method: 'flat' },
    ],
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    name: 'Indian Rupee',
    locale: 'en-IN',
    defaultPrincipal: 500000,
    minPrincipal: 10000,
    maxPrincipal: 10000000,
    stepPrincipal: 10000,
    presets: [
      { label: 'Car Loan', principal: 800000, rate: 7.5, months: 48, method: 'flat' },
      { label: 'Two-Wheeler', principal: 120000, rate: 9.9, months: 24, method: 'flat' },
      { label: 'Personal', principal: 500000, rate: 12.5, months: 36, method: 'reducing' },
      { label: 'Gold / Top-Up', principal: 250000, rate: 8.25, months: 12, method: 'flat' },
    ],
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    locale: 'en-IE',
    defaultPrincipal: 20000,
    minPrincipal: 500,
    maxPrincipal: 250000,
    stepPrincipal: 500,
    presets: [
      { label: 'Auto Finance', principal: 24000, rate: 5.9, months: 48, method: 'flat' },
      { label: 'Consumer', principal: 10000, rate: 8.5, months: 36, method: 'flat' },
      { label: 'Renovation', principal: 35000, rate: 7.2, months: 60, method: 'reducing' },
    ],
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    locale: 'en-GB',
    defaultPrincipal: 15000,
    minPrincipal: 500,
    maxPrincipal: 200000,
    stepPrincipal: 500,
    presets: [
      { label: 'Vehicle HP', principal: 18000, rate: 6.2, months: 48, method: 'flat' },
      { label: 'Personal', principal: 10000, rate: 8.9, months: 36, method: 'reducing' },
      { label: 'Home Studio', principal: 25000, rate: 7.4, months: 60, method: 'flat' },
    ],
  },
  AED: {
    code: 'AED',
    symbol: 'د.إ',
    name: 'UAE Dirham',
    locale: 'en-AE',
    defaultPrincipal: 100000,
    minPrincipal: 5000,
    maxPrincipal: 1500000,
    stepPrincipal: 5000,
    presets: [
      { label: 'Auto Loan', principal: 120000, rate: 3.99, months: 48, method: 'flat' },
      { label: 'Personal', principal: 80000, rate: 5.49, months: 36, method: 'flat' },
      { label: 'Reducing Ref', principal: 150000, rate: 8.5, months: 48, method: 'reducing' },
    ],
  },
  SGD: {
    code: 'SGD',
    symbol: 'S$',
    name: 'Singapore Dollar',
    locale: 'en-SG',
    defaultPrincipal: 40000,
    minPrincipal: 1000,
    maxPrincipal: 300000,
    stepPrincipal: 1000,
    presets: [
      { label: 'COE / Car', principal: 75000, rate: 2.78, months: 60, method: 'flat' },
      { label: 'Renovation', principal: 30000, rate: 4.5, months: 36, method: 'flat' },
      { label: 'Education', principal: 25000, rate: 5.2, months: 48, method: 'reducing' },
    ],
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    name: 'Canadian Dollar',
    locale: 'en-CA',
    defaultPrincipal: 30000,
    minPrincipal: 500,
    maxPrincipal: 250000,
    stepPrincipal: 500,
    presets: [
      { label: 'Auto Loan', principal: 32000, rate: 6.4, months: 60, method: 'flat' },
      { label: 'Personal', principal: 15000, rate: 9.5, months: 36, method: 'reducing' },
    ],
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'Australian Dollar',
    locale: 'en-AU',
    defaultPrincipal: 30000,
    minPrincipal: 500,
    maxPrincipal: 250000,
    stepPrincipal: 500,
    presets: [
      { label: 'Car Finance', principal: 35000, rate: 6.8, months: 60, method: 'flat' },
      { label: 'Personal', principal: 15000, rate: 10.2, months: 36, method: 'reducing' },
    ],
  },
};

export function formatCurrency(
  amount: number,
  currencyCode: CurrencyCode,
  options?: { decimals?: number; compact?: boolean }
): string {
  const cfg = CURRENCIES[currencyCode];
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const decimals = options?.decimals ?? 0;

  if (options?.compact && Math.abs(safeAmount) >= 1000) {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(safeAmount);
  }

  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);
}

export function formatNumber(amount: number, currencyCode: CurrencyCode, decimals = 0): string {
  const cfg = CURRENCIES[currencyCode];
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);
}

/**
 * Solves for the annual reducing-balance interest rate (APR %) given
 * net cash received (principal - upfront fee), fixed monthly EMI, and tenure in months.
 * Uses bounded bisection for guaranteed monotonic convergence without NaN spikes.
 */
export function solveEffectiveAnnualRate(
  netPrincipal: number,
  monthlyEmi: number,
  months: number
): number {
  if (netPrincipal <= 0 || monthlyEmi <= 0 || months <= 0) {
    return 0;
  }

  const totalPaid = monthlyEmi * months;
  if (totalPaid <= netPrincipal + 1e-6) {
    return 0;
  }

  const emiForMonthlyRate = (r: number): number => {
    if (r <= 1e-10) return netPrincipal / months;
    const factor = Math.pow(1 + r, months);
    if (!Number.isFinite(factor)) return netPrincipal * r;
    return (netPrincipal * r * factor) / (factor - 1);
  };

  let low = 0;
  let high = 0.5; // 600% APR upper bound
  while (emiForMonthlyRate(high) < monthlyEmi && high < 5) {
    high *= 2;
  }

  for (let i = 0; i < 64; i++) {
    const mid = (low + high) / 2;
    const estimatedEmi = emiForMonthlyRate(mid);
    if (estimatedEmi < monthlyEmi) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const monthlyRate = (low + high) / 2;
  return monthlyRate * 12 * 100;
}

function buildReducingSchedule(
  principal: number,
  annualRatePct: number,
  months: number,
  monthlyEmi: number
): AmortizationRow[] {
  const rows: AmortizationRow[] = [];
  const monthlyRate = annualRatePct / 12 / 100;
  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;

  for (let m = 1; m <= months; m++) {
    const interestPaid = monthlyRate > 0 ? balance * monthlyRate : 0;
    let principalPaid = monthlyEmi - interestPaid;

    if (m === months || principalPaid > balance) {
      principalPaid = balance;
    }

    const actualEmi = principalPaid + interestPaid;
    balance = Math.max(0, balance - principalPaid);
    cumulativeInterest += interestPaid;
    cumulativePrincipal += principalPaid;

    rows.push({
      month: m,
      emi: actualEmi,
      principalPaid,
      interestPaid,
      remainingBalance: balance,
      cumulativeInterest,
      cumulativePrincipal,
    });
  }

  return rows;
}

function buildFlatSchedule(
  principal: number,
  totalInterest: number,
  months: number,
  monthlyEmi: number
): AmortizationRow[] {
  const rows: AmortizationRow[] = [];
  const monthlyPrincipal = principal / months;
  const monthlyInterest = totalInterest / months;
  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;

  for (let m = 1; m <= months; m++) {
    const principalPaid = m === months ? balance : monthlyPrincipal;
    const interestPaid = monthlyInterest;
    balance = Math.max(0, balance - principalPaid);
    cumulativeInterest += interestPaid;
    cumulativePrincipal += principalPaid;

    rows.push({
      month: m,
      emi: monthlyEmi,
      principalPaid,
      interestPaid,
      remainingBalance: balance,
      cumulativeInterest,
      cumulativePrincipal,
    });
  }

  return rows;
}

function aggregateYearlySchedule(rows: AmortizationRow[]): YearlyAmortizationRow[] {
  const years: YearlyAmortizationRow[] = [];
  for (let i = 0; i < rows.length; i += 12) {
    const slice = rows.slice(i, i + 12);
    const yearIndex = Math.floor(i / 12) + 1;
    const emiTotal = slice.reduce((sum, r) => sum + r.emi, 0);
    const principalPaid = slice.reduce((sum, r) => sum + r.principalPaid, 0);
    const interestPaid = slice.reduce((sum, r) => sum + r.interestPaid, 0);
    const last = slice[slice.length - 1];
    years.push({
      year: yearIndex,
      emiTotal,
      principalPaid,
      interestPaid,
      endingBalance: last.remainingBalance,
      cumulativeInterest: last.cumulativeInterest,
    });
  }
  return years;
}

export function calculateLoan(input: LoanInput): LoanCalculationResult {
  const principal = Math.max(0, input.principal);
  const annualRate = Math.max(0, input.annualRate);
  const rawMonths =
    input.tenureUnit === 'years' ? Math.round(input.tenureValue * 12) : Math.round(input.tenureValue);
  const months = Math.max(1, Math.min(480, rawMonths));
  const years = months / 12;

  const processingFeeAmount =
    input.feeType === 'percent'
      ? (principal * Math.max(0, input.processingFee)) / 100
      : Math.max(0, Math.min(principal * 0.5, input.processingFee));

  const netDisbursed = Math.max(1, principal - processingFeeAmount);

  let monthlyEmi = 0;
  let totalInterest = 0;
  let totalPayable = 0;
  let equivalentFlatRate = annualRate;
  let equivalentReducingApr = annualRate;
  let schedule: AmortizationRow[] = [];
  let effectiveReducingSchedule: AmortizationRow[] = [];

  if (input.method === 'flat') {
    totalInterest = principal * (annualRate / 100) * years;
    totalPayable = principal + totalInterest;
    monthlyEmi = totalPayable / months;
    equivalentFlatRate = annualRate;
    equivalentReducingApr = solveEffectiveAnnualRate(principal, monthlyEmi, months);

    schedule = buildFlatSchedule(principal, totalInterest, months, monthlyEmi);
    effectiveReducingSchedule = buildReducingSchedule(
      principal,
      equivalentReducingApr,
      months,
      monthlyEmi
    );
  } else {
    const monthlyRate = annualRate / 12 / 100;
    if (monthlyRate <= 1e-10) {
      monthlyEmi = principal / months;
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      monthlyEmi = (principal * monthlyRate * factor) / (factor - 1);
    }
    totalPayable = monthlyEmi * months;
    totalInterest = Math.max(0, totalPayable - principal);
    equivalentReducingApr = annualRate;
    equivalentFlatRate =
      principal > 0 && years > 0 ? (totalInterest / (principal * years)) * 100 : 0;

    schedule = buildReducingSchedule(principal, annualRate, months, monthlyEmi);
    effectiveReducingSchedule = schedule;
  }

  const allInEffectiveApr =
    processingFeeAmount > 0
      ? solveEffectiveAnnualRate(netDisbursed, monthlyEmi, months)
      : equivalentReducingApr;

  const totalCostWithFee = totalPayable + processingFeeAmount;
  const interestMultiplierPct = principal > 0 ? (totalInterest / principal) * 100 : 0;
  const principalSharePct = totalPayable > 0 ? (principal / totalPayable) * 100 : 100;
  const interestSharePct = totalPayable > 0 ? (totalInterest / totalPayable) * 100 : 0;

  return {
    principal,
    months,
    method: input.method,
    inputRateAnnual: annualRate,
    monthlyEmi,
    totalInterest,
    totalPayable,
    processingFeeAmount,
    netDisbursed,
    totalCostWithFee,
    equivalentFlatRate,
    equivalentReducingApr,
    allInEffectiveApr,
    interestMultiplierPct,
    principalSharePct,
    interestSharePct,
    schedule,
    effectiveReducingSchedule,
    yearlySchedule: aggregateYearlySchedule(schedule),
  };
}
