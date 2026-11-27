import React, { useState } from 'react';
import { ArrowRight, ArrowRightLeft, Bookmark, Trash2 } from 'lucide-react';
import { CurrencyCode, SavedScenario } from '../types/loan';
import { calculateLoan, formatCurrency } from '../utils/finance';

interface SavedViewProps {
  scenarios: SavedScenario[];
  onLoadScenario: (scenario: SavedScenario) => void;
  onDeleteScenario: (id: string) => void;
  onComparePair: (a: SavedScenario, b: SavedScenario) => void;
  onGoToCalculator: () => void;
}

export function SavedView({
  scenarios,
  onLoadScenario,
  onDeleteScenario,
  onComparePair,
  onGoToCalculator,
}: SavedViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCompareSelected = () => {
    if (selectedIds.length !== 2) return;
    const first = scenarios.find((s) => s.id === selectedIds[0]);
    const second = scenarios.find((s) => s.id === selectedIds[1]);
    if (first && second) {
      onComparePair(first, second);
    }
  };

  if (scenarios.length === 0) {
    return (
      <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-8 sm:p-12 text-center max-w-xl mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center mx-auto mb-4">
          <Bookmark className="w-6 h-6" />
        </div>
        <h2 className="text-[18px] font-bold text-[#1C1C1E] dark:text-white">
          No Saved Scenarios Yet
        </h2>
        <p className="text-[14px] text-[#636366] dark:text-[#AEAEB2] mt-1.5 max-w-sm mx-auto">
          Save any flat-rate or reducing-balance quote from the Calculator to revisit or compare offers side by side.
        </p>
        <button
          type="button"
          onClick={onGoToCalculator}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
        >
          Open Calculator
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-bold text-[#1C1C1E] dark:text-white">
            Saved Loan Quotes
          </h2>
          <p className="text-[13px] text-[#636366] dark:text-[#8E8E93] mt-0.5">
            {scenarios.length} saved · Select any two quotes to compare side by side
          </p>
        </div>

        <button
          type="button"
          disabled={selectedIds.length !== 2}
          onClick={handleCompareSelected}
          className={`min-h-[42px] px-4 py-2 rounded-[12px] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
            selectedIds.length === 2
              ? 'bg-[#007AFF] hover:bg-[#0066D6] text-white'
              : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#8E8E93] cursor-not-allowed'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4 shrink-0" />
          Compare Selected ({selectedIds.length}/2)
        </button>
      </section>

      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
        {scenarios.map((scenario) => {
          const res = calculateLoan(scenario.input);
          const currency: CurrencyCode = scenario.currency;
          const isSelected = selectedIds.includes(scenario.id);

          return (
            <div
              key={scenario.id}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F2F2F7]/50 dark:hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <button
                  type="button"
                  aria-label={`Select ${scenario.title} for comparison`}
                  aria-pressed={isSelected}
                  onClick={() => toggleSelect(scenario.id)}
                  className={`mt-0.5 min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-[10px] border flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
                    isSelected
                      ? 'bg-[#007AFF] border-[#007AFF] text-white'
                      : 'border-black/[0.12] dark:border-white/[0.16] text-transparent hover:border-[#007AFF]'
                  }`}
                >
                  <span className="text-[12px] font-bold">
                    {isSelected ? selectedIds.indexOf(scenario.id) + 1 : ''}
                  </span>
                </button>

                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-[#1C1C1E] dark:text-white truncate">
                    {scenario.title}
                  </h3>
                  <p className="text-[12px] text-[#636366] dark:text-[#8E8E93] tabular-nums mt-0.5">
                    <span>{formatCurrency(res.principal, currency)}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>
                      {scenario.input.annualRate.toFixed(2)}%{' '}
                      {scenario.input.method === 'flat' ? 'flat' : 'reducing'}
                    </span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{res.months} months</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>APR {res.allInEffectiveApr.toFixed(2)}%</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-[58px] sm:pl-0">
                <div className="text-left sm:text-right">
                  <p className="text-[16px] font-bold font-mono tabular-nums text-[#1C1C1E] dark:text-white">
                    {formatCurrency(res.monthlyEmi, currency, {
                      decimals: res.monthlyEmi < 1000 ? 2 : 0,
                    })}
                    <span className="text-[11px] font-sans font-medium text-[#636366] dark:text-[#8E8E93]">
                      /mo
                    </span>
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#636366] dark:text-[#8E8E93]">
                    Int: {formatCurrency(res.totalInterest, currency)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onLoadScenario(scenario)}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${scenario.title}`}
                    onClick={() => {
                      setSelectedIds((prev) => prev.filter((item) => item !== scenario.id));
                      onDeleteScenario(scenario.id);
                    }}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-[10px] text-[#636366] dark:text-[#8E8E93] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B30]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
