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
  const minRows = compact ? 5 : 8;
  const emptyRowCount = Math.max(0, minRows - ornaments.length);
  const totalBodyRows = ornaments.length + emptyRowCount;

  const mergedImages: string[] = [];
  if (includePhotos) {
    ornaments.forEach((item) => {
      if (item.photoDataUrl) mergedImages.push(item.photoDataUrl);
    });
    photos.forEach((p) => {
      if (p.dataUrl) mergedImages.push(p.dataUrl);
    });
  }

  const repaymentText =
    details.repaymentMethod === 'flat'
      ? 'Monthly Basis on Flat Interest System (Non Reducing).'
      : 'Monthly Basis on Reducing Balance System.';

  const cellPad = compact ? 'px-2 py-[3px]' : 'px-3 py-[8px]';
  const textSize = compact ? 'text-[9.5px] leading-[1.24]' : 'text-[12px] leading-[1.4]';
  const ornamentRowHeight = compact ? 'h-[19px]' : 'h-[34px]';

  return (
    <div className="pledge-card-copy bg-white text-black border border-[#1f2937] font-serif select-text flex-1 flex flex-col">
      {/* Top Brand Header Box */}
      <div className="grid grid-cols-12 border-b border-[#1f2937] items-stretch shrink-0">
        <div className="col-span-3 border-r border-[#1f2937] p-1.5 flex items-center justify-center bg-white">
          <img
            src="/assets/aistudio/FINA_LOGO_WITH_NAME_8d5d29e7.png"
            alt="Nofino Rural Finance Logo"
            className={`${compact ? 'max-h-[38px]' : 'max-h-[68px]'} w-auto object-contain`}
          />
        </div>
        <div className="col-span-9 px-3 py-1.5 flex flex-col items-center justify-center text-center">
          <div
            className={`font-sans font-bold tracking-tight text-[#236AB3] ${
              compact ? 'text-[15.5px] leading-tight' : 'text-[23px] leading-tight'
            }`}
          >
            {details.lenderName.trim() || 'Nofino Rural Finance Private Limited'}
          </div>
          <div
            className={`font-sans font-medium text-[#111827] ${
              compact ? 'text-[9px] mt-0.5' : 'text-[12px] mt-1'
            }`}
          >
            {details.cinTin.trim() || 'CIN - U64990AS2023PTC025316 | TIN No. - SHLN04275F'}
          </div>
        </div>
      </div>

      {/* Olive Green Sanction Banner */}
      <div
        className={`bg-[#678E47] text-white border-b border-[#1f2937] flex items-center justify-between px-2.5 shrink-0 ${
          compact ? 'py-[3px] text-[10px]' : 'py-[7px] text-[13px]'
        }`}
      >
        <span className="font-bold tracking-wide uppercase">
          LOAN SANCTION LETTER CUM PLEDGE CARD
        </span>
        <span className="font-semibold">({copyLabel} )</span>
      </div>

      {/* Loan Sanction Details Grid */}
      <table className={`w-full border-collapse table-fixed shrink-0 ${textSize}`}>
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
        className={`px-3 text-center border-b border-[#1f2937] shrink-0 ${
          compact ? 'py-1.5 text-[8.8px] leading-[1.24]' : 'py-2.5 text-[11px] leading-[1.4]'
        }`}
      >
        Please take delivery of the mentioned gold ornaments/jewels and hold the same as security for
        the loan/secured overdraft granted to me/us. I/We certify that the gold ornaments/jewels are
        my/our sole property free from all encumbrances.{' '}
        <span className="font-bold">Ornament Details & Appraiser Certificate</span>
      </div>

      {/* Ornament Details & Appraiser Table */}
      <table className={`w-full border-collapse table-fixed shrink-0 ${textSize}`}>
        <colgroup>
          <col className="w-[22%]" />
          <col className="w-[9%]" />
          <col className="w-[13%]" />
          <col className="w-[12%]" />
          <col className="w-[12%]" />
          <col className="w-[10%]" />
          <col className="w-[22%]" />
        </colgroup>
        <thead>
          <tr className="bg-[#E2ECE0] border-b border-[#1f2937] text-center font-bold">
            <th className={`${cellPad} border-r border-[#1f2937]`}>Ornament Type</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>No. of Pieces</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Gross Weight (In Gms)</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Deductions (In Gms)</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Net Weight (gm)</th>
            <th className={`${cellPad} border-r border-[#1f2937]`}>Carat age</th>
            <th className={cellPad}>Ornament Image</th>
          </tr>
        </thead>
        <tbody>
          {ornaments.map((item, idx) => {
            const netWt = Math.max(0, item.grossWeight - item.deductions);
            const isRowBlank =
              item.ornamentType.trim() === '' &&
              item.pieces === 0 &&
              item.grossWeight === 0 &&
              item.deductions === 0;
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
                {idx === 0 && (
                  <td
                    rowSpan={totalBodyRows}
                    className="p-1 border-b border-[#1f2937] text-center align-middle bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-center gap-1 min-h-[1.12in]">
                      {mergedImages.length === 1 && (
                        <img
                          src={mergedImages[0]}
                          alt="Gold Ornament"
                          style={{ width: '1.4in', height: '1.1in' }}
                          className="object-cover rounded-[2px] border border-[#4B5563]/70 bg-white block"
                        />
                      )}
                      {mergedImages.length > 1 &&
                        mergedImages.slice(0, 4).map((src, imgIdx) => (
                          <img
                            key={imgIdx}
                            src={src}
                            alt={`Gold Ornament ${imgIdx + 1}`}
                            style={{ width: '0.7in', height: '0.55in' }}
                            className="object-cover rounded-[2px] border border-[#4B5563]/70 bg-white block"
                          />
                        ))}
                    </div>
                  </td>
                )}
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
            </tr>
          ))}
        </tbody>
      </table>

      {/* Certification Disclaimer */}
      <div
        className={`px-2.5 border-b border-[#1f2937] shrink-0 ${
          compact ? 'py-1.5 text-[8.3px] leading-[1.24]' : 'py-2.5 text-[10.5px] leading-[1.4]'
        }`}
      >
        This is to certify that all the relevant regulations, terms and conditions and the risks
        involved in operation of the saving Bank/term deposit/loan account has been explained to
        borrower and he/she has agreed to opening an Account with Bank after having fully
        understood the same.
      </div>

      {/* Signature Row (Stretches cleanly to fill remaining A4 height) */}
      <div className={`grid grid-cols-2 flex-1 ${compact ? 'min-h-[38px]' : 'min-h-[84px]'}`}>
        <div className="border-r border-[#1f2937] px-3 pb-2 flex flex-col justify-end items-center">
          <span className={`font-sans text-[#4B5563] ${compact ? 'text-[9px]' : 'text-[11px]'}`}>
            Official Signature (Authorized Signatory)
          </span>
        </div>
        <div className="px-3 pb-2 flex flex-col justify-end items-center">
          <span className={`font-sans text-[#4B5563] ${compact ? 'text-[9px]' : 'text-[11px]'}`}>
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
      <div className="a4-print-root bg-white text-black mx-auto w-full min-w-[660px] sm:min-w-0 max-w-[210mm] min-h-[297mm] p-[5mm] sm:p-[6mm] print:p-0 rounded-xl print:rounded-none border border-[#1f2937]/20 print:border-none shadow-md print:shadow-none flex flex-col justify-between">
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
        <div className="my-[3mm] flex items-center gap-2 text-[9px] font-sans text-[#6B7280] select-none shrink-0">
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
