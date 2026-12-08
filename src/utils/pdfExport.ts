import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AmortizationRow,
  CurrencyCode,
  GoldOrnamentItem,
  GoldPhotoAttachment,
  GoldPledgeDetails,
  LoanCalculationResult,
  YearlyAmortizationRow,
} from '../types/loan';
import { calculateLoan, formatNumber } from './finance';
import { GoldPortfolioSummary } from './gold';
import { saveOrSharePdf } from './nativeMobile';

function formatPdfMoney(amount: number, currency: CurrencyCode, decimals = 0): string {
  const formatted = formatNumber(amount, currency, decimals);
  switch (currency) {
    case 'USD':
      return `$${formatted}`;
    case 'EUR':
      return `€${formatted}`;
    case 'GBP':
      return `£${formatted}`;
    case 'SGD':
      return `S$${formatted}`;
    case 'CAD':
      return `C$${formatted}`;
    case 'AUD':
      return `A$${formatted}`;
    case 'INR':
      return `INR ${formatted}`;
    case 'AED':
      return `AED ${formatted}`;
    default:
      return `${currency} ${formatted}`;
  }
}

export interface SchedulePdfParams {
  currency: CurrencyCode;
  result: LoanCalculationResult;
  granularity: 'monthly' | 'yearly';
  basis: 'contractual' | 'effective';
  monthlyRows: AmortizationRow[];
  yearlyRows: YearlyAmortizationRow[];
}

export function downloadSchedulePdf({
  currency,
  result,
  granularity,
  basis,
  monthlyRows,
  yearlyRows,
}: SchedulePdfParams): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(28, 28, 30);
  doc.text('FlateRateCalculator', marginX, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(99, 99, 102);
  const basisText =
    result.method === 'flat'
      ? basis === 'effective'
        ? 'True Reducing Equivalence'
        : 'Flat Split'
      : 'Reducing Balance';
  doc.text(
    `Installment & Interest Schedule (${granularity === 'monthly' ? 'Monthly' : 'Yearly'} · ${basisText})`,
    marginX,
    60
  );

  doc.setFontSize(9);
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })}`,
    pageWidth - marginX,
    44,
    { align: 'right' }
  );

  // Subtle divider
  doc.setDrawColor(229, 229, 234);
  doc.setLineWidth(0.75);
  doc.line(marginX, 72, pageWidth - marginX, 72);

  // Summary box
  const summaryTop = 84;
  const boxHeight = result.processingFeeAmount > 0 ? 86 : 68;
  doc.setFillColor(242, 242, 247);
  doc.roundedRect(marginX, summaryTop, contentWidth, boxHeight, 8, 8, 'F');

  const col1 = marginX + 14;
  const col2 = marginX + contentWidth / 3 + 8;
  const col3 = marginX + (contentWidth * 2) / 3 + 4;

  const drawMetric = (x: number, y: number, label: string, val: string, accent = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(99, 99, 102);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    if (accent) {
      doc.setTextColor(0, 122, 255);
    } else {
      doc.setTextColor(28, 28, 30);
    }
    doc.text(val, x, y + 13);
  };

  drawMetric(col1, summaryTop + 20, 'Loan Principal', formatPdfMoney(result.principal, currency));
  drawMetric(
    col2,
    summaryTop + 20,
    'Monthly EMI',
    formatPdfMoney(result.monthlyEmi, currency, result.monthlyEmi < 1000 ? 2 : 0),
    true
  );
  drawMetric(
    col3,
    summaryTop + 20,
    result.method === 'flat' ? 'Input Flat Rate / Tenure' : 'Reducing Rate / Tenure',
    `${result.inputRateAnnual.toFixed(2)}% · ${result.months} mo`
  );

  drawMetric(col1, summaryTop + 48, 'Total Interest', formatPdfMoney(result.totalInterest, currency));
  drawMetric(col2, summaryTop + 48, 'Total Payable', formatPdfMoney(result.totalPayable, currency));
  drawMetric(
    col3,
    summaryTop + 48,
    result.method === 'flat' ? 'Effective Reducing APR' : 'Equivalent Flat Rate',
    result.method === 'flat'
      ? `${result.equivalentReducingApr.toFixed(2)}% p.a.`
      : `${result.equivalentFlatRate.toFixed(2)}% p.a.`,
    true
  );

  if (result.processingFeeAmount > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(99, 99, 102);
    doc.text(
      `Processing Fee: ${formatPdfMoney(result.processingFeeAmount, currency)} · Net Disbursed: ${formatPdfMoney(result.netDisbursed, currency)} · All-in APR: ${result.allInEffectiveApr.toFixed(2)}%`,
      col1,
      summaryTop + 76
    );
  }

  // Table Headers & Rows
  const head =
    granularity === 'monthly'
      ? [['Month', 'EMI', 'Principal', 'Interest', 'Balance', 'Cum. Interest']]
      : [['Year', 'Annual EMI', 'Principal', 'Interest', 'Ending Balance', 'Cum. Interest']];

  const body =
    granularity === 'monthly'
      ? monthlyRows.map((row) => [
          String(row.month),
          formatPdfMoney(row.emi, currency, row.emi < 1000 ? 2 : 0),
          formatPdfMoney(row.principalPaid, currency),
          formatPdfMoney(row.interestPaid, currency),
          formatPdfMoney(row.remainingBalance, currency),
          formatPdfMoney(row.cumulativeInterest, currency),
        ])
      : yearlyRows.map((row) => [
          `Year ${row.year}`,
          formatPdfMoney(row.emiTotal, currency),
          formatPdfMoney(row.principalPaid, currency),
          formatPdfMoney(row.interestPaid, currency),
          formatPdfMoney(row.endingBalance, currency),
          formatPdfMoney(row.cumulativeInterest, currency),
        ]);

  autoTable(doc, {
    startY: summaryTop + boxHeight + 16,
    margin: { left: marginX, right: marginX, bottom: 38 },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: { top: 5, right: 6, bottom: 5, left: 6 },
      textColor: [28, 28, 30],
      lineColor: [229, 229, 234],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [0, 122, 255],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'right',
    },
    alternateRowStyles: {
      fillColor: [248, 248, 250],
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'right' },
      2: { halign: 'right', textColor: [0, 102, 214] },
      3: { halign: 'right', textColor: [204, 112, 0] },
      4: { halign: 'right' },
      5: { halign: 'right', textColor: [99, 99, 102] },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) {
        data.cell.styles.halign = 'left';
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(142, 142, 147);
      doc.text(
        `FlateRateCalculator · Page ${data.pageNumber} of ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 18,
        { align: 'center' }
      );
    },
  });

  void saveOrSharePdf(`flateratecalculator-schedule-${result.method}-${result.months}m.pdf`, doc);
}

export interface GoldPledgePdfParams {
  currency: CurrencyCode;
  details: GoldPledgeDetails;
  ornaments: GoldOrnamentItem[];
  photos: GoldPhotoAttachment[];
  summary: GoldPortfolioSummary;
  copyMode?: 'both' | 'branch' | 'customer';
  includePhotos?: boolean;
  autoPrint?: boolean;
}

async function loadLogoDataUrl(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadGoldPledgePdf({
  currency,
  details,
  ornaments,
  photos,
  copyMode = 'both',
  includePhotos = true,
  autoPrint = false,
}: GoldPledgePdfParams): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  if (autoPrint) {
    doc.autoPrint();
  }

  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28 pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89 pt
  const marginX = 24;
  const contentWidth = pageWidth - marginX * 2;
  const logoDataUrl = await loadLogoDataUrl('/assets/aistudio/FINA_LOGO_WITH_NAME_8d5d29e7.png');

  const attachedPhotos: { label: string; dataUrl: string }[] = [];
  if (includePhotos) {
    ornaments.forEach((o, idx) => {
      if (o.photoDataUrl) {
        attachedPhotos.push({
          label: `${idx + 1}. ${o.ornamentType || 'Ornament'} (${o.carat} · ${Math.max(0, o.grossWeight - o.deductions).toFixed(1)}g)`,
          dataUrl: o.photoDataUrl,
        });
      }
    });
    photos.forEach((p) => {
      attachedPhotos.push({ label: p.label || 'Gold Photo', dataUrl: p.dataUrl });
    });
  }

  const isBoth = copyMode === 'both';

  const drawCopyCard = (
    startY: number,
    copyLabel: 'Branch Copy' | 'Customer Copy',
    targetEndY?: number
  ): number => {
    const compact = isBoth;
    const headerH = compact ? 42 : 64;
    const bannerH = compact ? 16 : 22;
    const logoBoxW = compact ? 126 : 140;

    // Outer top header box
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.75);
    doc.rect(marginX, startY, contentWidth, headerH);
    doc.line(marginX + logoBoxW, startY, marginX + logoBoxW, startY + headerH);

    if (logoDataUrl) {
      try {
        const imgPad = 4;
        doc.addImage(
          logoDataUrl,
          'PNG',
          marginX + imgPad,
          startY + imgPad,
          logoBoxW - imgPad * 2,
          headerH - imgPad * 2,
          undefined,
          'FAST'
        );
      } catch {
        // Fallback if logo decode fails
      }
    }

    // Company Title & CIN/TIN
    const rightCenterX = marginX + logoBoxW + (contentWidth - logoBoxW) / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 12.5 : 16);
    doc.setTextColor(35, 106, 179);
    doc.text(
      details.lenderName.trim() || 'Nofino Rural Finance Private Limited',
      rightCenterX,
      startY + (compact ? 18 : 25),
      { align: 'center' }
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 7.4 : 9);
    doc.setTextColor(17, 24, 39);
    doc.text(
      details.cinTin.trim() || 'CIN - U64990AS2023PTC025316 | TIN No. - SHLN04275F',
      rightCenterX,
      startY + (compact ? 33 : 43),
      { align: 'center' }
    );

    // Olive green sanction banner
    const bannerY = startY + headerH;
    doc.setFillColor(103, 142, 71);
    doc.rect(marginX, bannerY, contentWidth, bannerH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 8 : 9.5);
    doc.setTextColor(255, 255, 255);
    doc.text('LOAN SANCTION LETTER CUM PLEDGE CARD', marginX + 6, bannerY + (compact ? 11 : 13.5));
    doc.text(`(${copyLabel} )`, pageWidth - marginX - 6, bannerY + (compact ? 11 : 13.5), {
      align: 'right',
    });

    const repaymentText =
      details.repaymentMethod === 'flat'
        ? 'Monthly Basis on Flat Interest System (Non Reducing).'
        : 'Monthly Basis on Reducing Balance System.';

    // Loan Terms Table
    const cellFont = compact ? 7.2 : 9.4;
    const cellPad = compact
      ? { top: 2.3, right: 4, bottom: 2.3, left: 4 }
      : { top: 6.5, right: 6, bottom: 6.5, left: 6 };

    autoTable(doc, {
      startY: bannerY + bannerH,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: cellFont,
        cellPadding: cellPad,
        lineColor: [31, 41, 55],
        lineWidth: 0.65,
        textColor: [17, 24, 39],
      },
      body: [
        [
          { content: 'Branch', styles: { fontStyle: 'bold' } },
          { content: details.branch || '—', styles: { halign: 'center' } },
          { content: 'Application Date & Time', styles: { fontStyle: 'bold' } },
          { content: details.applicationDate || '—', styles: { halign: 'center', fontStyle: 'bold' } },
        ],
        [
          { content: 'Name of the Borrowers', styles: { fontStyle: 'bold' } },
          { content: details.borrowerName || '—', styles: { fontStyle: 'bold' } },
          { content: 'Loan Account Number', styles: { fontStyle: 'bold' } },
          {
            content: details.accountNumber || '—',
            styles: { halign: 'center', fontStyle: 'bold', textColor: [37, 99, 235] },
          },
        ],
        [
          { content: 'Nature of Facility', styles: { fontStyle: 'bold' } },
          { content: details.facilityNature || 'Gold Loan', styles: { fontStyle: 'bold' } },
          { content: 'Loan Purpose', styles: { fontStyle: 'bold' } },
          details.loanPurpose || 'Personal',
        ],
        [
          { content: 'Loan Amount', styles: { fontStyle: 'bold' } },
          {
            content: formatPdfMoney(details.loanAmount, currency, 2),
            styles: { fontStyle: 'bold', textColor: [220, 38, 38] },
          },
          { content: 'Loan Tenure (Month)', styles: { fontStyle: 'bold' } },
          {
            content: `${details.tenureMonths}   |   Interest Rate: ${details.interestRate}%`,
            styles: { halign: 'center', fontStyle: 'bold' },
          },
        ],
        [
          { content: 'Processing Fees', styles: { fontStyle: 'bold' } },
          {
            content: formatPdfMoney(details.processingFee, currency, 2),
            styles: { fontStyle: 'bold', textColor: [37, 99, 235] },
          },
          { content: 'Foreclosure Charges', styles: { fontStyle: 'bold' } },
          details.foreclosureTerms || '—',
        ],
        [
          { content: 'Penal charges', styles: { fontStyle: 'bold' } },
          details.penalCharges || '—',
          { content: 'Repayment', styles: { fontStyle: 'bold' } },
          repaymentText,
        ],
      ],
      columnStyles: {
        0: { cellWidth: contentWidth * 0.21 },
        1: { cellWidth: contentWidth * 0.27 },
        2: { cellWidth: contentWidth * 0.21 },
        3: { cellWidth: contentWidth * 0.31 },
      },
    });

    const afterTermsY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 140;

    // Declaration box
    const declH = compact ? 20 : 34;
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.65);
    doc.rect(marginX, afterTermsY, contentWidth, declH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 6.3 : 8.5);
    doc.setTextColor(17, 24, 39);
    const declText =
      'Please take delivery of the mentioned gold ornaments/jewels and hold the same as security for the loan/secured overdraft granted to me/us. I/We certify that the gold ornaments/jewels are my/our sole property free from all encumbrances. Ornament Details & Appraiser Certificate';
    const declLines = doc.splitTextToSize(declText, contentWidth - 12);
    doc.text(declLines, pageWidth / 2, afterTermsY + (compact ? 8 : 13), { align: 'center' });

    // Ornament Table (padded to keep uniform card height, with merged Ornament Image column)
    const minRows = compact ? 5 : 8;
    const totalRows = Math.max(ornaments.length, minRows);
    const mergedImages: string[] = [];
    if (includePhotos) {
      ornaments.forEach((o) => {
        if (o.photoDataUrl) mergedImages.push(o.photoDataUrl);
      });
      photos.forEach((p) => {
        if (p.dataUrl) mergedImages.push(p.dataUrl);
      });
    }

    type PdfTableCell =
      | string
      | {
          content: string;
          rowSpan?: number;
          styles?: { valign?: 'middle' | 'top' | 'bottom'; halign?: 'center' | 'left' | 'right' };
        };

    const ornamentRows: PdfTableCell[][] = [];
    for (let i = 0; i < totalRows; i += 1) {
      const o = ornaments[i];
      const isRowBlank =
        !o ||
        (o.ornamentType.trim() === '' &&
          o.pieces === 0 &&
          o.grossWeight === 0 &&
          o.deductions === 0);

      const firstSix: PdfTableCell[] = isRowBlank
        ? [' ', ' ', ' ', ' ', ' ', ' ']
        : [
            o.ornamentType || '—',
            String(o.pieces),
            o.grossWeight.toFixed(1),
            o.deductions.toFixed(1),
            Math.max(0, o.grossWeight - o.deductions).toFixed(1),
            o.carat,
          ];

      if (i === 0) {
        firstSix.push({
          content: ' ',
          rowSpan: totalRows,
          styles: { valign: 'middle', halign: 'center' },
        });
      } else {
        firstSix.push(' ');
      }
      ornamentRows.push(firstSix);
    }

    const minMergedHeightPt = mergedImages.length > 0 ? 86 : 0; // ~1.19in so 1.1in (79.2pt) image fits comfortably
    const perRowMinHeight = minMergedHeightPt > 0 ? Math.ceil(minMergedHeightPt / totalRows) : 0;

    autoTable(doc, {
      startY: afterTermsY + declH,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      head: [
        [
          'Ornament Type',
          'No. of Pieces',
          'Gross Weight (In Gms)',
          'Deductions (In Gms)',
          'Net Weight (gm)',
          'Carat age',
          'Ornament Image',
        ],
      ],
      body: ornamentRows,
      styles: {
        font: 'helvetica',
        fontSize: compact ? 6.6 : 8.8,
        cellPadding: compact
          ? { top: 1.6, right: 3, bottom: 1.6, left: 3 }
          : { top: 6, right: 4.5, bottom: 6, left: 4.5 },
        lineColor: [31, 41, 55],
        lineWidth: 0.65,
        textColor: [17, 24, 39],
        halign: 'center',
        valign: 'middle',
      },
      headStyles: {
        fillColor: [226, 236, 224],
        textColor: [17, 24, 39],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.22 },
        1: { cellWidth: contentWidth * 0.09 },
        2: { cellWidth: contentWidth * 0.13 },
        3: { cellWidth: contentWidth * 0.12 },
        4: { cellWidth: contentWidth * 0.12, fontStyle: 'bold' },
        5: { cellWidth: contentWidth * 0.1 },
        6: { cellWidth: contentWidth * 0.22 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && perRowMinHeight > 0) {
          data.cell.styles.minCellHeight = Math.max(
            data.cell.styles.minCellHeight || 0,
            perRowMinHeight
          );
        }
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.row.index === 0 && data.column.index === 6) {
          if (mergedImages.length === 0) return;
          if (mergedImages.length === 1) {
            try {
              const targetW = Math.min(data.cell.width - 4, 100.8); // 1.4in = 100.8pt
              const targetH = Math.min(data.cell.height - 4, 79.2); // 1.1in = 79.2pt
              const drawX = data.cell.x + (data.cell.width - targetW) / 2;
              const drawY = data.cell.y + (data.cell.height - targetH) / 2;
              const imgFmt = mergedImages[0].startsWith('data:image/png') ? 'PNG' : 'JPEG';
              doc.addImage(mergedImages[0], imgFmt, drawX, drawY, targetW, targetH, undefined, 'FAST');
            } catch {
              // Skip invalid image
            }
            return;
          }

          // Multiple images inside merged cell (2x2 grid)
          const thumbs = mergedImages.slice(0, 4);
          const cols = 2;
          const rows = Math.ceil(thumbs.length / 2);
          const gap = 3;
          const thumbW = Math.min(50.4, (data.cell.width - 8 - gap) / cols);
          const thumbH = Math.min(39.6, (data.cell.height - 8 - gap * (rows - 1)) / rows);
          const totalGridW = cols * thumbW + gap;
          const totalGridH = rows * thumbH + gap * (rows - 1);
          const startGridX = data.cell.x + (data.cell.width - totalGridW) / 2;
          const startGridY = data.cell.y + (data.cell.height - totalGridH) / 2;

          thumbs.forEach((imgSrc, idx) => {
            const c = idx % 2;
            const r = Math.floor(idx / 2);
            const dx = startGridX + c * (thumbW + gap);
            const dy = startGridY + r * (thumbH + gap);
            try {
              const imgFmt = imgSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
              doc.addImage(imgSrc, imgFmt, dx, dy, thumbW, thumbH, undefined, 'FAST');
            } catch {
              // Skip invalid image
            }
          });
        }
      },
    });

    const afterOrnamentsY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? afterTermsY + 100;

    // Certification disclaimer
    const nextSectionY = afterOrnamentsY;
    const certH = compact ? 20 : 34;
    doc.setDrawColor(31, 41, 55);
    doc.setLineWidth(0.65);
    doc.rect(marginX, nextSectionY, contentWidth, certH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 6.5 : 8.5);
    doc.setTextColor(17, 24, 39);
    const certText =
      'This is to certify that all the relevant regulations, terms and conditions and the risks involved in operation of the saving Bank/term deposit/loan account has been explained to borrower and he/she has agreed to opening an Account with Bank after having fully understood the same.';
    const certLines = doc.splitTextToSize(certText, contentWidth - 10);
    doc.text(certLines, marginX + 5, nextSectionY + (compact ? 8 : 13));

    // Signature boxes (stretch cleanly to targetEndY when space permits so full A4 page is filled)
    const sigY = nextSectionY + certH;
    const minSigH = compact ? 28 : 64;
    const maxSigH = compact ? 96 : 220;
    const sigH = targetEndY
      ? Math.max(minSigH, Math.min(maxSigH, targetEndY - sigY))
      : minSigH;
    doc.rect(marginX, sigY, contentWidth, sigH);
    doc.line(marginX + contentWidth / 2, sigY, marginX + contentWidth / 2, sigY + sigH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 7.2 : 9);
    doc.setTextColor(75, 85, 99);
    doc.text('Official Signature (Authorized Signatory)', marginX + contentWidth / 4, sigY + sigH - 6, {
      align: 'center',
    });
    doc.text('Signature of Applicant', marginX + (contentWidth * 3) / 4, sigY + sigH - 6, {
      align: 'center',
    });

    return sigY + sigH;
  };

  if (copyMode === 'both') {
    const midY = pageHeight / 2;
    const endFirstY = drawCopyCard(16, 'Branch Copy', midY - 12);
    const cutY = Math.max(endFirstY + 12, midY);
    doc.setDrawColor(156, 163, 175);
    doc.setLineDashPattern([4, 3], 0);
    doc.line(marginX, cutY, pageWidth - marginX, cutY);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(107, 114, 128);
    doc.text('Cut Here · Branch Copy / Customer Copy', pageWidth / 2, cutY - 3.5, { align: 'center' });

    drawCopyCard(cutY + 10, 'Customer Copy', pageHeight - 16);
  } else if (copyMode === 'branch') {
    drawCopyCard(22, 'Branch Copy', pageHeight - 24);
  } else {
    drawCopyCard(22, 'Customer Copy', pageHeight - 24);
  }

  // Additional overflow photos (only if more than 4 photos were attached)
  if (includePhotos && attachedPhotos.length > 4) {
    const extraImages = attachedPhotos.slice(4);
    doc.addPage();
    let cursorY = 40;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(28, 28, 30);
    doc.text(`Additional Gold Ornament Photos (${extraImages.length})`, marginX, cursorY);
    cursorY += 12;

    const imgW = (contentWidth - 14) / 2;
    const imgH = 128;

    extraImages.forEach((imgObj, idx) => {
      const col = idx % 2;
      if (col === 0 && cursorY + imgH + 28 > pageHeight - 30) {
        doc.addPage();
        cursorY = 40;
      }
      const x = marginX + col * (imgW + 14);
      try {
        const imgFmt = imgObj.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.setDrawColor(215, 215, 222);
        doc.roundedRect(x, cursorY, imgW, imgH + 20, 4, 4, 'S');
        doc.addImage(imgObj.dataUrl, imgFmt, x + 4, cursorY + 4, imgW - 8, imgH - 4, undefined, 'FAST');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(60, 60, 67);
        doc.text(imgObj.label.slice(0, 48), x + 6, cursorY + imgH + 13);
      } catch {
        // Skip invalid image
      }
      if (col === 1 || idx === extraImages.length - 1) {
        cursorY += imgH + 30;
      }
    });
  }

  const safeAcc = (details.accountNumber || 'pledge').replace(/[^a-zA-Z0-9_-]/g, '');
  await saveOrSharePdf(`gold-pledge-card-${safeAcc}-${copyMode}.pdf`, doc);
}


