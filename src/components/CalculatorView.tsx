import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, RotateCcw, BookmarkPlus, ArrowRightLeft } from 'lucide-react';
import {
  CurrencyCode,
  FeeType,
  InterestMethod,
  LoanCalculationResult,
  LoanInput,
  TenureUnit,
} from '../types/loan';
import { CURRENCIES, formatCurrency, formatNumber } from '../utils/finance';
import { BreakdownDonut, IosSliderField, SegmentedControl } from './IosControls';

interface CalculatorViewProps {
  currency: CurrencyCode;
  input: LoanInput;
  result: LoanCalculationResult;
  onChangeInput: (next: LoanInput) => void;
  onReset: () => void;
  onOpenSaveModal: () => void;
  onSendToCompare: () => void;
  onOpenSchedule: () => void;
}

export function CalculatorView({
  currency,
  input,
  result,
  onChangeInput,
  onReset,
  onOpenSaveModal,
  onSendToCompare,
  onOpenSchedule,
}: CalculatorViewProps) {
  const cfg = CURRENCIES[currency];
  const [showFeeRow, setShowFeeRow] = useState(input.processingFee > 0);
  const [copied, setCopied] = useState(false);

  const handleMethodChange = (method: InterestMethod) => {
    onChangeInput({ ...input, method });
  };

  const handleTenureUnitChange = (nextUnit: TenureUnit) => {
    if (nextUnit === input.tenureUnit) return;
    const converted =
      nextUnit === 'years'
        ? Math.max(1, Math.round((input.tenureValue / 12) * 2) / 2)
        : Math.max(1, Math.round(input.tenureValue * 12));
    onChangeInput({ ...input, tenureUnit: nextUnit, tenureValue: converted });
  };

  const handleFeeTypeChange = (feeType: FeeType) => {
    const nextFee =
      feeType === 'percent'
        ? input.principal > 0
          ? Number(((result.processingFeeAmount / input.principal) * 100).toFixed(2))
          : 0
        : Math.round(result.processingFeeAmount);
    onChangeInput({ ...input, feeType, processingFee: nextFee });
  };

  const handleCopySummary = async () => {
    const lines = [
      `Loan Breakdown (${input.method === 'flat' ? 'Flat Rate' : 'Reducing Balance'})`,
      `Principal: ${formatCurrency(result.principal, currency)}`,
      `Rate: ${input.annualRate.toFixed(2)}% p.a. (${input.method})`,
      `Tenure: ${result.months} months`,
      `Monthly EMI: ${formatCurrency(result.monthlyEmi, currency, { decimals: 2 })}`,
      `Total Interest: ${formatCurrency(result.totalInterest, currency)}`,
      `Total Payable: ${formatCurrency(result.totalPayable, currency)}`,
      input.method === 'flat'
        ? `Equivalent Reducing APR: ${result.equivalentReducingApr.toFixed(2)}% p.a.`
        : `Equivalent Flat Rate: ${result.equivalentFlatRate.toFixed(2)}% p.a.`,
    ];
    if (result.processingFeeAmount > 0) {
      lines.push(
        `Processing Fee: ${formatCurrency(result.processingFeeAmount, currency)} (All-in APR: ${result.allInEffectiveApr.toFixed(2)}%)`
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const tenureMin = input.tenureUnit === 'years' ? 1 : 3;
  const tenureMax = input.tenureUnit === 'years' ? 30 : 120;
  const tenureStep = input.tenureUnit === 'years' ? 0.5 : 1;

  const isPresetActive = (p: (typeof cfg.presets)[number]) => {
    const months =
      input.tenureUnit === 'years' ? Math.round(input.tenureValue * 12) : input.tenureValue;
    return (
      Math.abs(input.principal - p.principal) < 1 &&
      Math.abs(input.annualRate - p.rate) < 0.01 &&
      months === p.months &&
      input.method === p.method
    );
  };

  return (
    <div className="space-y-5">
      {/* Quick Presets Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 max-w-full">
          <span className="text-[12px] font-semibold text-[#636366] dark:text-[#8E8E93] whitespace-nowrap shrink-0 mr-1">
            Presets
          </span>
          {cfg.presets.map((preset) => {
            const active = isPresetActive(preset);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onChangeInput({
                    ...input,
                    principal: preset.principal,
                    annualRate: preset.rate,
                    tenureUnit: 'months',
                    tenureValue: preset.months,
                    method: preset.method,
                  })
                }
                className={`min-h-[40px] px-3.5 py-1.5 rounded-[11px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
                  active
                    ? 'bg-[#007AFF] text-white'
                    : 'bg-white dark:bg-[#1C1C1E] text-[#1C1C1E] dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/[0.08] hover:bg-[#E5E5EA]/60 dark:hover:bg-[#2C2C2E]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="min-h-[40px] px-3 py-1.5 rounded-[11px] text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2] hover:text-[#1C1C1E] dark:hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Right Column on Desktop, Top Summary on Mobile via order */}
        <div className="lg:col-span-5 lg:order-2 space-y-4">
          <section
            aria-label="Calculation summary"
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                  Monthly EMI
                </p>
                <p className="text-[36px] sm:text-[42px] leading-[1.08] font-bold font-mono tabular-nums tracking-tight text-[#1C1C1E] dark:text-white mt-1">
                  {formatCurrency(result.monthlyEmi, currency, {
                    decimals: result.monthlyEmi < 1000 ? 2 : 0,
                  })}
                </p>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums mt-2">
                  <span>{result.months} months</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>
                    {input.annualRate.toFixed(2)}% {input.method === 'flat' ? 'flat' : 'reducing'}
                  </span>
                </p>
              </div>
            </div>

            {/* Effective APR / Flat Rate Equivalence Block */}
            <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                  {input.method === 'flat'
                    ? 'True Effective Reducing APR'
                    : 'Equivalent Flat Interest Rate'}
                </p>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] mt-0.5">
                  {input.method === 'flat'
                    ? 'What this loan costs on a standard reducing balance'
                    : 'How a flat-rate lender would quote this same EMI'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[22px] font-bold font-mono tabular-nums text-[#007AFF] dark:text-[#0A84FF]">
                  {input.method === 'flat'
                    ? `${result.equivalentReducingApr.toFixed(2)}%`
                    : `${result.equivalentFlatRate.toFixed(2)}%`}
                </span>
                <p className="text-[11px] font-medium text-[#636366] dark:text-[#8E8E93]">
                  p.a.
                </p>
              </div>
            </div>

            {/* Donut Visualization + Clean Unboxed Legend */}
            <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
              <BreakdownDonut
                principalPct={result.principalSharePct}
                interestPct={result.interestSharePct}
                centerLabel="Total Payable"
                centerValue={formatCurrency(result.totalPayable, currency, {
                  compact: result.totalPayable >= 1000000,
                })}
              />

              <div className="flex-1 w-full space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#007AFF] shrink-0" aria-hidden="true" />
                    <span className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                      Principal
                    </span>
                  </div>
                  <span className="text-[14px] font-semibold font-mono tabular-nums text-[#1C1C1E] dark:text-white">
                    {formatCurrency(result.principal, currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF9500] shrink-0" aria-hidden="true" />
                    <span className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                      Total Interest
                    </span>
                  </div>
                  <span className="text-[14px] font-semibold font-mono tabular-nums text-[#1C1C1E] dark:text-white">
                    {formatCurrency(result.totalInterest, currency)}
                  </span>
                </div>

                {result.processingFeeAmount > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#8E8E93] shrink-0" aria-hidden="true" />
                      <span className="text-[13px] font-medium text-[#636366] dark:text-[#AEAEB2]">
                        Upfront Fee
                      </span>
                    </div>
                    <span className="text-[14px] font-semibold font-mono tabular-nums text-[#1C1C1E] dark:text-white">
                      {formatCurrency(result.processingFeeAmount, currency)}
                    </span>
                  </div>
                )}

                <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                    {result.processingFeeAmount > 0 ? 'Total Outflow' : 'Total Payable'}
                  </span>
                  <span className="text-[15px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white">
                    {formatCurrency(result.totalCostWithFee, currency)}
                  </span>
                </div>
              </div>
            </div>

            {result.processingFeeAmount > 0 && (
              <div className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-[12px] text-[#636366] dark:text-[#AEAEB2] tabular-nums">
                <span>
                  Net disbursed: <strong className="text-[#1C1C1E] dark:text-white font-mono">{formatCurrency(result.netDisbursed, currency)}</strong>
                </span>
                <span>
                  All-in APR: <strong className="text-[#007AFF] dark:text-[#0A84FF] font-mono">{result.allInEffectiveApr.toFixed(2)}%</strong>
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenSaveModal}
                className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.98] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] focus-visible:ring-offset-2"
              >
                <BookmarkPlus className="w-4 h-4 shrink-0" />
                Save Scenario
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-[0.98] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                {copied ? <Check className="w-4 h-4 text-[#34C759] shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                {copied ? 'Copied' : 'Copy Summary'}
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onSendToCompare}
                className="min-h-[42px] px-3 py-2 rounded-[12px] border border-black/[0.08] dark:border-white/[0.1] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[#1C1C1E] dark:text-[#F5F5F7] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF] shrink-0" />
                Compare vs Reducing
              </button>
              <button
                type="button"
                onClick={onOpenSchedule}
                className="min-h-[42px] px-3 py-2 rounded-[12px] border border-black/[0.08] dark:border-white/[0.1] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[#1C1C1E] dark:text-[#F5F5F7] text-[12px] font-semibold inline-flex items-center justify-center whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                View Schedule ({result.months}m)
              </button>
            </div>
          </section>
        </div>

        {/* Left Column on Desktop: Grouped iOS Inputs */}
        <div className="lg:col-span-7 lg:order-1 space-y-4">
          {/* Calculation Method Grouped Section */}
          <section
            aria-label="Interest calculation method"
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white">
                  Interest Calculation Method
                </h2>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] mt-0.5">
                  {input.method === 'flat'
                    ? 'Flat rate charges interest on the full original principal every month.'
                    : 'Reducing balance charges interest only on the remaining unpaid principal.'}
                </p>
              </div>
            </div>
            <SegmentedControl
              ariaLabel="Interest Method"
              value={input.method}
              onChange={handleMethodChange}
              options={[
                { value: 'flat', label: 'Flat Interest Rate' },
                { value: 'reducing', label: 'Reducing Balance EMI' },
              ]}
            />
          </section>

          {/* Primary Loan Parameters Grouped Inset List */}
          <section
            aria-label="Loan parameters"
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]"
          >
            <IosSliderField
              id="principal-input"
              label="Loan Principal"
              value={input.principal}
              min={cfg.minPrincipal}
              max={cfg.maxPrincipal}
              step={cfg.stepPrincipal}
              prefix={cfg.symbol}
              formatDisplay={(v) => formatNumber(v, currency, 0)}
              helperText={`Monthly principal avg: ${formatCurrency(result.principal / result.months, currency)}`}
              onChange={(principal) => onChangeInput({ ...input, principal })}
            />

            <IosSliderField
              id="rate-input"
              label={input.method === 'flat' ? 'Flat Interest Rate (p.a.)' : 'Reducing Interest Rate (p.a.)'}
              value={input.annualRate}
              min={0}
              max={36}
              step={0.1}
              decimals={2}
              suffix="%"
              showStepper
              stepperStep={0.25}
              helperText={
                input.method === 'flat'
                  ? `≈ ${result.equivalentReducingApr.toFixed(2)}% reducing APR`
                  : `≈ ${result.equivalentFlatRate.toFixed(2)}% flat rate`
              }
              onChange={(annualRate) => onChangeInput({ ...input, annualRate })}
            />

            <IosSliderField
              id="tenure-input"
              label="Loan Tenure"
              value={input.tenureValue}
              min={tenureMin}
              max={tenureMax}
              step={tenureStep}
              decimals={input.tenureUnit === 'years' && input.tenureValue % 1 !== 0 ? 1 : 0}
              suffix={input.tenureUnit === 'years' ? 'yr' : 'mo'}
              showStepper
              stepperStep={input.tenureUnit === 'years' ? 1 : 3}
              helperText={`${result.months} monthly payments`}
              onChange={(tenureValue) => onChangeInput({ ...input, tenureValue })}
              rightHeaderSlot={
                <div className="flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] mr-1">
                  <button
                    type="button"
                    onClick={() => handleTenureUnitChange('months')}
                    className={`min-h-[32px] px-2.5 rounded-[8px] text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      input.tenureUnit === 'months'
                        ? 'bg-white dark:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white shadow-xs'
                        : 'text-[#636366] dark:text-[#AEAEB2]'
                    }`}
                  >
                    Mo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTenureUnitChange('years')}
                    className={`min-h-[32px] px-2.5 rounded-[8px] text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      input.tenureUnit === 'years'
                        ? 'bg-white dark:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white shadow-xs'
                        : 'text-[#636366] dark:text-[#AEAEB2]'
                    }`}
                  >
                    Yr
                  </button>
                </div>
              }
            />

            {/* Collapsible Processing Fee Row */}
            <div>
              <button
                type="button"
                onClick={() => setShowFeeRow((prev) => !prev)}
                className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F2F2F7]/60 dark:hover:bg-white/[0.03] transition-colors rounded-b-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF]"
              >
                <div>
                  <span className="text-[14px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]">
                    Processing Fee & Charges
                  </span>
                  <span className="text-[12px] text-[#636366] dark:text-[#8E8E93] ml-2 tabular-nums">
                    {result.processingFeeAmount > 0
                      ? formatCurrency(result.processingFeeAmount, currency)
                      : 'Optional'}
                  </span>
                </div>
                {showFeeRow ? (
                  <ChevronUp className="w-4 h-4 text-[#8E8E93] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#8E8E93] shrink-0" />
                )}
              </button>

              {showFeeRow && (
                <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-black/[0.04] dark:border-white/[0.06]">
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
                    <div className="flex items-center p-1 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E]">
                      <button
                        type="button"
                        onClick={() => handleFeeTypeChange('percent')}
                        className={`min-h-[34px] px-3 rounded-[8px] text-[12px] font-semibold transition-colors whitespace-nowrap ${
                          input.feeType === 'percent'
                            ? 'bg-white dark:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white shadow-xs'
                            : 'text-[#636366] dark:text-[#AEAEB2]'
                        }`}
                      >
                        % of Loan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeeTypeChange('fixed')}
                        className={`min-h-[34px] px-3 rounded-[8px] text-[12px] font-semibold transition-colors whitespace-nowrap ${
                          input.feeType === 'fixed'
                            ? 'bg-white dark:bg-[#3A3A3C] text-[#1C1C1E] dark:text-white shadow-xs'
                            : 'text-[#636366] dark:text-[#AEAEB2]'
                        }`}
                      >
                        Fixed ({cfg.symbol})
                      </button>
                    </div>

                    <div className="flex items-center rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 min-h-[40px] focus-within:ring-2 focus-within:ring-[#007AFF]">
                      {input.feeType === 'fixed' && (
                        <span className="text-[14px] text-[#636366] dark:text-[#AEAEB2] mr-1">
                          {cfg.symbol}
                        </span>
                      )}
                      <input
                        aria-label="Processing fee amount"
                        type="number"
                        min={0}
                        step={input.feeType === 'percent' ? 0.25 : 50}
                        value={input.processingFee}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChangeInput({
                            ...input,
                            processingFee: Number.isNaN(val) ? 0 : Math.max(0, val),
                          });
                        }}
                        className="w-24 bg-transparent text-right font-mono tabular-nums text-[15px] font-semibold text-[#1C1C1E] dark:text-white focus:outline-none"
                      />
                      {input.feeType === 'percent' && (
                        <span className="text-[13px] text-[#636366] dark:text-[#AEAEB2] ml-1">
                          %
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Compact Flat vs Reducing Quick Insight Card */}
          <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5">
            <div className="grid grid-cols-3 gap-4 text-center sm:text-left">
              <div>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">Interest / Principal</p>
                <p className="text-[16px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {result.interestMultiplierPct.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">Avg Monthly Interest</p>
                <p className="text-[16px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {formatCurrency(result.totalInterest / result.months, currency)}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#636366] dark:text-[#8E8E93]">Payoff Year</p>
                <p className="text-[16px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white mt-0.5">
                  {new Date(
                    new Date().getFullYear(),
                    new Date().getMonth() + result.months
                  ).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
