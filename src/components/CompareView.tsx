import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { CurrencyCode, LoanInput } from '../types/loan';
import { CURRENCIES, calculateLoan, formatCurrency, formatNumber } from '../utils/finance';
import { SegmentedControl } from './IosControls';

interface CompareViewProps {
  currency: CurrencyCode;
  offerA: LoanInput;
  offerB: LoanInput;
  onChangeOfferA: (next: LoanInput) => void;
  onChangeOfferB: (next: LoanInput) => void;
  onApplyOfferToCalculator: (offer: LoanInput) => void;
}

function OfferCard({
  title,
  currency,
  offer,
  onChange,
  isCheaper,
  onUseInCalculator,
}: {
  title: string;
  currency: CurrencyCode;
  offer: LoanInput;
  onChange: (next: LoanInput) => void;
  isCheaper: boolean;
  onUseInCalculator: () => void;
}) {
  const cfg = CURRENCIES[currency];
  const res = calculateLoan(offer);
  const months = offer.tenureUnit === 'years' ? Math.round(offer.tenureValue * 12) : offer.tenureValue;

  return (
    <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-bold text-[#1C1C1E] dark:text-white">{title}</h3>
          <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums">
            {months} months · {res.allInEffectiveApr.toFixed(2)}% effective APR
          </p>
        </div>
        {isCheaper && (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#34C759]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Lower Cost
          </span>
        )}
      </div>

      <SegmentedControl
        ariaLabel={`${title} method`}
        value={offer.method}
        onChange={(method) => onChange({ ...offer, method })}
        options={[
          { value: 'flat', label: 'Flat Rate' },
          { value: 'reducing', label: 'Reducing' },
        ]}
      />

      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-3">
          <label className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
            Principal
          </label>
          <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
            <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] mr-1">{cfg.symbol}</span>
            <input
              type="number"
              min={0}
              step={cfg.stepPrincipal}
              value={offer.principal}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onChange({ ...offer, principal: Number.isNaN(v) ? 0 : Math.max(0, v) });
              }}
              className="w-28 bg-transparent text-right font-mono tabular-nums text-[14px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
            {offer.method === 'flat' ? 'Flat Rate (% p.a.)' : 'Reducing Rate (% p.a.)'}
          </label>
          <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
            <input
              type="number"
              min={0}
              max={60}
              step={0.25}
              value={offer.annualRate}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onChange({ ...offer, annualRate: Number.isNaN(v) ? 0 : Math.max(0, v) });
              }}
              className="w-20 bg-transparent text-right font-mono tabular-nums text-[14px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
            />
            <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] ml-1">%</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
            Tenure (Months)
          </label>
          <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
            <input
              type="number"
              min={1}
              max={480}
              step={1}
              value={months}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                onChange({
                  ...offer,
                  tenureUnit: 'months',
                  tenureValue: Number.isNaN(v) ? 1 : Math.max(1, Math.min(480, v)),
                });
              }}
              className="w-20 bg-transparent text-right font-mono tabular-nums text-[14px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
            />
            <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] ml-1">mo</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
            Processing Fee (%)
          </label>
          <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
            <input
              type="number"
              min={0}
              max={25}
              step={0.25}
              value={offer.feeType === 'percent' ? offer.processingFee : Number(((res.processingFeeAmount / Math.max(1, offer.principal)) * 100).toFixed(2))}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onChange({
                  ...offer,
                  feeType: 'percent',
                  processingFee: Number.isNaN(v) ? 0 : Math.max(0, v),
                });
              }}
              className="w-20 bg-transparent text-right font-mono tabular-nums text-[14px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
            />
            <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] ml-1">%</span>
          </div>
        </div>
      </div>

      {/* Summary Readout */}
      <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2]">Monthly EMI</span>
          <span className="text-[22px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white">
            {formatCurrency(res.monthlyEmi, currency, { decimals: res.monthlyEmi < 1000 ? 2 : 0 })}
          </span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#636366] dark:text-[#AEAEB2]">Total Interest</span>
          <span className="font-mono tabular-nums font-semibold text-[#1C1C1E] dark:text-white">
            {formatCurrency(res.totalInterest, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#636366] dark:text-[#AEAEB2]">Total Outflow (incl. fee)</span>
          <span className="font-mono tabular-nums font-semibold text-[#1C1C1E] dark:text-white">
            {formatCurrency(res.totalCostWithFee, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[#636366] dark:text-[#AEAEB2]">True Effective APR</span>
          <span className="font-mono tabular-nums font-bold text-[#007AFF] dark:text-[#0A84FF]">
            {res.allInEffectiveApr.toFixed(2)}%
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onUseInCalculator}
        className="w-full min-h-[42px] px-4 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[13px] font-semibold text-[#1C1C1E] dark:text-white inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
      >
        Load in Calculator
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function CompareView({
  currency,
  offerA,
  offerB,
  onChangeOfferA,
  onChangeOfferB,
  onApplyOfferToCalculator,
}: CompareViewProps) {
  const resA = calculateLoan(offerA);
  const resB = calculateLoan(offerB);

  const costDiff = Math.abs(resA.totalCostWithFee - resB.totalCostWithFee);
  const emiDiff = Math.abs(resA.monthlyEmi - resB.monthlyEmi);
  const aIsCheaper = resA.totalCostWithFee < resB.totalCostWithFee - 1;
  const bIsCheaper = resB.totalCostWithFee < resA.totalCostWithFee - 1;
  const tied = !aIsCheaper && !bIsCheaper;

  // Build SVG Cumulative Interest Curve points
  const maxMonths = Math.max(resA.months, resB.months, 1);
  const maxInterest = Math.max(resA.totalInterest, resB.totalInterest, 1);
  const width = 640;
  const height = 180;
  const padX = 16;
  const padY = 16;

  const buildPolyline = (schedule: typeof resA.schedule) => {
    const pts: string[] = [`${padX},${height - padY}`];
    schedule.forEach((row) => {
      const x = padX + (row.month / maxMonths) * (width - padX * 2);
      const y = height - padY - (row.cumulativeInterest / maxInterest) * (height - padY * 2);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    });
    return pts.join(' ');
  };

  return (
    <div className="space-y-5">
      {/* Comparison Verdict Banner */}
      <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[12px] font-semibold text-[#636366] dark:text-[#8E8E93]">
              Comparison Verdict
            </p>
            <h2 className="text-[20px] sm:text-[22px] font-bold text-[#1C1C1E] dark:text-white mt-0.5 text-balance">
              {tied
                ? 'Both offers cost virtually the same overall'
                : `${aIsCheaper ? 'Offer A' : 'Offer B'} saves ${formatCurrency(costDiff, currency)} in total cost`}
            </h2>
            <p className="text-[13px] text-[#636366] dark:text-[#AEAEB2] mt-1 tabular-nums">
              <span>Monthly EMI difference: {formatCurrency(emiDiff, currency, { decimals: emiDiff < 100 ? 2 : 0 })}/mo</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>
                APR spread: {Math.abs(resA.allInEffectiveApr - resB.allInEffectiveApr).toFixed(2)}%
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeOfferB({
                ...offerA,
                method: offerA.method === 'flat' ? 'reducing' : 'flat',
                annualRate:
                  offerA.method === 'flat'
                    ? Number(resA.equivalentReducingApr.toFixed(2))
                    : Number(resA.equivalentFlatRate.toFixed(2)),
              })
            }
            className="min-h-[42px] px-4 py-2 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            Match Offer B to Offer A EMI
          </button>
        </div>

        {/* Cumulative Interest SVG Chart */}
        <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[12px] font-semibold text-[#636366] dark:text-[#AEAEB2]">
              Cumulative Interest Over Time
            </span>
            <div className="flex items-center gap-4 text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#007AFF] inline-block" />
                Offer A ({offerA.method === 'flat' ? 'Flat' : 'Reducing'})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#FF9500] inline-block" />
                Offer B ({offerB.method === 'flat' ? 'Flat' : 'Reducing'})
              </span>
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-xl bg-[#F2F2F7]/70 dark:bg-black/40 p-2">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible" role="img" aria-label="Cumulative interest comparison chart">
              <line
                x1={padX}
                y1={height - padY}
                x2={width - padX}
                y2={height - padY}
                stroke="currentColor"
                className="text-black/10 dark:text-white/10"
                strokeWidth="1"
              />
              <line
                x1={padX}
                y1={height / 2}
                x2={width - padX}
                y2={height / 2}
                stroke="currentColor"
                className="text-black/5 dark:text-white/5"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <polyline
                fill="none"
                stroke="#007AFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={buildPolyline(resA.schedule)}
              />
              <polyline
                fill="none"
                stroke="#FF9500"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={buildPolyline(resB.schedule)}
              />
            </svg>
            <div className="flex items-center justify-between px-3 pb-1 text-[11px] font-mono tabular-nums text-[#636366] dark:text-[#8E8E93]">
              <span>Month 0</span>
              <span>Month {Math.round(maxMonths / 2)}</span>
              <span>Month {maxMonths} (Peak: {formatNumber(maxInterest, currency)})</span>
            </div>
          </div>
        </div>
      </section>

      {/* Two Side-by-Side Offer Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OfferCard
          title="Offer A"
          currency={currency}
          offer={offerA}
          onChange={onChangeOfferA}
          isCheaper={aIsCheaper}
          onUseInCalculator={() => onApplyOfferToCalculator(offerA)}
        />
        <OfferCard
          title="Offer B"
          currency={currency}
          offer={offerB}
          onChange={onChangeOfferB}
          isCheaper={bIsCheaper}
          onUseInCalculator={() => onApplyOfferToCalculator(offerB)}
        />
      </div>
    </div>
  );
}
