import React from 'react';
import {
  CurrencyCode,
  GoldOrnamentItem,
  GoldPhotoAttachment,
  GoldPledgeDetails,
} from '../types/loan';
import { formatCurrency } from '../utils/finance';

export type PledgeCopyMode = 'both' | 'branch' | 'customer';

interface PledgeCardSheetProps {
  currency: CurrencyCode;
  details: GoldPledgeDetails;
  ornaments: GoldOrnamentItem[];
  photos: GoldPhotoAttachment[];
  copyMode: PledgeCopyMode;
  includePhotos: boolean;
}

function SinglePledgeCard({
  copyLabel,
  currency,
  details,
  ornaments,
  photos,
  compact,
  includePhotos,
}: {
  copyLabel: 'Branch Copy' | 'Customer Copy';
  currency: CurrencyCode;
  details: GoldPledgeDetails;
  ornaments: GoldOrnamentItem[];
  photos: GoldPhotoAttachment[];
  compact: boolean;
  includePhotos: boolean;
}) {
  const attachedPhotos: { label: string; src: string }[] = [];
  if (includePhotos) {
    ornaments.forEach((o, i) => {
      if (o.photoDataUrl) {
        attachedPhotos.push({
          label: `${i + 1}. ${o.ornamentType || 'Ornament'} (${o.carat})`,
          src: o.photoDataUrl,
        });
      }
    });
    photos.forEach((p) => {
      attachedPhotos.push({ label: p.label || 'Gold Photo', src: p.dataUrl });
    });
  }

  const minRows = compact ? (attachedPhotos.length > 0 ? 3 : 5) : 7;
  const emptyRowCount = Math.max(0, minRows - ornaments.length);

  const repaymentText =
    details.repaymentMethod === 'flat'
      ? 'Monthly Basis on Flat Interest System (Non Reducing).'
      : 'Monthly Basis on Reducing Balance System.';

  const cellPad = compact ? 'px-1.5 py-[2px]' : 'px-2 py-[4px]';
  const textSize = compact ? 'text-[9.5px] leading-[1.22]' : 'text-[11px] leading-[1.3]';
  const ornamentRowHeight = compact ? 'h-[16px]' : 'h-[22px]';

  return (
    <div className="pledge-card-copy bg-white text-black border border-[#1f2937] font-serif select-text">
      {/* Top Brand Header Box */}
      <div className="grid grid-cols-12 border-b border-[#1f2937] items-stretch">
        <div className="col-span-3 border-r border-[#1f2937] p-1.5 flex items-center justify-center bg-white">
          <img
            src="/assets/aistudio/FINA_LOGO_WITH_NAME_8d5d29e7.png"
            alt="Nofino Rural Finance Logo"
            className={`${compact ? 'max-h-[34px]' : 'max-h-[46px]'} w-auto object-contain`}
          />
        </div>
        <div className="col-span-9 px-3 py-1 flex flex-col items-center justify-center text-center">
          <div
            className={`font-sans font-bold tracking-tight text-[#236AB3] ${
              compact ? 'text-[15px] leading-tight' : 'text-[20px] leading-tight'
            }`}
          >
            {details.lenderName.trim() || 'Nofino Rural Finance Private Limited'}
          </div>
          <div
            className={`font-sans font-medium text-[#111827] ${
              compact ? 'text-[9px] mt-0.5' : 'text-[10.5px] mt-0.5'
            }`}
          >
            {details.cinTin.trim() || 'CIN - U64990AS2023PTC025316 | TIN No. - SHLN04275F'}
          </div>
        </div>
      </div>

      {/* Olive Green Sanction Banner */}
      <div
        className={`bg-[#678E47] text-white border-b border-[#1f2937] flex items-center justify-between px-2.5 ${
          compact ? 'py-[2.5px] text-[10px]' : 'py-[4px] text-[11.5px]'
        }`}
      >
        <span className="font-bold tracking-wide uppercase">
          LOAN SANCTION LETTER CUM PLEDGE CARD
        </span>
        <span className="font-semibold">({copyLabel} )</span>
      </div>

      {/* Loan Sanction Details Grid */}
      <table className={`w-full border-collapse table-fixed ${textSize}`}>
        <colgroup>
          <col className="w-[21%]" />
          <col className="w-[27%]" />
          <col className="w-[21%]" />
          <col className="w-[31%]" />
        </colgroup>
        <tbody>
          <tr className="border-b border-[#1f2937]">
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>Branch</td>
            <td className={`${cellPad} border-r border-[#1f2937] text-center font-medium`}>
              {details.branch || '—'}
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>
              Application Date & Time
            </td>
            <td className={`${cellPad} text-center font-semibold font-sans tabular-nums`}>
              {details.applicationDate || '—'}
            </td>
          </tr>

          <tr className="border-b border-[#1f2937]">
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>
              Name of the Borrowers
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-semibold`}>
              {details.borrowerName || '—'}
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>
              Loan Account Number
            </td>
            <td
              className={`${cellPad} text-center font-sans font-bold text-[#2563EB] tabular-nums`}
            >
              {details.accountNumber || '—'}
            </td>
          </tr>

          <tr className="border-b border-[#1f2937]">
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>
              Nature of Facility
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-semibold`}>
              {details.facilityNature || 'Gold Loan'}
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>Loan Purpose</td>
            <td className={`${cellPad} font-medium`}>{details.loanPurpose || 'Personal'}</td>
          </tr>

          <tr className="border-b border-[#1f2937]">
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>Loan Amount</td>
            <td
              className={`${cellPad} border-r border-[#1f2937] font-sans font-bold text-[#DC2626] tabular-nums`}
            >
              {formatCurrency(details.loanAmount, currency, { decimals: 2 })}
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>
              Loan Tenure (Month)
            </td>
            <td className="p-0">
              <div className="grid grid-cols-12 h-full items-stretch text-center">
                <div className={`col-span-3 ${cellPad} border-r border-[#1f2937] font-bold font-sans tabular-nums flex items-center justify-center`}>
                  {details.tenureMonths}
                </div>
                <div className={`col-span-5 ${cellPad} border-r border-[#1f2937] font-bold flex items-center justify-center`}>
                  Interest Rate
                </div>
                <div className={`col-span-4 ${cellPad} font-bold font-sans tabular-nums flex items-center justify-center`}>
                  {details.interestRate}%
                </div>
              </div>
            </td>
          </tr>

          <tr className="border-b border-[#1f2937]">
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>Processing Fees</td>
            <td
              className={`${cellPad} border-r border-[#1f2937] font-sans font-bold text-[#2563EB] tabular-nums`}
            >
              {formatCurrency(details.processingFee, currency, { decimals: 2 })}
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>
              Foreclosure Charges
            </td>
            <td className={`${cellPad} font-medium`}>
              {details.foreclosureTerms || '—'}
            </td>
          </tr>

          <tr className="border-b border-[#1f2937]">
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>Penal charges</td>
            <td className={`${cellPad} border-r border-[#1f2937] font-medium`}>
              {details.penalCharges || '—'}
            </td>
            <td className={`${cellPad} border-r border-[#1f2937] font-bold`}>Repayment</td>
            <td className={`${cellPad} font-medium`}>{repaymentText}</td>
          </tr>
        </tbody>
      </table>

      {/* Declaration Paragraph */}
      <div
        className={`px-3 text-center border-b border-[#1f2937] ${
          compact ? 'py-1 text-[8.5px] leading-[1.2]' : 'py-1.5 text-[10px] leading-[1.3]'
        }`}
      >
        Please take delivery of the mentioned gold ornaments/jewels and hold the same as security for
        the loan/secured overdraft granted to me/us. I/We certify that the gold ornaments/jewels are
        my/our sole property free from all encumbrances.{' '}
        <span className="font-bold">Ornament Details & Appraiser Certificate</span>
      </div>

      {/* Ornament Details & Appraiser Table */}
      <table className={`w-full border-collapse table-fixed ${textSize}`}>
        <colgroup>
          <col className="w-[24%]" />
          <col className="w-[10%]" />
          <col className="w-[13%]" />
          <col className="w-[12%]" />
          <col className="w-[12%]" />
          <col className="w-[10%]" />
          <col className="w-[19%]" />
        </colgroup>
        <thead>
          <tr className="bg-[#E2ECE0] border-b border-[#1f2937] text-center font-bold">
            <th className={`${cellPad} border-r border-[#1f2937]`}>Ornament Type</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>No. of Pieces</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Gross Weight (In Gms)</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Deductions (In Gms)</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Net Weight (gm)</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Carat age</th>
            <th className={cellPad}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {ornaments.map((item) => {
            const netWt = Math.max(0, item.grossWeight - item.deductions);
            const isRowBlank =
              item.ornamentType.trim() === '' &&
              item.pieces === 0 &&
              item.grossWeight === 0 &&
              item.deductions === 0 &&
              item.remarks.trim() === '';
            return (
              <tr key={item.id} className={`border-b border-[#1f2937] ${ornamentRowHeight}`}>
                <td className={`${cellPad} border-r border-[#1f2937] text-center font-medium`}>
                  {isRowBlank ? '\u00A0' : item.ornamentType || '—'}
                </td>
                <td className={`${cellPad} border-r border-[#1f2937] text-center font-sans tabular-nums`}>
                  {isRowBlank ? '\u00A0' : item.pieces}
                </td>
                <td className={`${cellPad} border-r border-[#1f2937] text-center font-sans tabular-nums`}>
                  {isRowBlank ? '\u00A0' : item.grossWeight.toFixed(1)}
                </td>
                <td className={`${cellPad} border-r border-[#1f2937] text-center font-sans tabular-nums`}>
                  {isRowBlank ? '\u00A0' : item.deductions.toFixed(1)}
                </td>
                <td className={`${cellPad} border-r border-[#1f2937] text-center font-sans font-semibold tabular-nums`}>
                  {isRowBlank ? '\u00A0' : netWt.toFixed(1)}
                </td>
                <td className={`${cellPad} border-r border-[#1f2937] text-center font-sans`}>
                  {isRowBlank ? '\u00A0' : item.carat}
                </td>
                <td className={`${cellPad} text-center truncate`}>
                  {isRowBlank ? '\u00A0' : item.remarks || ''}
                </td>
              </tr>
            );
          })}

          {Array.from({ length: emptyRowCount }).map((_, idx) => (
            <tr key={`empty-${idx}`} className={`border-b border-[#1f2937] ${ornamentRowHeight}`}>
              <td className="border-r border-[#1f2937]">&nbsp;</td>
              <td className="border-r border-[#1f2937]">&nbsp;</td>
              <td className="border-r border-[#1f2937]">&nbsp;</td>
              <td className="border-r border-[#1f2937]">&nbsp;</td>
              <td className="border-r border-[#1f2937]">&nbsp;</td>
              <td className="border-r border-[#1f2937]">&nbsp;</td>
              <td>&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Framed Gold Ornament Photo Box inside the Card (Image only, no name) */}
      {attachedPhotos.length > 0 && (
        <div className={`border-b border-[#1f2937] bg-[#F9FAFB] ${compact ? 'px-2 py-1' : 'px-2.5 py-2'}`}>
          <div className="flex items-center justify-between mb-1">
            <span className={`font-sans font-bold uppercase tracking-wide text-[#1f2937] ${compact ? 'text-[7.5px]' : 'text-[9px]'}`}>
              Gold Ornament Photo Box ({attachedPhotos.length})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {attachedPhotos.slice(0, 4).map((p, idx) => (
              <div
                key={idx}
                className="border border-[#4B5563] rounded-[3px] p-0.5 bg-white shrink-0"
              >
                <img
                  src={p.src}
                  alt={p.label}
                  className={`${compact ? 'h-10 w-14' : 'h-16 w-24'} object-cover rounded-[2px]`}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Certification Disclaimer */}
      <div
        className={`px-2.5 border-b border-[#1f2937] ${
          compact ? 'py-1 text-[8px] leading-[1.2]' : 'py-1.5 text-[9.5px] leading-[1.3]'
        }`}
      >
        This is to certify that all the relevant regulations, terms and conditions and the risks
        involved in operation of the saving Bank/term deposit/loan account has been explained to
        borrower and he/she has agreed to opening an Account with Bank after having fully
        understood the same.
      </div>

      {/* Signature Row */}
      <div className={`grid grid-cols-2 ${compact ? 'h-[36px]' : 'h-[52px]'}`}>
        <div className="border-r border-[#1f2937] px-3 pb-1 flex flex-col justify-end items-center">
          <span className={`font-sans text-[#4B5563] ${compact ? 'text-[8.5px]' : 'text-[10px]'}`}>
            Official Signature (Authorized Signatory)
          </span>
        </div>
        <div className="px-3 pb-1 flex flex-col justify-end items-center">
          <span className={`font-sans text-[#4B5563] ${compact ? 'text-[8.5px]' : 'text-[10px]'}`}>
            Signature of Applicant
          </span>
        </div>
      </div>
    </div>
  );
}

export function PledgeCardSheet({
  currency,
  details,
  ornaments,
  photos,
  copyMode,
  includePhotos,
}: PledgeCardSheetProps) {
  const isBoth = copyMode === 'both';

  return (
    <div className="overflow-x-auto print:overflow-visible pb-2 print:pb-0">
      <div className="a4-print-root bg-white text-black mx-auto w-full min-w-[640px] sm:min-w-0 max-w-[210mm] p-3 sm:p-5 print:p-0 rounded-xl print:rounded-none border border-[#1f2937]/20 print:border-none shadow-md print:shadow-none">
      {(copyMode === 'both' || copyMode === 'branch') && (
        <SinglePledgeCard
          copyLabel="Branch Copy"
          currency={currency}
          details={details}
          ornaments={ornaments}
          photos={photos}
          compact={isBoth}
          includePhotos={includePhotos}
        />
      )}

      {isBoth && (
        <div className="my-2.5 flex items-center gap-2 text-[9px] font-sans text-[#6B7280] select-none">
          <div className="flex-1 border-t border-dashed border-[#9CA3AF]" />
          <span className="uppercase tracking-wider">Cut Here · Branch Copy / Customer Copy</span>
          <div className="flex-1 border-t border-dashed border-[#9CA3AF]" />
        </div>
      )}

      {(copyMode === 'both' || copyMode === 'customer') && (
        <SinglePledgeCard
          copyLabel="Customer Copy"
          currency={currency}
          details={details}
          ornaments={ornaments}
          photos={photos}
          compact={isBoth}
          includePhotos={includePhotos}
        />
      )}
      </div>
    </div>
  );
}
