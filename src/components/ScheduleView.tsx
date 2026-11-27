import React, { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { CurrencyCode, LoanCalculationResult } from '../types/loan';
import { formatCurrency } from '../utils/finance';
import { downloadSchedulePdf } from '../utils/pdfExport';
import { SegmentedControl } from './IosControls';

interface ScheduleViewProps {
  currency: CurrencyCode;
  result: LoanCalculationResult;
}

type Granularity = 'monthly' | 'yearly';
type ScheduleBasis = 'contractual' | 'effective';

export function ScheduleView({ currency, result }: ScheduleViewProps) {
  const [granularity, setGranularity] = useState<Granularity>('monthly');
  const [basis, setBasis] = useState<ScheduleBasis>('contractual');

  const activeRows = useMemo(() => {
    if (result.method === 'flat' && basis === 'effective') {
      return result.effectiveReducingSchedule;
    }
    return result.schedule;
  }, [result, basis]);

  const yearlyRows = useMemo(() => {
    const years = [];
    for (let i = 0; i < activeRows.length; i += 12) {
      const slice = activeRows.slice(i, i + 12);
      const emiTotal = slice.reduce((s, r) => s + r.emi, 0);
      const principalPaid = slice.reduce((s, r) => s + r.principalPaid, 0);
      const interestPaid = slice.reduce((s, r) => s + r.interestPaid, 0);
      const last = slice[slice.length - 1];
      years.push({
        year: Math.floor(i / 12) + 1,
        emiTotal,
        principalPaid,
        interestPaid,
        endingBalance: last.remainingBalance,
        cumulativeInterest: last.cumulativeInterest,
      });
    }
    return years;
  }, [activeRows]);

  const handleDownloadCsv = () => {
    const header =
      granularity === 'monthly'
        ? ['Month', 'EMI', 'Principal', 'Interest', 'Remaining Balance', 'Cumulative Interest']
        : ['Year', 'Total EMI', 'Principal Paid', 'Interest Paid', 'Ending Balance', 'Cumulative Interest'];

    const lines = [header.join(',')];

    if (granularity === 'monthly') {
      activeRows.forEach((r) => {
        lines.push(
          [
            r.month,
            r.emi.toFixed(2),
            r.principalPaid.toFixed(2),
            r.interestPaid.toFixed(2),
            r.remainingBalance.toFixed(2),
            r.cumulativeInterest.toFixed(2),
          ].join(',')
        );
      });
    } else {
      yearlyRows.forEach((y) => {
        lines.push(
          [
            y.year,
            y.emiTotal.toFixed(2),
            y.principalPaid.toFixed(2),
            y.interestPaid.toFixed(2),
            y.endingBalance.toFixed(2),
            y.cumulativeInterest.toFixed(2),
          ].join(',')
        );
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flateratecalculator-schedule-${result.method}-${result.months}m.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    downloadSchedulePdf({
      currency,
      result,
      granularity,
      basis,
      monthlyRows: activeRows,
      yearlyRows,
    });
  };

  return (
    <div className="space-y-4">
      <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-bold text-[#1C1C1E] dark:text-white">
              Amortization Schedule
            </h2>
            <p className="text-[13px] text-[#636366] dark:text-[#8E8E93] tabular-nums mt-0.5">
              <span>{formatCurrency(result.principal, currency)}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{result.months} months</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>
                {result.inputRateAnnual.toFixed(2)}% {result.method === 'flat' ? 'flat' : 'reducing'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-44">
              <SegmentedControl
                ariaLabel="Schedule granularity"
                value={granularity}
                onChange={setGranularity}
                options={[
                  { value: 'monthly', label: 'Monthly' },
                  { value: 'yearly', label: 'Yearly' },
                ]}
              />
            </div>

            {result.method === 'flat' && (
              <div className="w-56">
                <SegmentedControl
                  ariaLabel="Amortization basis"
                  value={basis}
                  onChange={setBasis}
                  options={[
                    { value: 'contractual', label: 'Flat Split' },
                    { value: 'effective', label: 'True Reducing' },
                  ]}
                />
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="min-h-[42px] px-4 py-2 rounded-[12px] bg-[#007AFF] hover:bg-[#0066D6] active:scale-[0.98] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <FileText className="w-4 h-4 shrink-0" />
                Download PDF
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="min-h-[42px] px-4 py-2 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] active:scale-[0.98] text-[#1C1C1E] dark:text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
              >
                <Download className="w-4 h-4 shrink-0" />
                CSV
              </button>
            </div>
          </div>
        </div>

        {result.method === 'flat' && (
          <p className="mt-3 text-[12px] text-[#636366] dark:text-[#AEAEB2]">
            {basis === 'contractual'
              ? 'Flat Split divides principal and total interest evenly across every installment.'
              : `True Reducing shows the exact economic amortization at your equivalent ${result.equivalentReducingApr.toFixed(2)}% APR.`}
          </p>
        )}
      </section>

      {/* Schedule Table */}
      <section className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[12px] font-semibold text-[#636366] dark:text-[#8E8E93] bg-[#F2F2F7]/50 dark:bg-white/[0.02]">
                <th className="py-3.5 px-4 whitespace-nowrap">
                  {granularity === 'monthly' ? 'Month' : 'Year'}
                </th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">
                  {granularity === 'monthly' ? 'EMI' : 'Annual EMI'}
                </th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Principal</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Interest</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Balance</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap hidden sm:table-cell">
                  Cum. Interest
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-[13px] font-mono tabular-nums">
              {granularity === 'monthly'
                ? activeRows.map((row) => (
                    <tr
                      key={row.month}
                      className="hover:bg-[#F2F2F7]/60 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3 px-4 font-sans font-semibold text-[#1C1C1E] dark:text-white">
                        {row.month}
                      </td>
                      <td className="py-3 px-4 text-right text-[#1C1C1E] dark:text-[#F5F5F7]">
                        {formatCurrency(row.emi, currency, { decimals: row.emi < 1000 ? 2 : 0 })}
                      </td>
                      <td className="py-3 px-4 text-right text-[#007AFF] dark:text-[#0A84FF]">
                        {formatCurrency(row.principalPaid, currency)}
                      </td>
                      <td className="py-3 px-4 text-right text-[#FF9500]">
                        {formatCurrency(row.interestPaid, currency)}
                      </td>
                      <td className="py-3 px-4 text-right text-[#1C1C1E] dark:text-[#F5F5F7]">
                        {formatCurrency(row.remainingBalance, currency)}
                      </td>
                      <td className="py-3 px-4 text-right text-[#636366] dark:text-[#8E8E93] hidden sm:table-cell">
                        {formatCurrency(row.cumulativeInterest, currency)}
                      </td>
                    </tr>
                  ))
                : yearlyRows.map((row) => (
                    <tr
                      key={row.year}
                      className="hover:bg-[#F2F2F7]/60 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-sans font-semibold text-[#1C1C1E] dark:text-white">
                        Year {row.year}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#1C1C1E] dark:text-[#F5F5F7]">
                        {formatCurrency(row.emiTotal, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#007AFF] dark:text-[#0A84FF]">
                        {formatCurrency(row.principalPaid, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#FF9500]">
                        {formatCurrency(row.interestPaid, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#1C1C1E] dark:text-[#F5F5F7]">
                        {formatCurrency(row.endingBalance, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#636366] dark:text-[#8E8E93] hidden sm:table-cell">
                        {formatCurrency(row.cumulativeInterest, currency)}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
