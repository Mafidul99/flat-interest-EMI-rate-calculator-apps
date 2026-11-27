import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CurrencyCode, LoanCalculationResult } from '../types/loan';
import { formatCurrency } from '../utils/finance';

interface SaveScenarioModalProps {
  open: boolean;
  currency: CurrencyCode;
  result: LoanCalculationResult;
  onClose: () => void;
  onSave: (title: string) => void;
}

export function SaveScenarioModal({
  open,
  currency,
  result,
  onClose,
  onSave,
}: SaveScenarioModalProps) {
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (open) {
      const defaultName = `${
        result.method === 'flat' ? 'Flat' : 'Reducing'
      } ${result.inputRateAnnual.toFixed(1)}% · ${result.months}m`;
      setTitle(defaultName);
    }
  }, [open, result.method, result.inputRateAnnual, result.months]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-scenario-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#1C1C1E] rounded-t-3xl sm:rounded-2xl border border-black/[0.08] dark:border-white/[0.1] p-5 sm:p-6 pb-safe shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-[#C7C7CC] dark:bg-[#48484A] mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <h2 id="save-scenario-title" className="text-[18px] font-bold text-[#1C1C1E] dark:text-white">
            Save Loan Scenario
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] -mr-2 rounded-full flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[13px] text-[#636366] dark:text-[#8E8E93] tabular-nums mt-1">
          {formatCurrency(result.monthlyEmi, currency)}/mo · {formatCurrency(result.principal, currency)} · {result.months} months
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="scenario-name-input"
              className="block text-[13px] font-semibold text-[#1C1C1E] dark:text-[#F5F5F7] mb-1.5"
            >
              Quote Label
            </label>
            <input
              id="scenario-name-input"
              type="text"
              autoFocus
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Dealer Auto Loan 6.5% Flat"
              className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[15px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[14px] font-semibold text-[#1C1C1E] dark:text-white hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 text-[14px] font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
            >
              Save Quote
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
