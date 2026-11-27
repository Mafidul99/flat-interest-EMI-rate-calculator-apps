export type InterestMethod = 'flat' | 'reducing';

export type TenureUnit = 'months' | 'years';

export type FeeType = 'percent' | 'fixed';

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'CAD' | 'AUD';

export type AppTab = 'calculator' | 'compare' | 'schedule' | 'saved';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  defaultPrincipal: number;
  minPrincipal: number;
  maxPrincipal: number;
  stepPrincipal: number;
  presets: { label: string; principal: number; rate: number; months: number; method: InterestMethod }[];
}

export interface LoanInput {
  principal: number;
  annualRate: number;
  tenureValue: number;
  tenureUnit: TenureUnit;
  method: InterestMethod;
  processingFee: number;
  feeType: FeeType;
}

export interface AmortizationRow {
  month: number;
  emi: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
}

export interface YearlyAmortizationRow {
  year: number;
  emiTotal: number;
  principalPaid: number;
  interestPaid: number;
  endingBalance: number;
  cumulativeInterest: number;
}

export interface LoanCalculationResult {
  principal: number;
  months: number;
  method: InterestMethod;
  inputRateAnnual: number;
  monthlyEmi: number;
  totalInterest: number;
  totalPayable: number;
  processingFeeAmount: number;
  netDisbursed: number;
  totalCostWithFee: number;
  equivalentFlatRate: number;
  equivalentReducingApr: number;
  allInEffectiveApr: number;
  interestMultiplierPct: number;
  principalSharePct: number;
  interestSharePct: number;
  schedule: AmortizationRow[];
  effectiveReducingSchedule: AmortizationRow[];
  yearlySchedule: YearlyAmortizationRow[];
}

export interface SavedScenario {
  id: string;
  title: string;
  createdAt: string;
  currency: CurrencyCode;
  input: LoanInput;
}
